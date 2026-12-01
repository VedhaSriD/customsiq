import { Request, Response } from 'express';
import { ApprovalSource } from '../models/Document.model';
import {
  approveDocumentItem,
  classifyAllDocumentItems,
  classifyDocumentItem,
} from '../services/classification.service';
import { ApiError } from '../utils/ApiError';
import { asyncHandler } from '../utils/asyncHandler';

export const classifyItem = asyncHandler(async (req: Request, res: Response) => {
  if (!req.user) {
    throw new ApiError(401, 'UNAUTHORIZED', 'Not authenticated');
  }

  const { id, itemId } = req.params;
  const { additionalInfo } = req.body as { additionalInfo?: string };

  const updatedItem = await classifyDocumentItem(
    req.user._id,
    id,
    itemId,
    additionalInfo
  );

  res.json({
    success: true,
    data: updatedItem,
  });
});

export const classifyAllItems = asyncHandler(async (req: Request, res: Response) => {
  if (!req.user) {
    throw new ApiError(401, 'UNAUTHORIZED', 'Not authenticated');
  }

  const updatedDoc = await classifyAllDocumentItems(req.user._id, req.params.id);

  res.json({
    success: true,
    data: updatedDoc,
  });
});

export const approveItem = asyncHandler(async (req: Request, res: Response) => {
  if (!req.user) {
    throw new ApiError(401, 'UNAUTHORIZED', 'Not authenticated');
  }

  const { id, itemId } = req.params;
  const { code, source } = req.body as {
    code: string;
    source: ApprovalSource;
  };

  const updatedDoc = await approveDocumentItem(
    req.user._id,
    id,
    itemId,
    code,
    source
  );

  res.json({
    success: true,
    data: updatedDoc,
  });
});
