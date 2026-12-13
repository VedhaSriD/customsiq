import mongoose from 'mongoose';
import Papa from 'papaparse';
import { z } from 'zod';
import { env } from '../config/env';
import { AuditLog } from '../models/AuditLog.model';
import { ClassificationCache } from '../models/ClassificationCache.model';
import { DocumentModel } from '../models/Document.model';
import { TariffCode } from '../models/TariffCode.model';
import { User } from '../models/User.model';
import { ApiError } from '../utils/ApiError';
import { logAudit } from './audit.service';

const tariffRowSchema = z.object({
  code: z.string().trim().regex(/^\d+$/, 'Code must contain digits only'),
  description: z.string().trim().min(1, 'Description is required'),
  chapter: z.string().trim().min(1, 'Chapter is required'),
  heading: z.string().trim().min(1, 'Heading is required'),
  dutyBasic: z.preprocess((val) => {
    if (val === undefined || val === null) return null;
    const str = String(val).trim();
    if (str === '') return null;
    const num = Number(str);
    return Number.isNaN(num) ? val : num;
  }, z.number().finite().nullable()),
  unit: z.preprocess((val) => {
    if (val === undefined || val === null) return null;
    const str = String(val).trim();
    return str === '' ? null : str;
  }, z.string().nullable()),
});

export async function getSystemStatus() {
  const [usersCount, documentsCount, tariffsCount, cacheCount] =
    await Promise.all([
      User.countDocuments(),
      DocumentModel.countDocuments(),
      TariffCode.countDocuments(),
      ClassificationCache.countDocuments(),
    ]);

  return {
    dbState:
      mongoose.connection.readyState === 1 ? 'connected' : 'disconnected',
    llmProvider: env.LLM_PROVIDER,
    geminiModel: env.LLM_PROVIDER === 'gemini' ? env.GEMINI_MODEL : null,
    counts: {
      users: usersCount,
      documents: documentsCount,
      tariffs: tariffsCount,
      cache: cacheCount,
    },
  };
}

export async function listUsers() {
  const users = await User.find()
    .select('_id name email role disabled createdAt updatedAt')
    .sort({ createdAt: -1 })
    .lean();

  return users.map((u) => ({
    id: u._id.toString(),
    name: u.name,
    email: u.email,
    role: u.role ?? 'user',
    disabled: Boolean(u.disabled),
    createdAt: u.createdAt,
  }));
}

export async function toggleUserDisabled(
  targetUserId: string,
  adminUserId: string
) {
  if (targetUserId === adminUserId) {
    throw new ApiError(400, 'SELF_ACTION_FORBIDDEN', 'Cannot disable your own account');
  }

  const target = await User.findById(targetUserId).select(
    '_id name email role disabled'
  );
  if (!target) {
    throw new ApiError(404, 'USER_NOT_FOUND', 'User not found');
  }

  const nextDisabled = !target.disabled;
  if (nextDisabled && target.role === 'admin') {
    const activeAdmins = await User.countDocuments({
      role: 'admin',
      disabled: { $ne: true },
    });
    if (activeAdmins <= 1) {
      throw new ApiError(
        400,
        'LAST_ADMIN_PROTECTED',
        'Cannot disable the last remaining active admin'
      );
    }
  }

  await logAudit({
    user: adminUserId,
    action: 'ADMIN_USER_UPDATED',
    meta: {
      targetUserId,
      targetEmail: target.email,
      disabled: nextDisabled,
    },
  });

  target.disabled = nextDisabled;
  await target.save();

  return {
    id: target._id.toString(),
    name: target.name,
    email: target.email,
    role: target.role,
    disabled: Boolean(target.disabled),
  };
}

export async function deleteUser(targetUserId: string, adminUserId: string) {
  if (targetUserId === adminUserId) {
    throw new ApiError(400, 'SELF_ACTION_FORBIDDEN', 'Cannot delete your own account');
  }

  const target = await User.findById(targetUserId).select('_id email role');
  if (!target) {
    throw new ApiError(404, 'USER_NOT_FOUND', 'User not found');
  }

  if (target.role === 'admin') {
    const adminCount = await User.countDocuments({ role: 'admin' });
    if (adminCount <= 1) {
      throw new ApiError(
        400,
        'LAST_ADMIN_PROTECTED',
        'Cannot delete the last remaining admin'
      );
    }
  }

  await logAudit({
    user: adminUserId,
    action: 'ADMIN_USER_DELETED',
    meta: { targetUserId, targetEmail: target.email },
  });

  await Promise.all([
    DocumentModel.deleteMany({ owner: target._id }),
    User.deleteOne({ _id: target._id }),
  ]);

  return { deletedUserId: targetUserId };
}

export async function listAllDocuments() {
  const docs = await DocumentModel.find()
    .select('_id owner originalFileName status lineItems createdAt updatedAt')
    .populate('owner', 'name email')
    .sort({ createdAt: -1 })
    .limit(100)
    .lean();

  return docs.map((d) => {
    const owner = (d as unknown as {
      owner?: { _id?: { toString(): string }; name?: string; email?: string };
    }).owner ?? null;
    return {
      id: d._id.toString(),
      originalFileName: d.originalFileName,
      status: d.status,
      itemCount: Array.isArray(d.lineItems) ? d.lineItems.length : 0,
      ownerEmail: owner?.email ?? 'deleted user',
      ownerName: owner?.name ?? 'Deleted User',
      createdAt: d.createdAt,
      updatedAt: d.updatedAt,
    };
  });
}

export async function deleteDocumentAsAdmin(
  docId: string,
  adminUserId: string
) {
  const doc = await DocumentModel.findById(docId).select(
    '_id originalFileName user'
  );
  if (!doc) {
    throw new ApiError(404, 'DOCUMENT_NOT_FOUND', 'Document not found');
  }

  await DocumentModel.deleteOne({ _id: doc._id });

  await logAudit({
    user: adminUserId,
    action: 'ADMIN_DOCUMENT_DELETED',
    meta: {
      deletedDocumentId: docId,
      originalFileName: doc.originalFileName,
    },
  });

  return { deletedDocumentId: docId };
}

export async function getSystemUsage() {
  const [totals, byUser] = await Promise.all([
    AuditLog.aggregate([
      { $match: { action: 'SKU_CLASSIFIED' } },
      {
        $group: {
          _id: null,
          totalSkus: { $sum: 1 },
          cacheHits: {
            $sum: { $cond: [{ $eq: ['$meta.cacheHit', true] }, 1, 0] },
          },
        },
      },
    ]),
    AuditLog.aggregate([
      { $match: { action: 'SKU_CLASSIFIED' } },
      {
        $group: {
          _id: '$user',
          totalSkus: { $sum: 1 },
          cacheHits: {
            $sum: { $cond: [{ $eq: ['$meta.cacheHit', true] }, 1, 0] },
          },
        },
      },
      { $sort: { totalSkus: -1 } },
      { $limit: 50 },
    ]),
  ]);

  const userIds = byUser
    .map((u: { _id?: mongoose.Types.ObjectId }) => u._id)
    .filter(Boolean);
  const users = await User.find({ _id: { $in: userIds } })
    .select('_id email name')
    .lean();
  const userMap = new Map(users.map((u) => [u._id.toString(), u]));

  const summary = totals[0] ?? { totalSkus: 0, cacheHits: 0 };
  const pricePerSku = env.PRICE_PER_SKU_USD;

  return {
    totalSkus: summary.totalSkus,
    cacheHits: summary.cacheHits,
    totalCostUsd: Number((summary.totalSkus * pricePerSku).toFixed(4)),
    byUser: byUser.map(
      (u: {
        _id?: mongoose.Types.ObjectId;
        totalSkus: number;
        cacheHits: number;
      }) => {
        const info = u._id ? userMap.get(u._id.toString()) : undefined;
        return {
          userId: u._id?.toString() ?? 'unknown',
          email: info?.email ?? 'deleted-user',
          name: info?.name ?? 'Deleted User',
          totalSkus: u.totalSkus,
          cacheHits: u.cacheHits,
          totalCostUsd: Number((u.totalSkus * pricePerSku).toFixed(4)),
        };
      }
    ),
  };
}

export async function listTariffs(q?: string, limit = 50) {
  const safeLimit = Math.min(Math.max(limit, 1), 100);
  const filter = q?.trim()
    ? {
        $or: [
          { code: { $regex: q.trim(), $options: 'i' } },
          { description: { $regex: q.trim(), $options: 'i' } },
        ],
      }
    : {};

  const [total, items] = await Promise.all([
    TariffCode.countDocuments(filter),
    TariffCode.find(filter)
      .select('code description chapter heading dutyBasic unit source')
      .sort({ code: 1 })
      .limit(safeLimit)
      .lean(),
  ]);

  return { total, items };
}

export async function uploadTariffCsv(params: {
  buffer: Buffer;
  fileName: string;
  mode: 'upsert' | 'replace';
  dryRun: boolean;
  confirmText?: string;
  adminUserId: string;
}) {
  if (
    params.mode === 'replace' &&
    !params.dryRun &&
    params.confirmText !== 'REPLACE_TARIFFS'
  ) {
    throw new ApiError(
      400,
      'CONFIRMATION_REQUIRED',
      'Replacing all tariff data requires typing REPLACE_TARIFFS'
    );
  }

  const csvText = params.buffer.toString('utf8');
  const parsed = Papa.parse<Record<string, unknown>>(csvText, {
    header: true,
    skipEmptyLines: true,
  });

  const requiredCols = ['code', 'description', 'chapter', 'heading'];
  const fields = parsed.meta.fields ?? [];
  const missingCols = requiredCols.filter((c) => !fields.includes(c));
  if (missingCols.length > 0) {
    throw new ApiError(
      400,
      'INVALID_CSV_COLUMNS',
      `Missing required columns: ${missingCols.join(', ')}`
    );
  }

  const validRows: z.infer<typeof tariffRowSchema>[] = [];
  const errors: string[] = [];

  parsed.data.forEach((row, idx) => {
    const res = tariffRowSchema.safeParse(row);
    if (!res.success) {
      errors.push(`Row ${idx + 2}: ${res.error.errors[0]?.message ?? 'Invalid'}`);
    } else {
      validRows.push(res.data);
    }
  });

  if (validRows.length === 0) {
    throw new ApiError(400, 'EMPTY_TARIFF_CSV', 'No valid tariff rows found');
  }

  const existingCount = await TariffCode.countDocuments();

  if (params.dryRun) {
    return {
      dryRun: true,
      mode: params.mode,
      existingCount,
      validCount: validRows.length,
      errorCount: errors.length,
      sampleErrors: errors.slice(0, 5),
    };
  }

  if (params.mode === 'replace') {
    await TariffCode.deleteMany({});
  }

  await TariffCode.bulkWrite(
    validRows.map((row) => ({
      updateOne: {
        filter: { code: row.code },
        update: {
          $set: {
            code: row.code,
            description: row.description,
            chapter: row.chapter,
            heading: row.heading,
            dutyBasic: row.dutyBasic,
            unit: row.unit,
            source: params.fileName,
          },
        },
        upsert: true,
      },
    }))
  );

  await ClassificationCache.deleteMany({});

  await logAudit({
    user: params.adminUserId,
    action: 'ADMIN_TARIFF_UPDATED',
    meta: {
      mode: params.mode,
      fileName: params.fileName,
      rowsApplied: validRows.length,
    },
  });

  return {
    dryRun: false,
    mode: params.mode,
    rowsApplied: validRows.length,
    errorCount: errors.length,
    totalTariffs: await TariffCode.countDocuments(),
  };
}

export async function listAuditLogs(limit = 50) {
  const safeLimit = Math.min(Math.max(limit, 1), 100);
  const logs = await AuditLog.find()
    .populate('user', 'email name')
    .sort({ createdAt: -1 })
    .limit(safeLimit)
    .lean();

  return logs.map((l) => {
    const u = l.user as unknown as { email?: string; name?: string } | null;
    return {
      id: l._id.toString(),
      action: l.action,
      userEmail: u?.email ?? 'system',
      documentId: l.document?.toString() ?? null,
      meta: l.meta ?? {},
      createdAt: l.createdAt,
    };
  });
}
