import { Request, Response } from 'express';
import { Types } from 'mongoose';
import { DocumentModel, IInvoiceHeader, ILineItem } from '../models/Document.model';
import {
  deleteDocumentAudits,
  getDocumentAudits,
  logAudit,
} from '../services/audit.service';
import { recomputeDocumentStatus } from '../services/classification.service';
import { extractInvoiceFromBuffer } from '../services/extraction.service';
import { ApiError } from '../utils/ApiError';
import { asyncHandler } from '../utils/asyncHandler';

function normStr(value: string | null | undefined): string {
  return (value ?? '').trim();
}

interface UpdateLineItemPayload {
  _id?: string;
  description: string;
  quantity?: number | null;
  unit?: string | null;
  unitPrice?: number | null;
  totalValue?: number | null;
  countryOfOrigin?: string | null;
  material?: string | null;
  use?: string | null;
}

export const createDocument = asyncHandler(async (req: Request, res: Response) => {
  if (!req.user || !req.file) {
    throw new ApiError(400, 'FILE_REQUIRED', 'Invoice file is required');
  }

  const extracted = await extractInvoiceFromBuffer({
    buffer: req.file.buffer,
    mimeType: req.file.mimetype,
  });

  const doc = await DocumentModel.create({
    owner: req.user._id,
    originalFileName: req.file.originalname || 'invoice',
    status: 'extracted',
    header: extracted.header,
    lineItems: extracted.lineItems.map((item) => ({
      description: item.description,
      quantity: item.quantity ?? null,
      unit: item.unit ?? null,
      unitPrice: item.unitPrice ?? null,
      totalValue: item.totalValue ?? null,
      countryOfOrigin: item.countryOfOrigin ?? null,
      material: item.material ?? null,
      use: item.use ?? null,
      classification: {
        status: 'pending',
        candidates: [],
        clarifyingQuestion: null,
        additionalInfo: null,
        approvedCode: null,
        approvedSource: null,
        approvedBy: null,
        approvedAt: null,
        overridden: false,
        classifiedAt: null,
      },
    })),
  });

  await logAudit({
    document: doc._id,
    user: req.user._id,
    action: 'DOCUMENT_CREATED',
    itemId: null,
    meta: {
      originalFileName: doc.originalFileName,
      itemCount: doc.lineItems.length,
    },
  });

  res.status(201).json({
    success: true,
    data: doc,
  });
});

export const listDocuments = asyncHandler(async (req: Request, res: Response) => {
  if (!req.user) {
    throw new ApiError(401, 'UNAUTHORIZED', 'Not authenticated');
  }

  const docs = await DocumentModel.find({ owner: req.user._id })
    .select(
      '_id originalFileName status header.invoiceNumber header.currency header.declaredTotalValue lineItems.classification.status createdAt updatedAt'
    )
    .sort({ createdAt: -1 })
    .lean();

  const summary = docs.map((doc) => {
    const items = doc.lineItems ?? [];
    const totalItems = items.length;
    const approvedItems = items.filter(
      (i) => i.classification?.status === 'approved'
    ).length;

    return {
      _id: doc._id,
      originalFileName: doc.originalFileName,
      status: doc.status,
      header: {
        invoiceNumber: doc.header?.invoiceNumber ?? null,
        currency: doc.header?.currency ?? null,
        declaredTotalValue: doc.header?.declaredTotalValue ?? null,
      },
      totalItems,
      approvedItems,
      createdAt: doc.createdAt,
      updatedAt: doc.updatedAt,
    };
  });

  res.json({
    success: true,
    data: summary,
  });
});

export const getDocument = asyncHandler(async (req: Request, res: Response) => {
  if (!req.user) {
    throw new ApiError(401, 'UNAUTHORIZED', 'Not authenticated');
  }

  const doc = await DocumentModel.findOne({
    _id: req.params.id,
    owner: req.user._id,
  });

  if (!doc) {
    throw new ApiError(404, 'DOCUMENT_NOT_FOUND', 'Document not found');
  }

  res.json({
    success: true,
    data: doc,
  });
});

export const updateDocument = asyncHandler(async (req: Request, res: Response) => {
  if (!req.user) {
    throw new ApiError(401, 'UNAUTHORIZED', 'Not authenticated');
  }

  const doc = await DocumentModel.findOne({
    _id: req.params.id,
    owner: req.user._id,
  });

  if (!doc) {
    throw new ApiError(404, 'DOCUMENT_NOT_FOUND', 'Document not found');
  }

  const body = req.body as {
    header: Partial<IInvoiceHeader>;
    lineItems: UpdateLineItemPayload[];
  };

  doc.header = {
    invoiceNumber: body.header.invoiceNumber ?? null,
    invoiceDate: body.header.invoiceDate ?? null,
    currency: body.header.currency ?? null,
    exporterName: body.header.exporterName ?? null,
    importerName: body.header.importerName ?? null,
    incoterm: body.header.incoterm ?? null,
    declaredTotalValue: body.header.declaredTotalValue ?? null,
  };

  const existingById = new Map<string, ILineItem>();
  for (const item of doc.lineItems) {
    existingById.set(item._id.toString(), item);
  }

  const resetItemIds: Types.ObjectId[] = [];
  const nextLineItems = body.lineItems.map((incoming) => {
    const existing = incoming._id ? existingById.get(incoming._id) : undefined;

    if (!existing) {
      return {
        _id: incoming._id ? new Types.ObjectId(incoming._id) : new Types.ObjectId(),
        description: incoming.description,
        quantity: incoming.quantity ?? null,
        unit: incoming.unit ?? null,
        unitPrice: incoming.unitPrice ?? null,
        totalValue: incoming.totalValue ?? null,
        countryOfOrigin: incoming.countryOfOrigin ?? null,
        material: incoming.material ?? null,
        use: incoming.use ?? null,
        classification: {
          status: 'pending' as const,
          candidates: [],
          clarifyingQuestion: null,
          additionalInfo: null,
          approvedCode: null,
          approvedSource: null,
          approvedBy: null,
          approvedAt: null,
          overridden: false,
          classifiedAt: null,
        },
      };
    }

    const classificationInputChanged =
      normStr(existing.description) !== normStr(incoming.description) ||
      normStr(existing.material) !== normStr(incoming.material) ||
      normStr(existing.use) !== normStr(incoming.use);

    if (
      classificationInputChanged &&
      existing.classification.status !== 'pending'
    ) {
      resetItemIds.push(existing._id);
    }

    const nextClassification = classificationInputChanged
      ? {
          status: 'pending' as const,
          candidates: [],
          clarifyingQuestion: null,
          additionalInfo: null,
          approvedCode: null,
          approvedSource: null,
          approvedBy: null,
          approvedAt: null,
          overridden: false,
          classifiedAt: null,
        }
      : existing.classification;

    return {
      _id: existing._id,
      description: incoming.description,
      quantity: incoming.quantity ?? null,
      unit: incoming.unit ?? null,
      unitPrice: incoming.unitPrice ?? null,
      totalValue: incoming.totalValue ?? null,
      countryOfOrigin: incoming.countryOfOrigin ?? null,
      material: incoming.material ?? null,
      use: incoming.use ?? null,
      classification: nextClassification,
    };
  });

  doc.set('lineItems', nextLineItems);
  doc.status = recomputeDocumentStatus(doc);
  await doc.save();

  await logAudit({
    document: doc._id,
    user: req.user._id,
    action: 'ITEMS_EDITED',
    itemId: null,
    meta: { itemCount: doc.lineItems.length, resetCount: resetItemIds.length },
  });

  await Promise.all(
    resetItemIds.map((itemId) =>
      logAudit({
        document: doc._id,
        user: req.user!._id,
        action: 'ITEM_RESET',
        itemId,
        meta: { reason: 'Line item attributes edited' },
      })
    )
  );

  res.json({
    success: true,
    data: doc,
  });
});

export const deleteDocument = asyncHandler(async (req: Request, res: Response) => {
  if (!req.user) {
    throw new ApiError(401, 'UNAUTHORIZED', 'Not authenticated');
  }

  const doc = await DocumentModel.findOneAndDelete({
    _id: req.params.id,
    owner: req.user._id,
  });

  if (!doc) {
    throw new ApiError(404, 'DOCUMENT_NOT_FOUND', 'Document not found');
  }

  await deleteDocumentAudits(doc._id);

  res.json({
    success: true,
    data: { deleted: true },
  });
});

export const getDocumentAudit = asyncHandler(async (req: Request, res: Response) => {
  if (!req.user) {
    throw new ApiError(401, 'UNAUTHORIZED', 'Not authenticated');
  }

  const doc = await DocumentModel.findOne({
    _id: req.params.id,
    owner: req.user._id,
  })
    .select('_id')
    .lean();

  if (!doc) {
    throw new ApiError(404, 'DOCUMENT_NOT_FOUND', 'Document not found');
  }

  const entries = await getDocumentAudits(doc._id);

  res.json({
    success: true,
    data: entries,
  });
});
