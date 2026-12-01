import { z } from 'zod';
import { objectIdSchema } from './document.validator';

export const itemParamsSchema = z
  .object({
    id: objectIdSchema,
    itemId: objectIdSchema,
  })
  .strict();

export const classifyItemBodySchema = z
  .object({
    additionalInfo: z
      .string()
      .trim()
      .max(1000, 'Additional info cannot exceed 1000 characters')
      .optional(),
  })
  .strict();

export const approveItemBodySchema = z
  .object({
    code: z
      .string()
      .trim()
      .regex(/^\d+$/, 'HS code must contain digits only'),
    source: z.enum(['suggested', 'manual']),
  })
  .strict();

export const tariffSearchQuerySchema = z
  .object({
    q: z
      .string()
      .trim()
      .min(2, 'Search query must be at least 2 characters')
      .max(100),
  })
  .strict();

export const usageQuerySchema = z
  .object({
    month: z
      .string()
      .trim()
      .regex(/^\d{4}-(0[1-9]|1[0-2])$/, 'Month must be in YYYY-MM format')
      .optional(),
  })
  .strict();
