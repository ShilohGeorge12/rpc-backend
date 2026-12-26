import { defineConfig } from 'vitest/config';

export default defineConfig({
	test: {
		// Node environment; these are server/unit tests, no DOM needed.
		environment: 'node',
		globals: true,
		// Setup runs before every test file: it pins env vars and wires an
		// in-memory MongoDB so no test ever touches a real database.
		setupFiles: ['./tests/setup.ts'],
		include: ['tests/**/*.test.ts'],
		// Integration tests share a single in-memory Mongo; run files serially
		// to keep connection/teardown deterministic.
		fileParallelism: false,
		testTimeout: 30000,
		hookTimeout: 60000,
	},
});
