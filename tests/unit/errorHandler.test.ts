import { describe, expect, it } from 'vitest';

import { AppError } from '../../src/middleware/errorHandler';

describe('AppError', () => {
	it('stores the message, status code and cause', () => {
		const cause = new Error('db exploded');
		const err = new AppError('Something failed', 503, cause);
		expect(err.message).toBe('Something failed');
		expect(err.statusCode).toBe(503);
		expect(err.cause).toBe(cause);
	});

	it('defaults the status code to 500', () => {
		expect(new AppError('oops').statusCode).toBe(500);
	});
});

describe('AppError.from', () => {
	it('returns an existing AppError unchanged, preserving its status', () => {
		const original = new AppError('Not found', 404);
		const wrapped = AppError.from(original, 'Fallback message', 500);
		expect(wrapped).toBe(original);
		expect(wrapped.statusCode).toBe(404);
		expect(wrapped.message).toBe('Not found');
	});

	it('wraps a non-AppError, keeping the original as cause', () => {
		const raw = new Error('mongo timeout');
		const wrapped = AppError.from(raw, 'Failed to fetch stats', 500);
		expect(wrapped).toBeInstanceOf(AppError);
		expect(wrapped.message).toBe('Failed to fetch stats');
		expect(wrapped.statusCode).toBe(500);
		expect(wrapped.cause).toBe(raw);
	});

	it('wraps a thrown non-Error value', () => {
		const wrapped = AppError.from('string failure', 'Wrapped', 400);
		expect(wrapped.statusCode).toBe(400);
		expect(wrapped.cause).toBe('string failure');
	});
});
