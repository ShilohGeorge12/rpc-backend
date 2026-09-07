import { Router } from 'express';

import { achievementController } from '../controllers/achievement.controller';

const router = Router();

router.get('/', achievementController.getAll.bind(achievementController));
router.post('/check', achievementController.checkAndUnlock.bind(achievementController));
router.get('/stats', achievementController.getStats.bind(achievementController));

export default router;
