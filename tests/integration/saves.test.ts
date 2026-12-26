import request from 'supertest';
import { describe, expect, it } from 'vitest';

import app from '../../src/app';

const OWNER = 'save-owner';
const OTHER = 'save-other';

const makeSave = (overrides: Record<string, unknown> = {}) => ({
	saveName: 'My Run',
	matchType: 'bestOf3',
	difficulty: 'medium',
	score: 5,
	playerWins: 2,
	cpuWins: 1,
	roundsPlayed: 3,
	...overrides,
});

describe('save slots lifecycle', () => {
	it('creates a save (201) and lists it for the owner', async () => {
		const create = await request(app).post('/api/sessions/save').set('X-Session-Id', OWNER).send(makeSave());
		expect(create.status).toBe(201);
		expect(create.body.data._id).toBeTruthy();
		expect(create.body.data.saveName).toBe('My Run');

		const list = await request(app).get('/api/sessions/saves').set('X-Session-Id', OWNER);
		expect(list.status).toBe(200);
		expect(list.body.data).toHaveLength(1);
	});

	it('strips unknown keys on create', async () => {
		const create = await request(app)
			.post('/api/sessions/save')
			.set('X-Session-Id', OWNER)
			.send(makeSave({ injected: 'evil' }));
		expect(create.status).toBe(201);
		expect(create.body.data.injected).toBeUndefined();
	});

	it('updates an existing save', async () => {
		const create = await request(app).post('/api/sessions/save').set('X-Session-Id', OWNER).send(makeSave());
		const id = create.body.data._id as string;

		const update = await request(app)
			.put(`/api/sessions/saves/${id}`)
			.set('X-Session-Id', OWNER)
			.send({ score: 99, completed: true });
		expect(update.status).toBe(200);
		expect(update.body.data.score).toBe(99);
		expect(update.body.data.completed).toBe(true);
	});

	it('deletes a save and then 404s on fetch', async () => {
		const create = await request(app).post('/api/sessions/save').set('X-Session-Id', OWNER).send(makeSave());
		const id = create.body.data._id as string;

		const del = await request(app).delete(`/api/sessions/saves/${id}`).set('X-Session-Id', OWNER);
		expect(del.status).toBe(200);

		const fetch = await request(app).get(`/api/sessions/saves/${id}`).set('X-Session-Id', OWNER);
		expect(fetch.status).toBe(404);
	});

	it('does not let another session read or delete the save', async () => {
		const create = await request(app).post('/api/sessions/save').set('X-Session-Id', OWNER).send(makeSave());
		const id = create.body.data._id as string;

		const read = await request(app).get(`/api/sessions/saves/${id}`).set('X-Session-Id', OTHER);
		expect(read.status).toBe(404);

		const del = await request(app).delete(`/api/sessions/saves/${id}`).set('X-Session-Id', OTHER);
		expect(del.status).toBe(404);

		// Still present for the real owner.
		const ownerRead = await request(app).get(`/api/sessions/saves/${id}`).set('X-Session-Id', OWNER);
		expect(ownerRead.status).toBe(200);
	});
});
