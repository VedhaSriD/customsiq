import crypto from 'crypto';

export function verifyInviteCode(
  expectedCode: string,
  providedCode: string | undefined | null
): boolean {
  if (!expectedCode) return true;
  if (!providedCode) return false;
  const expectedHash = crypto
    .createHash('sha256')
    .update(expectedCode)
    .digest();
  const providedHash = crypto
    .createHash('sha256')
    .update(providedCode)
    .digest();
  return crypto.timingSafeEqual(expectedHash, providedHash);
}
