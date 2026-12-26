import request from 'supertest';
import { describe, expect, it } from 'vitest';

import app from '../../src/app';

const SESSION = 'ta-session';
const validRun = { score: 20, totalRounds: 10, avgReactionTime: 450, reactionTimes: [400, 500], bonusPoints: 3 };

describe('POST /api/time-attack/submit', () => {
	it('stores a valid run (201)', async () => {
		const res = await request(app).post('/api/time-attack/submit').set('X-Session-Id', SESSION).send(validRun);
		expect(res.status).toBe(201);
		expect(res.body.data.score).toBe(20);
	});

	it('rejects an inflated score with 400', async () => {
		const res = await request(app)
			.post('/api/time-attack/submit')
			.set('X-Session-Id', SESSION)
			.send({ ...validRun, score: 500 });
		expect(res.status).toBe(400);
	});
});

describe('GET /api/time-attack/personal-best', () => {
	it('returns the highest-scoring run for the session', async () => {
		await request(app).post('/api/time-attack/submit').set('X-Session-Id', SESSION).send({ ...validRun, score: 12 });
		await request(app).post('/api/time-attack/submit').set('X-Session-Id', SESSION).send({ ...validRun, score: 27 });

		const res = await request(app).get('/api/time-attack/personal-best').set('X-Session-Id', SESSION);
		expect(res.status).toBe(200);
		expect(res.body.data.score).toBe(27);
	});

	it('returns null when the session has no runs', async () => {
		const res = await request(app).get('/api/time-attack/personal-best').set('X-Session-Id', 'empty-session');
		expect(res.status).toBe(200);
		expect(res.body.data).toBeNull();
	});
});
