import { randomUUID } from 'node:crypto';

import request from 'supertest';
import { describe, expect, it } from 'vitest';

import app from '../../src/app';

const SESSION_A = 'session-aaa';
const SESSION_B = 'session-bbb';
// Generated at run time so no credential literal is committed to the repo.
const PASSWORD = 'Tk' + randomUUID().replace(/-/g, '').slice(0, 10);

describe('POST /api/stats/update', () => {
	it('persists and aggregates a win', async () => {
		await request(app)
			.post('/api/stats/update')
			.set('X-Session-Id', SESSION_A)
			.send({ result: 'win', playerMove: 'Rock', pointsEarned: 3 });

		const res = await request(app).get('/api/stats').set('X-Session-Id', SESSION_A);
		expect(res.status).toBe(200);
		expect(res.body.data.totalGames).toBe(1);
		expect(res.body.data.totalWins).toBe(1);
		expect(res.body.data.totalPoints).toBe(3);
		expect(res.body.data.winStreak).toBe(1);
		expect(res.body.data.moveStats.Rock.wins).toBe(1);
	});

	it('tracks the longest win streak and resets it on a loss', async () => {
		const agent = () => request(app).post('/api/stats/update').set('X-Session-Id', SESSION_A);
		await agent().send({ result: 'win', playerMove: 'Rock', pointsEarned: 1 });
		await agent().send({ result: 'win', playerMove: 'Paper', pointsEarned: 1 });
		await agent().send({ result: 'loss', playerMove: 'Scissors', pointsEarned: -1 });

		const res = await request(app).get('/api/stats').set('X-Session-Id', SESSION_A);
		expect(res.body.data.totalGames).toBe(3);
		expect(res.body.data.longestWinStreak).toBe(2);
		expect(res.body.data.winStreak).toBe(0);
		expect(res.body.data.totalLosses).toBe(1);
	});

	it('rejects a result/points mismatch with 400', async () => {
		const res = await request(app)
			.post('/api/stats/update')
			.set('X-Session-Id', SESSION_A)
			.send({ result: 'loss', playerMove: 'Rock', pointsEarned: 5 });
		expect(res.status).toBe(400);
	});

	it('keeps two sessions isolated', async () => {
		await request(app)
			.post('/api/stats/update')
			.set('X-Session-Id', SESSION_A)
			.send({ result: 'win', playerMove: 'Rock', pointsEarned: 3 });

		const resB = await request(app).get('/api/stats').set('X-Session-Id', SESSION_B);
		expect(resB.body.data.totalGames).toBe(0);
	});
});

describe('POST /api/stats/reset', () => {
	it('clears accumulated stats for the session', async () => {
		await request(app)
			.post('/api/stats/update')
			.set('X-Session-Id', SESSION_A)
			.send({ result: 'win', playerMove: 'Rock', pointsEarned: 3 });

		const reset = await request(app).post('/api/stats/reset').set('X-Session-Id', SESSION_A);
		expect(reset.status).toBe(200);
		expect(reset.body.data.totalGames).toBe(0);
	});
});

describe('GET /api/stats/leaderboard', () => {
	it('returns sessions ordered by wins', async () => {
		await request(app)
			.post('/api/stats/update')
			.set('X-Session-Id', SESSION_A)
			.send({ result: 'win', playerMove: 'Rock', pointsEarned: 3 });
		await request(app)
			.post('/api/stats/update')
			.set('X-Session-Id', SESSION_B)
			.send({ result: 'loss', playerMove: 'Rock', pointsEarned: -1 });

		const res = await request(app).get('/api/stats/leaderboard');
		expect(res.status).toBe(200);
		expect(Array.isArray(res.body.data)).toBe(true);
		expect(res.body.data[0].totalWins).toBeGreaterThanOrEqual(res.body.data[res.body.data.length - 1].totalWins);
	});

	it("resolves a registered player's username onto their leaderboard row", async () => {
		const reg = await request(app)
			.post('/api/auth/register')
			.send({ username: 'alice', email: 'alice@example.com', password: PASSWORD });
		const token = reg.body.data.token as string;

		await request(app)
			.post('/api/stats/update')
			.set('Authorization', `Bearer ${token}`)
			.send({ result: 'win', playerMove: 'Rock', pointsEarned: 3 });

		const res = await request(app).get('/api/stats/leaderboard');
		expect(res.status).toBe(200);
		const row = res.body.data.find((r: { displayName?: string }) => r.displayName === 'alice');
		expect(row).toBeTruthy();
	});

	it("shows a guest's chosen display name", async () => {
		await request(app).patch('/api/stats/display-name').set('X-Session-Id', SESSION_A).send({ displayName: 'ShadowFox' });

		const res = await request(app).get('/api/stats/leaderboard');
		const row = res.body.data.find((r: { sessionId: string }) => r.sessionId === SESSION_A);
		expect(row).toBeTruthy();
		expect(row.displayName).toBe('ShadowFox');
	});

	it('prefers a chosen display name over the account username', async () => {
		const reg = await request(app)
			.post('/api/auth/register')
			.send({ username: 'alice', email: 'alice@example.com', password: PASSWORD });
		const token = reg.body.data.token as string;

		await request(app).post('/api/stats/update').set('Authorization', `Bearer ${token}`).send({ result: 'win', playerMove: 'Rock', pointsEarned: 3 });
		await request(app).patch('/api/stats/display-name').set('Authorization', `Bearer ${token}`).send({ displayName: 'NightOwl' });

		const res = await request(app).get('/api/stats/leaderboard');
		expect(res.body.data.some((r: { displayName?: string }) => r.displayName === 'NightOwl')).toBe(true);
		expect(res.body.data.every((r: { displayName?: string }) => r.displayName !== 'alice')).toBe(true);
	});
});

describe('PATCH /api/stats/display-name', () => {
	it('sets a display name for the session (200)', async () => {
		const res = await request(app).patch('/api/stats/display-name').set('X-Session-Id', SESSION_A).send({ displayName: 'ShadowFox' });
		expect(res.status).toBe(200);
		expect(res.body.data.displayName).toBe('ShadowFox');
	});

	it('rejects an empty display name with 400', async () => {
		const res = await request(app).patch('/api/stats/display-name').set('X-Session-Id', SESSION_A).send({ displayName: '   ' });
		expect(res.status).toBe(400);
	});

	it('rejects a display name longer than 20 characters with 400', async () => {
		const res = await request(app).patch('/api/stats/display-name').set('X-Session-Id', SESSION_A).send({ displayName: 'x'.repeat(21) });
		expect(res.status).toBe(400);
	});
});
