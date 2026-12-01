import { Router } from 'express';
import { getTariffMeta, searchTariff } from '../controllers/tariff.controller';
import { requireAuth } from '../middleware/auth.middleware';
import { validate } from '../middleware/validate.middleware';
import { tariffSearchQuerySchema } from '../validators/classification.validator';

const router = Router();

router.use(requireAuth);

router.get(
  '/search',
  validate({ query: tariffSearchQuerySchema }),
  searchTariff
);
router.get('/meta', getTariffMeta);

export default router;
