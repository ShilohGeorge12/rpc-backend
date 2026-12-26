import { Router } from 'express';

import { authController } from '../controllers/auth.controller';
import { authMiddleware } from '../middleware/auth';
import { validateBody } from '../middleware/validate';
import { loginSchema, registerSchema, updateProfileSchema } from '../validation/schemas';

const router = Router();

router.post('/register', validateBody(registerSchema), authController.register.bind(authController));
router.post('/login', validateBody(loginSchema), authController.login.bind(authController));
router.get('/me', authMiddleware, authController.getMe.bind(authController));
router.put('/profile', authMiddleware, validateBody(updateProfileSchema), authController.updateProfile.bind(authController));

export default router;
