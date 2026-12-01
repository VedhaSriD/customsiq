import { Router } from 'express';
import { exportDocument } from '../controllers/export.controller';
import { requireAuth } from '../middleware/auth.middleware';
import { validate } from '../middleware/validate.middleware';
import {
  documentIdParamSchema,
  exportQuerySchema,
} from '../validators/document.validator';

const router = Router();

router.get(
  '/:id/export',
  requireAuth,
  validate({ params: documentIdParamSchema, query: exportQuerySchema }),
  exportDocument
);

export default router;
