import request from 'supertest';
import { describe, expect, it } from 'vitest';

import app from '../../src/app';

const SESSION = 'tourney-session';

interface Match {
	matchId: string;
	round: number;
	player1: string | null;
	player2: string | null;
	winner: string | null;
}

const createTournament = async (size = 4) => {
	const res = await request(app)
		.post('/api/tournament/create')
		.set('X-Session-Id', SESSION)
		.send({ name: 'Test Cup', size });
	return res;
};

const findHumanMatch = (brackets: Match[]): Match | undefined =>
	brackets.find((m) => !m.winner && (m.player1 === SESSION || m.player2 === SESSION));

describe('POST /api/tournament/create', () => {
	it('creates an in-progress bracket filled with bots (201)', async () => {
		const res = await createTournament(4);
		expect(res.status).toBe(201);
		expect(res.body.data.status).toBe('in_progress');
		expect(res.body.data.participants).toHaveLength(4);
		expect(res.body.data.participants).toContain(SESSION);
		// 4-player bracket: 2 semis + 1 final.
		expect(res.body.data.brackets).toHaveLength(3);
	});

	it('auto-resolves bot-vs-bot matches, leaving the human match open', async () => {
		const res = await createTournament(4);
		const human = findHumanMatch(res.body.data.brackets);
		expect(human).toBeDefined();
		// The human's opponent is seeded and the match is ready to play.
		expect(human?.player1).toBeTruthy();
		expect(human?.player2).toBeTruthy();
	});

	it('defaults to size 4 when size is omitted', async () => {
		const res = await request(app).post('/api/tournament/create').set('X-Session-Id', SESSION).send({ name: 'No Size' });
		expect(res.status).toBe(201);
		expect(res.body.data.size).toBe(4);
	});
});

describe('POST /api/tournament/:id/match/:matchId/result', () => {
	it('advances the human winner into the next round', async () => {
		const created = await createTournament(4);
		const tournamentId = created.body.data.tournamentId as string;
		const human = findHumanMatch(created.body.data.brackets)!;

		const res = await request(app)
			.post(`/api/tournament/${tournamentId}/match/${human.matchId}/result`)
			.set('X-Session-Id', SESSION)
			.send({ winner: SESSION, player1Move: 'Rock', player2Move: 'Scissors' });

		expect(res.status).toBe(200);
		const decided = res.body.data.brackets.find((m: Match) => m.matchId === human.matchId);
		expect(decided.winner).toBe(SESSION);
		// The human should now appear in a later-round match.
		const laterRound = res.body.data.brackets.filter((m: Match) => m.round > human.round);
		expect(laterRound.some((m: Match) => m.player1 === SESSION || m.player2 === SESSION)).toBe(true);
	});

	it('rejects a winner that is not a participant of the match (400)', async () => {
		const created = await createTournament(4);
		const tournamentId = created.body.data.tournamentId as string;
		const human = findHumanMatch(created.body.data.brackets)!;

		const res = await request(app)
			.post(`/api/tournament/${tournamentId}/match/${human.matchId}/result`)
			.set('X-Session-Id', SESSION)
			.send({ winner: 'someone-else' });
		expect(res.status).toBe(400);
	});
});

describe('GET /api/tournament/:id', () => {
	it('returns 404 for an unknown tournament', async () => {
		const res = await request(app).get('/api/tournament/does-not-exist');
		expect(res.status).toBe(404);
	});
});
