import { env } from '../../config/env';
import { GeminiProvider } from './gemini.provider';
import { LlmProvider } from './llm.types';
import { MockProvider } from './mock.provider';

const mockProvider = new MockProvider();
const geminiProvider = new GeminiProvider();

export function getLlmProvider(): LlmProvider {
  if (env.LLM_PROVIDER === 'gemini') {
    return geminiProvider;
  }
  return mockProvider;
}
