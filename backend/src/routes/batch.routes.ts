import { Router } from 'express';
import { classifyBatch } from '../controllers/batch.controller';
import { requireAuth } from '../middleware/auth.middleware';
import { classifyRateLimiter } from '../middleware/rateLimit.middleware';
import { uploadBatchCsvMiddleware } from '../middleware/upload.middleware';

const router = Router();

router.post(
  '/classify',
  requireAuth,
  classifyRateLimiter,
  uploadBatchCsvMiddleware,
  classifyBatch
);

export default router;
