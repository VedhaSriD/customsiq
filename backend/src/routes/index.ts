import { Router } from 'express';
import adminRoutes from './admin.routes';
import authRoutes from './auth.routes';
import batchRoutes from './batch.routes';
import classificationRoutes from './classification.routes';
import documentRoutes from './document.routes';
import exportRoutes from './export.routes';
import tariffRoutes from './tariff.routes';
import usageRoutes from './usage.routes';

const router = Router();

router.get('/health', (_req, res) => {
  res.json({
    success: true,
    data: {
      status: 'ok',
      timestamp: new Date().toISOString(),
    },
  });
});

router.use('/auth', authRoutes);
router.use('/admin', adminRoutes);
router.use('/documents', documentRoutes);
router.use('/documents', classificationRoutes);
router.use('/documents', exportRoutes);
router.use('/batch', batchRoutes);
router.use('/tariff', tariffRoutes);
router.use('/usage', usageRoutes);

export default router;
