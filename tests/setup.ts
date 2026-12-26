import { MongoMemoryServer } from 'mongodb-memory-server';
import mongoose from 'mongoose';
import { afterAll, afterEach, beforeAll } from 'vitest';

// ── Env pinned before any app module loads ──────────────────────────────
// A deterministic JWT secret so tokens verify, and very high rate limits so
// the normal integration tests never trip the limiter. The dedicated
// rate-limit test overrides AUTH_RATE_LIMIT_MAX via an isolated re-import.
process.env.NODE_ENV = 'test';
process.env.JWT_SECRET = process.env.JWT_SECRET || 'test-jwt-secret';
process.env.RATE_LIMIT_MAX = process.env.RATE_LIMIT_MAX || '1000000';
process.env.AUTH_RATE_LIMIT_MAX = process.env.AUTH_RATE_LIMIT_MAX || '1000000';
process.env.FRONTEND_URL = process.env.FRONTEND_URL || 'http://localhost:8078';

let mongod: MongoMemoryServer;

beforeAll(async () => {
	mongod = await MongoMemoryServer.create();
	await mongoose.connect(mongod.getUri());
});

// Keep each test file isolated: wipe every collection between tests so state
// from one case never leaks into the next.
afterEach(async () => {
	const { collections } = mongoose.connection;
	for (const key of Object.keys(collections)) {
		await collections[key].deleteMany({});
	}
});

afterAll(async () => {
	await mongoose.disconnect();
	if (mongod) await mongod.stop();
});
