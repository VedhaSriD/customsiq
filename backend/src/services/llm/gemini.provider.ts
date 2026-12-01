import { z } from 'zod';
import { env } from '../../config/env';
import { ApiError } from '../../utils/ApiError';
import {
  ExtractAttributesInput,
  ExtractedAttributes,
  ExtractedInvoice,
  LlmProvider,
  RankCandidatesInput,
  RankCandidatesOutput,
  extractedAttributesSchema,
  extractedInvoiceSchema,
  rankCandidatesOutputSchema,
} from './llm.types';

interface GeminiPart {
  text?: string;
  inline_data?: {
    mime_type: string;
    data: string;
  };
}

interface GeminiResponsePayload {
  candidates?: Array<{
    content?: {
      parts?: Array<{
        text?: string;
      }>;
    };
  }>;
}

const REQUEST_TIMEOUT_MS = 60_000;
const RETRY_DELAY_MS = 1_500;

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function stripCodeFences(raw: string): string {
  const trimmed = raw.trim();
  const fenceMatch = trimmed.match(/^```(?:json)?\s*([\s\S]*?)\s*```$/i);
  return fenceMatch ? fenceMatch[1].trim() : trimmed;
}

export class GeminiProvider implements LlmProvider {
  public readonly name = 'gemini';

  private async requestGenerateContent(
    systemInstruction: string,
    userParts: GeminiPart[]
  ): Promise<string> {
    const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(
      env.GEMINI_MODEL
    )}:generateContent`;

    const body = JSON.stringify({
      systemInstruction: {
        parts: [{ text: systemInstruction }],
      },
      contents: [
        {
          role: 'user',
          parts: userParts,
        },
      ],
      generationConfig: {
        temperature: 0,
        responseMimeType: 'application/json',
      },
    });

    for (let attempt = 0; attempt < 2; attempt++) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);

      try {
        const response = await fetch(url, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'x-goog-api-key': env.GEMINI_API_KEY,
          },
          body,
          signal: controller.signal,
        });

        clearTimeout(timer);

        if (response.status === 429 || response.status >= 500) {
          if (attempt === 0) {
            await sleep(RETRY_DELAY_MS);
            continue;
          }
          throw new ApiError(
            503,
            'LLM_UNAVAILABLE',
            `Gemini service unavailable (HTTP ${response.status})`
          );
        }

        if (!response.ok) {
          throw new ApiError(
            502,
            'LLM_BAD_OUTPUT',
            `Gemini API rejected the request (HTTP ${response.status})`
          );
        }

        const payload = (await response.json()) as GeminiResponsePayload;
        const text = payload.candidates?.[0]?.content?.parts?.[0]?.text;
        if (!text || typeof text !== 'string') {
          throw new ApiError(
            502,
            'LLM_BAD_OUTPUT',
            'Gemini returned an empty response'
          );
        }

        return text;
      } catch (err) {
        clearTimeout(timer);
        if (err instanceof ApiError) {
          throw err;
        }
        if (attempt === 0) {
          await sleep(RETRY_DELAY_MS);
          continue;
        }
        throw new ApiError(
          503,
          'LLM_UNAVAILABLE',
          'Failed to reach Gemini API after retry'
        );
      }
    }

    throw new ApiError(503, 'LLM_UNAVAILABLE', 'Gemini service unavailable');
  }

  private async callStructured<T>(
    systemInstruction: string,
    userParts: GeminiPart[],
    schema: z.ZodType<T, z.ZodTypeDef, unknown>
  ): Promise<T> {
    for (let parseAttempt = 0; parseAttempt < 2; parseAttempt++) {
      const rawText = await this.requestGenerateContent(
        systemInstruction,
        userParts
      );
      const cleaned = stripCodeFences(rawText);

      try {
        const jsonVal: unknown = JSON.parse(cleaned);
        const validated = schema.safeParse(jsonVal);
        if (validated.success) {
          return validated.data;
        }
      } catch {
        // Retry once on invalid JSON
      }
    }

    throw new ApiError(
      502,
      'LLM_BAD_OUTPUT',
      'Model output could not be validated against the expected schema'
    );
  }

  public async extractInvoice(file: {
    buffer: Buffer;
    mimeType: string;
  }): Promise<ExtractedInvoice> {
    const systemInstruction =
      'You extract structured commercial invoice data. ' +
      'Extract only what is visibly present in the document. Use null for anything missing or illegible. ' +
      'Never guess or fabricate values. Return numbers (quantity, unitPrice, totalValue, declaredTotalValue) as JSON numbers or null. ' +
      'Return exactly one entry in lineItems per commercial invoice line item. ' +
      'Return JSON matching: {"header":{"invoiceNumber":string|null,"invoiceDate":string|null,"currency":string|null,"exporterName":string|null,"importerName":string|null,"incoterm":string|null,"declaredTotalValue":number|null},"lineItems":[{"description":string,"quantity":number|null,"unit":string|null,"unitPrice":number|null,"totalValue":number|null,"countryOfOrigin":string|null,"material":string|null,"use":string|null}]}.';

    return this.callStructured(
      systemInstruction,
      [
        {
          text: 'Extract the invoice header and all line items from the attached commercial invoice.',
        },
        {
          inline_data: {
            mime_type: file.mimeType,
            data: file.buffer.toString('base64'),
          },
        },
      ],
      extractedInvoiceSchema
    );
  }

  public async extractAttributes(
    input: ExtractAttributesInput
  ): Promise<ExtractedAttributes> {
    const systemInstruction =
      'You are a customs product attribute extractor for ITC-HS tariff lookup. ' +
      'Given product details, extract structured attributes and 3 to 8 concise lowercase searchTerms suitable for full-text search against tariff descriptions. ' +
      'Return JSON matching: {"productName":string,"material":string|null,"use":string|null,"composition":string|null,"form":string|null,"searchTerms":[string,...]}.';

    const prompt = JSON.stringify({
      description: input.description,
      material: input.material ?? null,
      use: input.use ?? null,
      additionalInfo: input.additionalInfo ?? null,
    });

    return this.callStructured(
      systemInstruction,
      [{ text: prompt }],
      extractedAttributesSchema
    );
  }

  public async rankCandidates(
    input: RankCandidatesInput
  ): Promise<RankCandidatesOutput> {
    const systemInstruction =
      'You are an HS / ITC-HS customs classification assistant. ' +
      'You MUST choose ONLY from the provided candidate tariff codes. NEVER output a code that is not in the provided candidates list. ' +
      'Rank at most 3 candidates in descending order of relevance. ' +
      'For each ranked candidate, provide confidence between 0 and 1 and concise reasoning that references the official tariff wording and the General Rules of Interpretation (GRI) where relevant. ' +
      'If a deciding attribute (such as material composition, processing state, wattage, capacity, or end-use) is missing and prevents a confident choice, return a clear clarifyingQuestion instead of guessing. ' +
      'Return JSON matching: {"ranked":[{"code":string,"confidence":number,"reasoning":string}],"clarifyingQuestion":string|null}.';

    const prompt = JSON.stringify({
      description: input.description,
      material: input.material ?? null,
      use: input.use ?? null,
      additionalInfo: input.additionalInfo ?? null,
      extractedAttributes: input.attributes,
      candidates: input.candidates,
    });

    return this.callStructured(
      systemInstruction,
      [{ text: prompt }],
      rankCandidatesOutputSchema
    );
  }
}
