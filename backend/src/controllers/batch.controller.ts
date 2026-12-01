import { Request, Response } from 'express';
import { classifyBatchCsv } from '../services/batch.service';
import { ApiError } from '../utils/ApiError';
import { asyncHandler } from '../utils/asyncHandler';

export const classifyBatch = asyncHandler(async (req: Request, res: Response) => {
  if (!req.user || !req.file) {
    throw new ApiError(400, 'FILE_REQUIRED', 'CSV file is required');
  }

  const result = await classifyBatchCsv(req.user._id, req.file.buffer);

  res.json({
    success: true,
    data: result,
  });
});
