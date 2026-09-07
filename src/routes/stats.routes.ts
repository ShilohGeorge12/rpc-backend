import { Router } from 'express';

import { statsController } from '../controllers/stats.controller';

const router = Router();

router.get('/', statsController.getStats.bind(statsController));
router.post('/update', statsController.updateStats.bind(statsController));
router.post('/reset', statsController.resetStats.bind(statsController));
router.get('/leaderboard', statsController.getLeaderboard.bind(statsController));

export default router;
