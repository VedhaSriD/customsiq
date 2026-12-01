import { ExtractedInvoice } from './llm/llm.types';
import { getLlmProvider } from './llm/llm.factory';

export async function extractInvoiceFromBuffer(file: {
  buffer: Buffer;
  mimeType: string;
}): Promise<ExtractedInvoice> {
  const provider = getLlmProvider();
  return provider.extractInvoice(file);
}
