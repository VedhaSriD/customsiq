import { z } from 'zod';

export const objectIdSchema = z
  .string()
  .regex(/^[0-9a-fA-F]{24}$/, 'Invalid identifier format');

export const documentIdParamSchema = z
  .object({
    id: objectIdSchema,
  })
  .strict();

const nullableString = (max: number) =>
  z.string().trim().max(max).nullable().optional();

const nullableNumber = z.number().finite().nullable().optional();

export const invoiceHeaderInputSchema = z
  .object({
    invoiceNumber: nullableString(120),
    invoiceDate: nullableString(64),
    currency: nullableString(16),
    exporterName: nullableString(200),
    importerName: nullableString(200),
    incoterm: nullableString(32),
    declaredTotalValue: nullableNumber,
  })
  .strict();

export const lineItemInputSchema = z
  .object({
    _id: objectIdSchema.optional(),
    description: z
      .string()
      .trim()
      .min(1, 'Line item description is required')
      .max(1000, 'Description cannot exceed 1000 characters'),
    quantity: nullableNumber,
    unit: nullableString(32),
    unitPrice: nullableNumber,
    totalValue: nullableNumber,
    countryOfOrigin: nullableString(64),
    material: nullableString(200),
    use: nullableString(200),
  })
  .strict();

export const updateDocumentSchema = z
  .object({
    header: invoiceHeaderInputSchema,
    lineItems: z
      .array(lineItemInputSchema)
      .min(1, 'At least one line item is required')
      .max(200, 'Too many line items'),
  })
  .strict();

export const exportQuerySchema = z
  .object({
    format: z.enum(['pdf', 'json']),
  })
  .strict();
