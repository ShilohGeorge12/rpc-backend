import { Router } from 'express';

import { timeAttackController } from '../controllers/timeAttack.controller';
import { optionalAuth } from '../middleware/auth';
import { validateBody } from '../middleware/validate';
import { timeAttackSubmitSchema } from '../validation/schemas';

const router = Router();

router.post('/submit', optionalAuth, validateBody(timeAttackSubmitSchema), timeAttackController.submit.bind(timeAttackController));
router.get('/leaderboard', timeAttackController.getLeaderboard.bind(timeAttackController));
router.get('/personal-best', optionalAuth, timeAttackController.getPersonalBest.bind(timeAttackController));

export default router;
