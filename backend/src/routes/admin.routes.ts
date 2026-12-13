import { Router } from 'express';
import rateLimit from 'express-rate-limit';
import multer from 'multer';
import * as adminController from '../controllers/admin.controller';
import { requireAdmin } from '../middleware/admin.middleware';
import { requireAuth } from '../middleware/auth.middleware';

const router = Router();

const adminLimiter = rateLimit({
  windowMs: 60 * 1000,
  max: 120,
  standardHeaders: true,
  legacyHeaders: false,
});

const tariffUpload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 5 * 1024 * 1024, files: 1 },
});

router.use(adminLimiter, requireAuth, requireAdmin);

router.get('/status', adminController.getStatus);
router.get('/users', adminController.getUsers);
router.patch('/users/:id/disable', adminController.toggleDisableUser);
router.delete('/users/:id', adminController.deleteUser);
router.get('/documents', adminController.getDocuments);
router.delete('/documents/:id', adminController.deleteDocument);
router.get('/usage', adminController.getUsage);
router.get('/tariffs', adminController.getTariffs);
router.post(
  '/tariffs/upload',
  tariffUpload.single('file'),
  adminController.uploadTariffs
);
router.get('/audit', adminController.getAuditLogs);

export default router;
