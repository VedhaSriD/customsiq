import { Request, Response } from 'express';
import { TariffCode } from '../models/TariffCode.model';
import { asyncHandler } from '../utils/asyncHandler';
import { escapeRegex } from '../utils/regex';

export const searchTariff = asyncHandler(async (req: Request, res: Response) => {
  const q = String(req.query.q ?? '').trim();
  const escaped = escapeRegex(q);
  const codeRegex = new RegExp(`^${escaped}`);
  const descRegex = new RegExp(escaped, 'i');

  const results = await TariffCode.find({
    $or: [{ code: { $regex: codeRegex } }, { description: { $regex: descRegex } }],
  })
    .select('code description chapter heading dutyBasic unit country source')
    .sort({ code: 1 })
    .limit(20)
    .lean();

  res.json({
    success: true,
    data: results,
  });
});

export const getTariffMeta = asyncHandler(async (_req: Request, res: Response) => {
  const [count, sources] = await Promise.all([
    TariffCode.countDocuments(),
    TariffCode.distinct('source'),
  ]);

  res.json({
    success: true,
    data: {
      count,
      sources: sources.sort(),
    },
  });
});
