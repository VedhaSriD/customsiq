import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    environment: 'node',
    include: ['tests/**/*.test.ts'],
    env: {
      PORT: '5000',
      NODE_ENV: 'test',
      MONGODB_URI: 'mongodb://127.0.0.1:27017/customsiq_test',
      JWT_SECRET: 'test-only-jwt-secret-of-at-least-32-characters',
      JWT_EXPIRES_IN: '7d',
      CORS_ORIGIN: 'http://localhost:3000',
      LLM_PROVIDER: 'mock',
      GEMINI_API_KEY: '',
      GEMINI_MODEL: 'gemini-2.5-flash',
      MAX_UPLOAD_MB: '5',
      PRICE_PER_SKU_USD: '2.50',
      TARIFF_CSV_PATH: 'data/tariff/itc_hs_SAMPLE.csv',
    },
  },
});
