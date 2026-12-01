import { Router } from 'express';
import {
  createDocument,
  deleteDocument,
  getDocument,
  getDocumentAudit,
  listDocuments,
  updateDocument,
} from '../controllers/document.controller';
import { requireAuth } from '../middleware/auth.middleware';
import { uploadInvoiceMiddleware } from '../middleware/upload.middleware';
import { validate } from '../middleware/validate.middleware';
import {
  documentIdParamSchema,
  updateDocumentSchema,
} from '../validators/document.validator';

const router = Router();

router.use(requireAuth);

router.post('/', uploadInvoiceMiddleware, createDocument);
router.get('/', listDocuments);
router.get('/:id', validate({ params: documentIdParamSchema }), getDocument);
router.put(
  '/:id',
  validate({ params: documentIdParamSchema, body: updateDocumentSchema }),
  updateDocument
);
router.delete(
  '/:id',
  validate({ params: documentIdParamSchema }),
  deleteDocument
);
router.get(
  '/:id/audit',
  validate({ params: documentIdParamSchema }),
  getDocumentAudit
);

export default router;
