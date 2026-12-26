import { randomUUID } from 'node:crypto';

import request from 'supertest';
import type { Express } from 'express';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

// This file needs a *tiny* auth cap, unlike the rest of the suite which sets a
// huge one in the shared setup. The limiter reads the cap at module-load time,
// so we set the low value and then import the app fresh (this file has not
// imported it yet, so no module reset is needed and the shared Mongo
// connection from the setup file stays intact).
describe('auth rate limiter', () => {
	let app: Express;
	let previous: string | undefined;

	beforeAll(async () => {
		previous = process.env.AUTH_RATE_LIMIT_MAX;
		process.env.AUTH_RATE_LIMIT_MAX = '3';
		app = (await import('../../src/app')).default;
	});

	afterAll(() => {
		process.env.AUTH_RATE_LIMIT_MAX = previous;
	});

	it('returns a 429 with the expected shape after exceeding the cap', async () => {
		const attempt = () =>
			request(app).post('/api/auth/login').send({ email: 'x@y.com', password: randomUUID() });

		// The first 3 are allowed through to the controller (they fail auth with
		// 401, but are not rate-limited).
		for (let i = 0; i < 3; i++) {
			const res = await attempt();
			expect(res.status).toBe(401);
		}

		// The 4th trips the limiter.
		const limited = await attempt();
		expect(limited.status).toBe(429);
		expect(limited.body.success).toBe(false);
		expect(limited.body.error).toMatch(/too many/i);
	});
});
