import dotenv from 'dotenv';
import { z } from 'zod';

dotenv.config();

const envSchema = z
  .object({
    PORT: z.coerce.number().int().min(1).max(65535),
    NODE_ENV: z.enum(['development', 'production', 'test']),
    MONGODB_URI: z.string().trim().min(1, 'MONGODB_URI is required'),
    JWT_SECRET: z
      .string()
      .min(32, 'JWT_SECRET must be at least 32 characters long'),
    JWT_EXPIRES_IN: z.string().trim().min(1, 'JWT_EXPIRES_IN is required'),
    CORS_ORIGIN: z.string().trim().min(1, 'CORS_ORIGIN is required'),
    LLM_PROVIDER: z.enum(['mock', 'gemini']),
    GEMINI_API_KEY: z.string().optional().default(''),
    GEMINI_MODEL: z.string().trim().min(1, 'GEMINI_MODEL is required'),
    GEMINI_FALLBACK_MODEL: z.string().trim().optional().default(''),
    GEMINI_INLINE_MAX_MB: z.coerce.number().positive().default(14),
    GEMINI_EXTRACTION_TIMEOUT_MS: z.coerce.number().int().positive().default(120_000),
    INVITE_CODE: z.string().trim().optional().default(''),
    MAX_UPLOAD_MB: z.coerce.number().positive().max(50).default(15),
    PRICE_PER_SKU_USD: z.coerce.number().nonnegative(),
    TARIFF_CSV_PATH: z.string().trim().min(1, 'TARIFF_CSV_PATH is required'),
  })
  .superRefine((data, ctx) => {
    if (data.LLM_PROVIDER === 'gemini' && !data.GEMINI_API_KEY.trim()) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['GEMINI_API_KEY'],
        message: 'GEMINI_API_KEY is required when LLM_PROVIDER=gemini',
      });
    }
  });

const parsed = envSchema.safeParse(process.env);

if (!parsed.success) {
  const details = parsed.error.issues
    .map((issue) => `  - ${issue.path.join('.') || 'ENV'}: ${issue.message}`)
    .join('\n');
  console.error(
    `[CustomsIQ] Invalid or missing environment variables:\n${details}\n` +
      'Please check your backend/.env file against backend/.env.example.'
  );
  process.exit(1);
}

export const env = parsed.data;
