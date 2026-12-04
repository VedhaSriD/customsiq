import { Types } from 'mongoose';
import { ClassificationCache } from '../models/ClassificationCache.model';
import {
  ApprovalSource,
  DocumentModel,
  DocumentStatus,
  IDocument,
  ILineItem,
} from '../models/Document.model';
import { TariffCode } from '../models/TariffCode.model';
import { ApiError } from '../utils/ApiError';
import { buildClassificationCacheKey } from '../utils/hash';
import { logAudit } from './audit.service';
import {
  GuardedClassificationResult,
  applyClassificationGuard,
} from './classificationGuard';
import { getLlmProvider } from './llm/llm.factory';
import { retrieveCandidates } from './retrieval.service';

export function recomputeDocumentStatus(doc: IDocument): DocumentStatus {
  if (
    doc.lineItems.length > 0 &&
    doc.lineItems.every((item) => item.classification.status === 'approved')
  ) {
    return 'approved';
  }

  const hasClassifiedOrApproved = doc.lineItems.some(
    (item) =>
      item.classification.candidates.length > 0 ||
      item.classification.status === 'approved'
  );

  return hasClassifiedOrApproved ? 'classified' : 'extracted';
}

export const LLM_CONCURRENCY = 2;

export async function runWithConcurrency<T, R>(
  items: T[],
  limit: number,
  worker: (item: T, index: number) => Promise<R>
): Promise<R[]> {
  const results = new Array<R>(items.length);
  let nextIndex = 0;

  async function runWorker(): Promise<void> {
    while (nextIndex < items.length) {
      const current = nextIndex++;
      results[current] = await worker(items[current], current);
    }
  }

  const workerCount = Math.min(limit, items.length);
  await Promise.all(Array.from({ length: workerCount }, () => runWorker()));
  return results;
}

export interface ClassifySkuParams {
  userId: Types.ObjectId | string;
  documentId?: Types.ObjectId | string | null;
  itemId?: Types.ObjectId | string | null;
  description: string;
  material?: string | null;
  use?: string | null;
  additionalInfo?: string | null;
}

export async function classifySku(
  params: ClassifySkuParams
): Promise<GuardedClassificationResult & { cacheHit: boolean }> {
  const provider = getLlmProvider();
  const cacheKey = buildClassificationCacheKey({
    description: params.description,
    material: params.material,
    use: params.use,
    additionalInfo: params.additionalInfo,
    provider: provider.name,
  });

  const cached = await ClassificationCache.findOne({
    key: cacheKey,
    provider: provider.name,
  }).lean();

  if (cached && cached.result) {
    const cachedResult = cached.result as unknown as GuardedClassificationResult;
    await logAudit({
      document: params.documentId ?? null,
      user: params.userId,
      action: 'SKU_CLASSIFIED',
      itemId: params.itemId ?? null,
      meta: { cacheHit: true, status: cachedResult.status },
    });
    return { ...cachedResult, cacheHit: true };
  }

  const attributes = await provider.extractAttributes({
    description: params.description,
    material: params.material,
    use: params.use,
    additionalInfo: params.additionalInfo,
  });

  const dbCandidates = await retrieveCandidates(attributes.searchTerms);

  let guarded: GuardedClassificationResult;
  if (dbCandidates.length === 0) {
    guarded = {
      status: 'no_match',
      candidates: [],
      clarifyingQuestion:
        'No matching HS code found in the tariff schedule. Please provide a fuller product description, primary material, and intended use.',
    };
  } else {
    const llmRanked = await provider.rankCandidates({
      attributes,
      description: params.description,
      material: params.material,
      use: params.use,
      additionalInfo: params.additionalInfo,
      candidates: dbCandidates.map((c) => ({
        code: c.code,
        description: c.description,
      })),
    });

    guarded = applyClassificationGuard(
      dbCandidates.map((c) => ({
        code: c.code,
        description: c.description,
        dutyBasic: c.dutyBasic,
      })),
      llmRanked
    );
  }

  await ClassificationCache.findOneAndUpdate(
    { key: cacheKey },
    {
      $set: {
        key: cacheKey,
        provider: provider.name,
        result: guarded,
      },
      $setOnInsert: {
        createdAt: new Date(),
      },
    },
    { upsert: true }
  );

  await logAudit({
    document: params.documentId ?? null,
    user: params.userId,
    action: 'SKU_CLASSIFIED',
    itemId: params.itemId ?? null,
    meta: { cacheHit: false, status: guarded.status },
  });

  return { ...guarded, cacheHit: false };
}

function applyClassificationResultToItem(
  item: ILineItem,
  result: GuardedClassificationResult,
  additionalInfo: string | null
): void {
  item.classification.status = result.status;
  item.classification.candidates = result.candidates;
  item.classification.clarifyingQuestion = result.clarifyingQuestion;
  item.classification.additionalInfo = additionalInfo;
  item.classification.approvedCode = null;
  item.classification.approvedSource = null;
  item.classification.approvedBy = null;
  item.classification.approvedAt = null;
  item.classification.overridden = false;
  item.classification.classifiedAt = new Date();
}

export async function classifyDocumentItem(
  userId: Types.ObjectId | string,
  documentId: string,
  itemId: string,
  additionalInfo?: string
): Promise<ILineItem> {
  const doc = await DocumentModel.findOne({ _id: documentId, owner: userId });
  if (!doc) {
    throw new ApiError(404, 'DOCUMENT_NOT_FOUND', 'Document not found');
  }

  const item = doc.lineItems.id(itemId);
  if (!item) {
    throw new ApiError(404, 'ITEM_NOT_FOUND', 'Line item not found');
  }

  const effectiveAdditionalInfo =
    additionalInfo !== undefined
      ? additionalInfo.trim() || null
      : item.classification.additionalInfo;

  const result = await classifySku({
    userId,
    documentId: doc._id,
    itemId: item._id,
    description: item.description,
    material: item.material,
    use: item.use,
    additionalInfo: effectiveAdditionalInfo,
  });

  applyClassificationResultToItem(item, result, effectiveAdditionalInfo);
  doc.status = recomputeDocumentStatus(doc);
  await doc.save();

  await logAudit({
    document: doc._id,
    user: userId,
    action: 'ITEM_CLASSIFIED',
    itemId: item._id,
    meta: {
      status: result.status,
      candidateCount: result.candidates.length,
      cacheHit: result.cacheHit,
    },
  });

  return item;
}

export interface ClassifyAllResult {
  document: IDocument;
  classifiedCount: number;
  failed: Array<{ itemId: string; error: string }>;
}

export async function classifyAllDocumentItems(
  userId: Types.ObjectId | string,
  documentId: string
): Promise<ClassifyAllResult> {
  const doc = await DocumentModel.findOne({ _id: documentId, owner: userId });
  if (!doc) {
    throw new ApiError(404, 'DOCUMENT_NOT_FOUND', 'Document not found');
  }

  const pendingItems = doc.lineItems.filter(
    (item) => item.classification.status !== 'approved'
  );

  if (pendingItems.length === 0) {
    return {
      document: doc,
      classifiedCount: 0,
      failed: [],
    };
  }

  const outcomes = await runWithConcurrency(
    pendingItems,
    LLM_CONCURRENCY,
    async (item) => {
      try {
        const result = await classifySku({
          userId,
          documentId: doc._id,
          itemId: item._id,
          description: item.description,
          material: item.material,
          use: item.use,
          additionalInfo: item.classification.additionalInfo,
        });
        return { ok: true as const, itemId: item._id, result };
      } catch (err) {
        const message =
          err instanceof Error ? err.message : 'Classification failed';
        return {
          ok: false as const,
          itemId: item._id.toString(),
          error: message,
        };
      }
    }
  );

  const succeeded = outcomes.filter(
    (entry): entry is Extract<typeof entry, { ok: true }> => entry.ok
  );
  const failed = outcomes
    .filter((entry): entry is Extract<typeof entry, { ok: false }> => !entry.ok)
    .map((entry) => ({ itemId: entry.itemId, error: entry.error }));

  for (const entry of succeeded) {
    const item = doc.lineItems.id(entry.itemId.toString());
    if (!item) continue;
    applyClassificationResultToItem(
      item,
      entry.result,
      item.classification.additionalInfo
    );
  }

  if (succeeded.length > 0) {
    doc.status = recomputeDocumentStatus(doc);
    await doc.save();

    await Promise.all(
      succeeded.map((entry) =>
        logAudit({
          document: doc._id,
          user: userId,
          action: 'ITEM_CLASSIFIED',
          itemId: entry.itemId,
          meta: {
            status: entry.result.status,
            candidateCount: entry.result.candidates.length,
            cacheHit: entry.result.cacheHit,
          },
        })
      )
    );
  }

  return {
    document: doc,
    classifiedCount: succeeded.length,
    failed,
  };
}

export async function approveDocumentItem(
  userId: Types.ObjectId | string,
  documentId: string,
  itemId: string,
  code: string,
  source: ApprovalSource
): Promise<IDocument> {
  const doc = await DocumentModel.findOne({ _id: documentId, owner: userId });
  if (!doc) {
    throw new ApiError(404, 'DOCUMENT_NOT_FOUND', 'Document not found');
  }

  const item = doc.lineItems.id(itemId);
  if (!item) {
    throw new ApiError(404, 'ITEM_NOT_FOUND', 'Line item not found');
  }

  const tariff = await TariffCode.findOne({ code }).lean();
  if (!tariff) {
    throw new ApiError(
      400,
      'INVALID_TARIFF_CODE',
      `Tariff code ${code} does not exist in the tariff database`
    );
  }

  if (source === 'suggested') {
    const isCandidate = item.classification.candidates.some(
      (c) => c.code === code
    );
    if (!isCandidate) {
      throw new ApiError(
        400,
        'CODE_NOT_IN_CANDIDATES',
        'Suggested approval code must be one of the item candidates'
      );
    }
  }

  const topCandidateCode = item.classification.candidates[0]?.code ?? null;
  const overridden = topCandidateCode !== code;

  item.classification.status = 'approved';
  item.classification.approvedCode = code;
  item.classification.approvedSource = source;
  item.classification.approvedBy = new Types.ObjectId(userId.toString());
  item.classification.approvedAt = new Date();
  item.classification.overridden = overridden;

  doc.status = recomputeDocumentStatus(doc);
  await doc.save();

  await logAudit({
    document: doc._id,
    user: userId,
    action: 'ITEM_APPROVED',
    itemId: item._id,
    meta: { code, source, overridden },
  });

  return doc;
}
