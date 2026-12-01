import { Router } from 'express';
import { getUsageSummary } from '../controllers/usage.controller';
import { requireAuth } from '../middleware/auth.middleware';
import { validate } from '../middleware/validate.middleware';
import { usageQuerySchema } from '../validators/classification.validator';

const router = Router();

router.get(
  '/summary',
  requireAuth,
  validate({ query: usageQuerySchema }),
  getUsageSummary
);

export default router;
