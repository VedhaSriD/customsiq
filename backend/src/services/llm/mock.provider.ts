import {
  ExtractAttributesInput,
  ExtractedAttributes,
  ExtractedInvoice,
  LlmProvider,
  RankCandidatesInput,
  RankCandidatesOutput,
} from './llm.types';

const STOP_WORDS = new Set([
  'the',
  'and',
  'for',
  'with',
  'from',
  'into',
  'that',
  'this',
  'set',
  'pcs',
  'piece',
  'pieces',
  'pack',
  'type',
  'size',
]);

function tokenize(text: string): string[] {
  return text
    .toLowerCase()
    .replace(/[^a-z0-9\s-]/g, ' ')
    .split(/\s+/)
    .map((t) => t.trim())
    .filter((t) => t.length >= 2 && !STOP_WORDS.has(t));
}

export class MockProvider implements LlmProvider {
  public readonly name = 'mock';

  public async extractInvoice(_file: {
    buffer: Buffer;
    mimeType: string;
  }): Promise<ExtractedInvoice> {
    return {
      header: {
        invoiceNumber: 'INV-2026-0418',
        invoiceDate: '2026-11-15',
        currency: 'USD',
        exporterName: 'Deccan Mercantile Exports Pvt Ltd',
        importerName: 'Indus Retail Imports LLP',
        incoterm: 'CIF',
        declaredTotalValue: 3980,
      },
      lineItems: [
        {
          description: "Men's woven cotton casual shirts",
          quantity: 120,
          unit: 'u',
          unitPrice: 12.5,
          totalValue: 1500,
          countryOfOrigin: 'IN',
          material: 'cotton',
          use: 'apparel',
        },
        {
          description: 'Stainless steel kitchen cooking pots and pans',
          quantity: 60,
          unit: 'kg',
          unitPrice: 18,
          totalValue: 1080,
          countryOfOrigin: 'IN',
          material: 'stainless steel',
          use: 'kitchenware',
        },
        {
          description: 'Lithium-ion rechargeable battery packs for electronics',
          quantity: 40,
          unit: 'u',
          unitPrice: 35,
          totalValue: 1400,
          countryOfOrigin: 'CN',
          material: 'lithium-ion',
          use: 'portable power',
        },
      ],
    };
  }

  public async extractAttributes(
    input: ExtractAttributesInput
  ): Promise<ExtractedAttributes> {
    const combined = [
      input.description,
      input.material ?? '',
      input.use ?? '',
      input.additionalInfo ?? '',
    ].join(' ');

    const uniqueTokens: string[] = [];
    for (const token of tokenize(combined)) {
      if (!uniqueTokens.includes(token)) {
        uniqueTokens.push(token);
      }
      if (uniqueTokens.length >= 8) break;
    }

    const fallbackTerms = ['goods', 'commercial', 'item'];
    let idx = 0;
    while (uniqueTokens.length < 3 && idx < fallbackTerms.length) {
      const candidate = fallbackTerms[idx++];
      if (!uniqueTokens.includes(candidate)) {
        uniqueTokens.push(candidate);
      }
    }

    return {
      productName: input.description.trim() || 'Commercial goods',
      material: input.material?.trim() || null,
      use: input.use?.trim() || null,
      composition: input.material?.trim() || null,
      form: null,
      searchTerms: uniqueTokens.slice(0, 8),
    };
  }

  public async rankCandidates(
    input: RankCandidatesInput
  ): Promise<RankCandidatesOutput> {
    const confidences = [0.82, 0.55, 0.3];
    const ranked = input.candidates.slice(0, 3).map((candidate, index) => ({
      code: candidate.code,
      confidence: confidences[index] ?? 0.3,
      reasoning:
        `Matched under GRI 1 based on tariff heading wording ("${candidate.description}") ` +
        `and product description "${input.description}".`,
    }));

    return {
      ranked,
      clarifyingQuestion: null,
    };
  }
}
