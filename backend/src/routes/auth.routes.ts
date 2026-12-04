import { Router } from 'express';
import { authConfig, login, me, register } from '../controllers/auth.controller';
import { requireAuth } from '../middleware/auth.middleware';
import { authRateLimiter } from '../middleware/rateLimit.middleware';
import { validate } from '../middleware/validate.middleware';
import { loginSchema, registerSchema } from '../validators/auth.validator';

const router = Router();

router.get('/config', authConfig);
router.post(
  '/register',
  authRateLimiter,
  validate({ body: registerSchema }),
  register
);
router.get('/config', authConfig);
router.post('/login', authRateLimiter, validate({ body: loginSchema }), login);
router.get('/me', requireAuth, me);

export default router;
