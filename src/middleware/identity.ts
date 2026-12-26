import { AuthRequest } from '../types';

/**
 * Canonical identity for a request.
 *
 * Logged-in users are keyed by their account id (set by optionalAuth from the
 * JWT). Anonymous users fall back to the per-browser session id, which the
 * session middleware guarantees is always present (generated and echoed back
 * via the X-Session-Id header when the client does not supply one).
 *
 * Using a single resolver everywhere keeps stats, achievements, saves,
 * time-attack results and tournaments consistently scoped to one owner.
 */
export const getIdentity = (req: AuthRequest): string => {
	return req.userId || req.sessionId;
};
