import crypto from 'crypto';

function normalizePart(value: string | null | undefined): string {
  return (value ?? '').trim().toLowerCase().replace(/\s+/g, ' ');
}

export function sha256(input: string): string {
  return crypto.createHash('sha256').update(input, 'utf8').digest('hex');
}

export function buildClassificationCacheKey(params: {
  description: string;
  material?: string | null;
  use?: string | null;
  additionalInfo?: string | null;
  provider: string;
}): string {
  const normalized = [
    normalizePart(params.description),
    normalizePart(params.material),
    normalizePart(params.use),
    normalizePart(params.additionalInfo),
    normalizePart(params.provider),
  ].join('|');
  return sha256(normalized);
}
