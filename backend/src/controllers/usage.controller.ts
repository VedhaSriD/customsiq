import { Request, Response } from 'express';
import { getMonthlyUsageSummary } from '../services/audit.service';
import { ApiError } from '../utils/ApiError';
import { asyncHandler } from '../utils/asyncHandler';

export const getUsageSummary = asyncHandler(async (req: Request, res: Response) => {
  if (!req.user) {
    throw new ApiError(401, 'UNAUTHORIZED', 'Not authenticated');
  }

  const month =
    typeof req.query.month === 'string' ? req.query.month : undefined;
  const summary = await getMonthlyUsageSummary(req.user._id, month);

  res.json({
    success: true,
    data: summary,
  });
});
