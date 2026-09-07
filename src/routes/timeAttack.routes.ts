import { Router } from 'express';

import { timeAttackController } from '../controllers/timeAttack.controller';

const router = Router();

router.post('/submit', timeAttackController.submit.bind(timeAttackController));
router.get('/leaderboard', timeAttackController.getLeaderboard.bind(timeAttackController));
router.get('/personal-best', timeAttackController.getPersonalBest.bind(timeAttackController));

export default router;
