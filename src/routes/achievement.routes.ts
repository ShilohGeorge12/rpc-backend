import { Router } from 'express';

import { achievementController } from '../controllers/achievement.controller';
import { optionalAuth } from '../middleware/auth';

const router = Router();

router.get('/', optionalAuth, achievementController.getAll.bind(achievementController));
router.post('/check', optionalAuth, achievementController.checkAndUnlock.bind(achievementController));
router.get('/stats', optionalAuth, achievementController.getStats.bind(achievementController));

export default router;
