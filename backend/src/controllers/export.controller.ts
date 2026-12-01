import { Request, Response } from 'express';
import { exportPreDeclarationDraft } from '../services/export.service';
import { ApiError } from '../utils/ApiError';
import { asyncHandler } from '../utils/asyncHandler';

export const exportDocument = asyncHandler(async (req: Request, res: Response) => {
  if (!req.user) {
    throw new ApiError(401, 'UNAUTHORIZED', 'Not authenticated');
  }

  const format = req.query.format as 'pdf' | 'json';
  const result = await exportPreDeclarationDraft(
    req.user,
    req.params.id,
    format
  );

  res.setHeader('Content-Type', result.contentType);
  res.setHeader(
    'Content-Disposition',
    `attachment; filename="${result.fileName}"`
  );
  res.send(result.body);
});
