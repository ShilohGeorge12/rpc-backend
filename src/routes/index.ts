import { Router } from 'express';

import achievementRoutes from './achievement.routes';
import authRoutes from './auth.routes';
import saveRoutes from './save.routes';
import statsRoutes from './stats.routes';
import timeAttackRoutes from './timeAttack.routes';
import tournamentRoutes from './tournament.routes';

const router = Router();

// Health check
router.get('/health', (_req, res) => {
	res.json({ status: 'ok', timestamp: new Date() });
});

// Mount routes
router.use('/auth', authRoutes);
router.use('/stats', statsRoutes);
router.use('/sessions', saveRoutes);
router.use('/achievements', achievementRoutes);
router.use('/time-attack', timeAttackRoutes);
router.use('/tournament', tournamentRoutes);

export default router;
