import { Router } from 'express';

import { statsController } from '../controllers/stats.controller';
import { optionalAuth } from '../middleware/auth';
import { validateBody } from '../middleware/validate';
import { setDisplayNameSchema, updateStatsSchema } from '../validation/schemas';

const router = Router();

router.get('/', optionalAuth, statsController.getStats.bind(statsController));
router.post('/update', optionalAuth, validateBody(updateStatsSchema), statsController.updateStats.bind(statsController));
router.post('/reset', optionalAuth, statsController.resetStats.bind(statsController));
router.patch('/display-name', optionalAuth, validateBody(setDisplayNameSchema), statsController.setDisplayName.bind(statsController));
router.get('/leaderboard', statsController.getLeaderboard.bind(statsController));

export default router;
