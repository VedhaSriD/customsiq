import { describe, expect, it } from 'vitest';
import { verifyInviteCode } from '../src/utils/invite';

describe('verifyInviteCode', () => {
  it('allows any code when expectedCode is empty', () => {
    expect(verifyInviteCode('', undefined)).toBe(true);
    expect(verifyInviteCode('', 'anything')).toBe(true);
  });

  it('returns true for matching invite code', () => {
    expect(verifyInviteCode('CUSTOMS-2026', 'CUSTOMS-2026')).toBe(true);
  });

  it('returns false for missing or wrong invite code', () => {
    expect(verifyInviteCode('CUSTOMS-2026', undefined)).toBe(false);
    expect(verifyInviteCode('CUSTOMS-2026', '')).toBe(false);
    expect(verifyInviteCode('CUSTOMS-2026', 'WRONG')).toBe(false);
    expect(verifyInviteCode('CUSTOMS-2026', 'CUSTOMS-2025')).toBe(false);
  });
});
