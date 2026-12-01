import { z } from 'zod';

export const extractedHeaderSchema = z.object({
  invoiceNumber: z.string().trim().nullable().default(null),
  invoiceDate: z.string().trim().nullable().default(null),
  currency: z.string().trim().nullable().default(null),
  exporterName: z.string().trim().nullable().default(null),
  importerName: z.string().trim().nullable().default(null),
  incoterm: z.string().trim().nullable().default(null),
  declaredTotalValue: z.number().finite().nullable().default(null),
});

export const extractedLineItemSchema = z.object({
  description: z.string().trim().min(1),
  quantity: z.number().finite().nullable().default(null),
  unit: z.string().trim().nullable().default(null),
  unitPrice: z.number().finite().nullable().default(null),
  totalValue: z.number().finite().nullable().default(null),
  countryOfOrigin: z.string().trim().nullable().default(null),
  material: z.string().trim().nullable().default(null),
  use: z.string().trim().nullable().default(null),
});

export const extractedInvoiceSchema = z.object({
  header: extractedHeaderSchema,
  lineItems: z.array(extractedLineItemSchema).min(1),
});

export type ExtractedInvoice = z.infer<typeof extractedInvoiceSchema>;

export const extractedAttributesSchema = z.object({
  productName: z.string().trim().min(1),
  material: z.string().trim().nullable().default(null),
  use: z.string().trim().nullable().default(null),
  composition: z.string().trim().nullable().default(null),
  form: z.string().trim().nullable().default(null),
  searchTerms: z
    .array(z.string().trim().toLowerCase().min(1))
    .min(3)
    .max(8),
});

export type ExtractedAttributes = z.infer<typeof extractedAttributesSchema>;

export const rankedCandidateSchema = z.object({
  code: z.string().trim().min(1),
  confidence: z.number().min(0).max(1),
  reasoning: z.string().trim().min(1),
});

export const rankCandidatesOutputSchema = z.object({
  ranked: z.array(rankedCandidateSchema).max(15),
  clarifyingQuestion: z.string().trim().nullable().default(null),
});

export type RankCandidatesOutput = z.infer<typeof rankCandidatesOutputSchema>;

export interface ExtractAttributesInput {
  description: string;
  material?: string | null;
  use?: string | null;
  additionalInfo?: string | null;
}

export interface CandidateSummary {
  code: string;
  description: string;
}

export interface RankCandidatesInput {
  attributes: ExtractedAttributes;
  description: string;
  material?: string | null;
  use?: string | null;
  additionalInfo?: string | null;
  candidates: CandidateSummary[];
}

export interface LlmProvider {
  readonly name: string;
  extractInvoice(file: {
    buffer: Buffer;
    mimeType: string;
  }): Promise<ExtractedInvoice>;
  extractAttributes(
    input: ExtractAttributesInput
  ): Promise<ExtractedAttributes>;
  rankCandidates(
    input: RankCandidatesInput
  ): Promise<RankCandidatesOutput>;
}
