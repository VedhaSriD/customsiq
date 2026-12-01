import { describe, expect, it } from 'vitest';
import { escapeRegex } from '../src/utils/regex';

describe('escapeRegex', () => {
  it('neutralizes regex metacharacters so user input matches literally', () => {
    const raw = '100% cotton (men\'s) [v1.2] + $5? ^test*\\|/{a,b}';
    const escaped = escapeRegex(raw);
    const regex = new RegExp(escaped);

    expect(regex.test(raw)).toBe(true);
    expect(regex.test('100% cotton mens v1X2 + 5 test')).toBe(false);
  });

  it('prevents ReDoS or unintended wildcard matching from .*', () => {
    const escaped = escapeRegex('.*');
    const regex = new RegExp(`^${escaped}$`);

    expect(regex.test('.*')).toBe(true);
    expect(regex.test('anything')).toBe(false);
  });
});
