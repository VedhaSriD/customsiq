import { describe, expect, it } from 'vitest';
import { computeTotalsSummary } from '../src/services/export.service';

describe('computeTotalsSummary', () => {
  it('matches when line items sum equals declared total', () => {
    const res = computeTotalsSummary(
      [
        { totalValue: 100, quantity: 2, unitPrice: 50 },
        { totalValue: 50.5, quantity: 1, unitPrice: 50.5 },
      ],
      150.5
    );
    expect(res).toEqual({ lineItemsTotal: 150.5, totalsMismatch: false });
  });

  it('detects mismatch when difference exceeds 0.01', () => {
    const res = computeTotalsSummary(
      [{ totalValue: 100, quantity: 1, unitPrice: 100 }],
      100.02
    );
    expect(res).toEqual({ lineItemsTotal: 100, totalsMismatch: true });
  });

  it('does not flag mismatch when difference is within 0.01 rounding', () => {
    const res = computeTotalsSummary(
      [{ totalValue: 100, quantity: 1, unitPrice: 100 }],
      100.01
    );
    expect(res).toEqual({ lineItemsTotal: 100, totalsMismatch: false });
  });

  it('falls back to quantity * unitPrice when totalValue is null and ignores items with neither', () => {
    const res = computeTotalsSummary(
      [
        { totalValue: null, quantity: 3, unitPrice: 12.5 },
        { totalValue: null, quantity: null, unitPrice: 10 },
        { totalValue: 20, quantity: null, unitPrice: null },
      ],
      57.5
    );
    expect(res).toEqual({ lineItemsTotal: 57.5, totalsMismatch: false });
  });

  it('returns totalsMismatch=false when declaredTotalValue is null', () => {
    const res = computeTotalsSummary(
      [{ totalValue: 250, quantity: 1, unitPrice: 250 }],
      null
    );
    expect(res).toEqual({ lineItemsTotal: 250, totalsMismatch: false });
  });
});
