import { Router } from 'express';

import { tournamentController } from '../controllers/tournament.controller';
import { optionalAuth } from '../middleware/auth';
import { validateBody } from '../middleware/validate';
import { createTournamentSchema, submitMatchSchema } from '../validation/schemas';

const router = Router();

router.post('/create', optionalAuth, validateBody(createTournamentSchema), tournamentController.create.bind(tournamentController));
router.get('/list', tournamentController.listTournaments.bind(tournamentController));
router.get('/:tournamentId', tournamentController.getTournament.bind(tournamentController));
router.post('/:tournamentId/join', optionalAuth, tournamentController.join.bind(tournamentController));
router.post('/:tournamentId/match/:matchId/result', optionalAuth, validateBody(submitMatchSchema), tournamentController.submitMatch.bind(tournamentController));

export default router;
