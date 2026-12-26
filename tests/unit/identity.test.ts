import { describe, expect, it } from 'vitest';

import { getIdentity } from '../../src/middleware/identity';
import { AuthRequest } from '../../src/types';

describe('getIdentity', () => {
	it('prefers the authenticated userId over the session id', () => {
		const req = { userId: 'user-123', sessionId: 'session-abc' } as AuthRequest;
		expect(getIdentity(req)).toBe('user-123');
	});

	it('falls back to the session id for anonymous requests', () => {
		const req = { sessionId: 'session-abc' } as AuthRequest;
		expect(getIdentity(req)).toBe('session-abc');
	});
});
