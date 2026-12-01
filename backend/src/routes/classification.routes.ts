import { Router } from 'express';
import {
  approveItem,
  classifyAllItems,
  classifyItem,
} from '../controllers/classification.controller';
import { requireAuth } from '../middleware/auth.middleware';
import { classifyRateLimiter } from '../middleware/rateLimit.middleware';
import { validate } from '../middleware/validate.middleware';
import {
  approveItemBodySchema,
  classifyItemBodySchema,
  itemParamsSchema,
} from '../validators/classification.validator';
import { documentIdParamSchema } from '../validators/document.validator';

const router = Router();

router.use(requireAuth);

router.post(
  '/:id/items/:itemId/classify',
  classifyRateLimiter,
  validate({ params: itemParamsSchema, body: classifyItemBodySchema }),
  classifyItem
);

router.post(
  '/:id/classify-all',
  classifyRateLimiter,
  validate({ params: documentIdParamSchema }),
  classifyAllItems
);

router.post(
  '/:id/items/:itemId/approve',
  validate({ params: itemParamsSchema, body: approveItemBodySchema }),
  approveItem
);

export default router;
