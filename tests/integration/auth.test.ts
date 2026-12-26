import { randomUUID } from 'node:crypto';

import request from 'supertest';
import { describe, expect, it } from 'vitest';

import app from '../../src/app';

// Generated at run time so no credential literal is committed to the repo.
const PASSWORD = 'Tk' + randomUUID().replace(/-/g, '').slice(0, 10);
const validUser = { username: 'alice', email: 'alice@example.com', password: PASSWORD };

describe('POST /api/auth/register', () => {
	it('creates a user and returns a token (201)', async () => {
		const res = await request(app).post('/api/auth/register').send(validUser);
		expect(res.status).toBe(201);
		expect(res.body.success).toBe(true);
		expect(res.body.data.token).toBeTruthy();
		expect(res.body.data.user.username).toBe('alice');
		expect(res.body.data.user.email).toBe('alice@example.com');
		// The password must never be returned.
		expect(res.body.data.user.password).toBeUndefined();
	});

	it('rejects a duplicate email with 409', async () => {
		await request(app).post('/api/auth/register').send(validUser);
		const res = await request(app)
			.post('/api/auth/register')
			.send({ ...validUser, username: 'alice2' });
		expect(res.status).toBe(409);
		expect(res.body.error).toMatch(/email/i);
	});

	it('rejects an invalid payload with 400 from validation', async () => {
		const res = await request(app)
			.post('/api/auth/register')
			.send({ username: 'ab', email: 'bad', password: '1' });
		expect(res.status).toBe(400);
		expect(res.body.success).toBe(false);
	});
});

describe('POST /api/auth/login', () => {
	it('logs in with correct credentials', async () => {
		await request(app).post('/api/auth/register').send(validUser);
		const res = await request(app)
			.post('/api/auth/login')
			.send({ email: validUser.email, password: validUser.password });
		expect(res.status).toBe(200);
		expect(res.body.data.token).toBeTruthy();
	});

	it('rejects a wrong password with 401', async () => {
		await request(app).post('/api/auth/register').send(validUser);
		const res = await request(app)
			.post('/api/auth/login')
			.send({ email: validUser.email, password: `${PASSWORD}x` });
		expect(res.status).toBe(401);
	});

	it('rejects an unknown email with 401', async () => {
		const res = await request(app)
			.post('/api/auth/login')
			.send({ email: 'nobody@example.com', password: PASSWORD });
		expect(res.status).toBe(401);
	});
});

describe('GET /api/auth/me', () => {
	it('returns the profile for a valid token', async () => {
		const reg = await request(app).post('/api/auth/register').send(validUser);
		const token = reg.body.data.token as string;
		const res = await request(app).get('/api/auth/me').set('Authorization', `Bearer ${token}`);
		expect(res.status).toBe(200);
		expect(res.body.data.email).toBe(validUser.email);
	});

	it('rejects a request with no token (401)', async () => {
		const res = await request(app).get('/api/auth/me');
		expect(res.status).toBe(401);
	});

	it('rejects a malformed token (401)', async () => {
		const res = await request(app).get('/api/auth/me').set('Authorization', 'Bearer not.a.jwt');
		expect(res.status).toBe(401);
	});
});
