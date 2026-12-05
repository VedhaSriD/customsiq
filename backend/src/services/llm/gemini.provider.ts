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
const BASE_RETRY_DELAY_MS = 1_500;
const MAX_RETRIES = 3; // 4 attempts total
const MAX_RETRY_AFTER_MS = 10_000;
const RETRYABLE_STATUSES = new Set([429, 500, 502, 503, 504]);

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function sanitizeErrorMessage(raw: string, apiKey: string): string {
  let msg = raw;
  if (apiKey) {
    msg = msg.split(apiKey).join('[REDACTED]');
  }
  msg = msg.replace(/\s+/g, ' ').trim();
  if (msg.length > 300) {
    msg = msg.slice(0, 300);
  }
  return msg;
}

async function extractGoogleErrorMessage(
  response: Response,
  apiKey: string
): Promise<string> {
  try {
    const text = await response.text();
    if (!text) return '';
    try {
      const parsed = JSON.parse(text) as { error?: { message?: string } };
      const msg = parsed?.error?.message;
      if (typeof msg === 'string' && msg.trim()) {
        return sanitizeErrorMessage(msg, apiKey);
      }
    } catch {
      // Not JSON, fall through to raw text
    }
    return sanitizeErrorMessage(text, apiKey);
  } catch {
    return '';
  }
}

function getRetryDelayMs(
  response: Response | null,
  attempt: number,
  randomImpl: () => number
): number {
  if (response) {
    const retryAfter = response.headers.get('Retry-After');
    if (retryAfter) {
      const seconds = Number(retryAfter);
      if (Number.isFinite(seconds) && seconds > 0) {
        return Math.min(seconds * 1000, MAX_RETRY_AFTER_MS);
      }
    }
  }
  const backoff = BASE_RETRY_DELAY_MS * Math.pow(2, attempt);
  const jitter = Math.floor(randomImpl() * 500);
  return backoff + jitter;
}

export function isOverInlineLimit(bytes: number, maxMb: number): boolean {
  return bytes > maxMb * 1024 * 1024;
}

function mapHttpError(
  status: number,
  detail: string,
  inlineMaxMb: number
): ApiError {
  if (
    status === 413 ||
    (status === 400 && /size|request size|payload/i.test(detail))
  ) {
    return new ApiError(
      413,
      'FILE_TOO_LARGE_FOR_AI',
      `This file is too large for AI extraction. Please compress it below ${inlineMaxMb} MB and try again.`
    );
  }
  const suffix = detail ? `: ${detail}` : '';
  if (status === 404) {
    return new ApiError(
      502,
      'LLM_MODEL_UNAVAILABLE',
      `Gemini model unavailable (HTTP 404)${suffix}`
    );
  }
  if (status === 429) {
    return new ApiError(
      503,
      'LLM_RATE_LIMITED',
      `Gemini rate limited (HTTP 429)${suffix}`
    );
  }
  if (status === 401 || status === 403) {
    return new ApiError(
      502,
      'LLM_AUTH_FAILED',
      `Gemini authentication failed (HTTP ${status})${suffix}`
    );
  }
  if (status >= 500) {
    return new ApiError(
      503,
      'LLM_UNAVAILABLE',
      `Gemini service unavailable (HTTP ${status})${suffix}`
    );
  }
  return new ApiError(
    502,
    'LLM_BAD_OUTPUT',
    `Gemini API rejected the request (HTTP ${status})${suffix}`
  );
}

function stripCodeFences(raw: string): string {
  const trimmed = raw.trim();
  const fenceMatch = trimmed.match(/^```(?:json)?\s*([\s\S]*?)\s*```$/i);
  return fenceMatch ? fenceMatch[1].trim() : trimmed;
}

export interface GeminiProviderDeps {
  fetchImpl?: typeof fetch;
  sleepImpl?: (ms: number) => Promise<void>;
  randomImpl?: () => number;
  apiKey?: string;
  model?: string;
  fallbackModel?: string;
  inlineMaxMb?: number;
  extractionTimeoutMs?: number;
}

export class GeminiProvider implements LlmProvider {
  public readonly name = 'gemini';
  private readonly fetchImpl: typeof fetch;
  private readonly sleepImpl: (ms: number) => Promise<void>;
  private readonly randomImpl: () => number;
  private readonly apiKey: string;
  private readonly model: string;
  private readonly fallbackModel: string;
  private readonly inlineMaxMb: number;
  private readonly extractionTimeoutMs: number;

  constructor(deps: GeminiProviderDeps = {}) {
    this.fetchImpl = deps.fetchImpl ?? fetch;
    this.sleepImpl = deps.sleepImpl ?? sleep;
    this.randomImpl = deps.randomImpl ?? Math.random;
    this.apiKey = deps.apiKey ?? env.GEMINI_API_KEY;
    this.model = deps.model ?? env.GEMINI_MODEL;
    this.fallbackModel = deps.fallbackModel ?? env.GEMINI_FALLBACK_MODEL;
    this.inlineMaxMb = deps.inlineMaxMb ?? env.GEMINI_INLINE_MAX_MB;
    this.extractionTimeoutMs =
      deps.extractionTimeoutMs ?? env.GEMINI_EXTRACTION_TIMEOUT_MS;
  }

  private async requestWithModel(
    model: string,
    body: string,
    timeoutMs: number
  ): Promise<string> {
    const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(
      model
    )}:generateContent`;

    for (let attempt = 0; attempt <= MAX_RETRIES; attempt++) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), timeoutMs);

      try {
        const response = await this.fetchImpl(url, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'x-goog-api-key': this.apiKey,
          },
          body,
          signal: controller.signal,
        });

        clearTimeout(timer);

        if (RETRYABLE_STATUSES.has(response.status)) {
          if (attempt < MAX_RETRIES) {
            const delay = getRetryDelayMs(response, attempt, this.randomImpl);
            await this.sleepImpl(delay);
            continue;
          }
          const detail = await extractGoogleErrorMessage(response, this.apiKey);
          const apiErr = mapHttpError(
            response.status,
            detail,
            this.inlineMaxMb
          );
          console.error(`[GeminiProvider] ${apiErr.code}: ${apiErr.message}`);
          throw apiErr;
        }

        if (!response.ok) {
          const detail = await extractGoogleErrorMessage(response, this.apiKey);
          const apiErr = mapHttpError(
            response.status,
            detail,
            this.inlineMaxMb
          );
          console.error(`[GeminiProvider] ${apiErr.code}: ${apiErr.message}`);
          throw apiErr;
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
        if (attempt < MAX_RETRIES) {
          const delay = getRetryDelayMs(null, attempt, this.randomImpl);
          await this.sleepImpl(delay);
          continue;
        }
        const rawMsg = err instanceof Error ? err.message : 'Network error';
        const detail = sanitizeErrorMessage(rawMsg, this.apiKey);
        const msg = detail
          ? `Failed to reach Gemini API after retries: ${detail}`
          : 'Failed to reach Gemini API after retries';
        console.error(`[GeminiProvider] LLM_UNAVAILABLE: ${msg}`);
        throw new ApiError(503, 'LLM_UNAVAILABLE', msg);
      }
    }

    throw new ApiError(503, 'LLM_UNAVAILABLE', 'Gemini service unavailable');
  }

  private async requestGenerateContent(
    systemInstruction: string,
    userParts: GeminiPart[],
    timeoutMs = REQUEST_TIMEOUT_MS
  ): Promise<string> {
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

    try {
      return await this.requestWithModel(this.model, body, timeoutMs);
    } catch (err) {
      const shouldFallback =
        Boolean(this.fallbackModel) &&
        err instanceof ApiError &&
        (err.code === 'LLM_MODEL_UNAVAILABLE' ||
          err.code === 'LLM_RATE_LIMITED' ||
          err.code === 'LLM_UNAVAILABLE');

      if (shouldFallback) {
        console.error(
          `[GeminiProvider] Falling back to model ${this.fallbackModel} after ${err.code}`
        );
        return await this.requestWithModel(this.fallbackModel, body, timeoutMs);
      }
      throw err;
    }
  }

  private async callStructured<T>(
    systemInstruction: string,
    userParts: GeminiPart[],
    schema: z.ZodType<T, z.ZodTypeDef, unknown>,
    timeoutMs = REQUEST_TIMEOUT_MS
  ): Promise<T> {
    for (let parseAttempt = 0; parseAttempt < 2; parseAttempt++) {
      const rawText = await this.requestGenerateContent(
        systemInstruction,
        userParts,
        timeoutMs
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
    if (isOverInlineLimit(file.buffer.length, this.inlineMaxMb)) {
      throw new ApiError(
        413,
        'FILE_TOO_LARGE_FOR_AI',
        `This file is too large for AI extraction. Please compress it below ${this.inlineMaxMb} MB and try again.`
      );
    }

    const systemInstruction =
      'You extract structured commercial invoice data. ' +
      'Extract only what is visibly present in the document. Use null for anything missing or illegible. ' +
      'Never guess or fabricate values. Return numbers (quantity, unitPrice, totalValue, declaredTotalValue) as JSON numbers or null. ' +
      'If the invoice states ONE country of origin for the whole shipment (for example in a header block or footer) and a line item has none, set that line\'s countryOfOrigin to that stated country; if a line states its own origin, keep it; if no origin is stated anywhere, use null. Never guess from the exporter\'s address or product type. ' +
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
      extractedInvoiceSchema,
      this.extractionTimeoutMs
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
