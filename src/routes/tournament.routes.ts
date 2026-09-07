import { Router } from 'express';

import { tournamentController } from '../controllers/tournament.controller';

const router = Router();

router.post('/create', tournamentController.create.bind(tournamentController));
router.get('/list', tournamentController.listTournaments.bind(tournamentController));
router.get('/:tournamentId', tournamentController.getTournament.bind(tournamentController));
router.post('/:tournamentId/join', tournamentController.join.bind(tournamentController));
router.post('/:tournamentId/match/:matchId/result', tournamentController.submitMatch.bind(tournamentController));

export default router;
