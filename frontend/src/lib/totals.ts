export interface LineTotalInput {
  totalValue: number | null;
  quantity: number | null;
  unitPrice: number | null;
}

export interface TotalsSummary {
  lineItemsTotal: number;
  totalsMismatch: boolean;
}

export function computeTotalsSummary(
  lineItems: LineTotalInput[],
  declaredTotalValue: number | null
): TotalsSummary {
  let sum = 0;
  for (const item of lineItems) {
    if (
      typeof item.totalValue === 'number' &&
      Number.isFinite(item.totalValue)
    ) {
      sum += item.totalValue;
    } else if (
      typeof item.quantity === 'number' &&
      Number.isFinite(item.quantity) &&
      typeof item.unitPrice === 'number' &&
      Number.isFinite(item.unitPrice)
    ) {
      sum += item.quantity * item.unitPrice;
    }
  }

  const lineItemsTotal = Math.round(sum * 100) / 100;
  const totalsMismatch =
    typeof declaredTotalValue === 'number' &&
    Number.isFinite(declaredTotalValue) &&
    Math.round(Math.abs(declaredTotalValue - lineItemsTotal) * 100) / 100 > 0.01;

  return { lineItemsTotal, totalsMismatch };
}
