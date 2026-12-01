import { Types } from 'mongoose';
import { AuditAction, AuditLog, IAuditLog } from '../models/AuditLog.model';
import { env } from '../config/env';

export interface LogAuditInput {
  document?: Types.ObjectId | string | null;
  user: Types.ObjectId | string;
  action: AuditAction;
  itemId?: Types.ObjectId | string | null;
  meta?: Record<string, unknown>;
}

export async function logAudit(input: LogAuditInput): Promise<IAuditLog> {
  return AuditLog.create({
    document: input.document ?? null,
    user: input.user,
    action: input.action,
    itemId: input.itemId ?? null,
    meta: input.meta ?? {},
  });
}

export async function getDocumentAudits(
  documentId: Types.ObjectId | string
): Promise<IAuditLog[]> {
  return AuditLog.find({ document: documentId })
    .sort({ createdAt: -1 })
    .lean<IAuditLog[]>();
}

export async function deleteDocumentAudits(
  documentId: Types.ObjectId | string
): Promise<void> {
  await AuditLog.deleteMany({ document: documentId });
}

export function getCurrentUtcMonth(): string {
  const now = new Date();
  const year = now.getUTCFullYear();
  const month = String(now.getUTCMonth() + 1).padStart(2, '0');
  return `${year}-${month}`;
}

export async function getMonthlyUsageSummary(
  userId: Types.ObjectId | string,
  month?: string
): Promise<{
  month: string;
  skuCount: number;
  pricePerSkuUsd: number;
  estimatedCostUsd: number;
}> {
  const targetMonth = month ?? getCurrentUtcMonth();
  const [yearStr, monthStr] = targetMonth.split('-');
  const year = Number(yearStr);
  const monthIndex = Number(monthStr) - 1;

  const start = new Date(Date.UTC(year, monthIndex, 1, 0, 0, 0, 0));
  const end = new Date(Date.UTC(year, monthIndex + 1, 1, 0, 0, 0, 0));

  const skuCount = await AuditLog.countDocuments({
    user: userId,
    action: 'SKU_CLASSIFIED',
    createdAt: { $gte: start, $lt: end },
  });

  const pricePerSkuUsd = env.PRICE_PER_SKU_USD;
  const estimatedCostUsd = Number((skuCount * pricePerSkuUsd).toFixed(2));

  return {
    month: targetMonth,
    skuCount,
    pricePerSkuUsd,
    estimatedCostUsd,
  };
}
