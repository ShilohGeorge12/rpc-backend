import { NextFunction, Request, Response } from 'express';
import { v4 as uuidv4 } from 'uuid';

// Extend Express Request type
declare global {
	namespace Express {
		interface Request {
			sessionId: string;
		}
	}
}

export const sessionMiddleware = (req: Request, res: Response, next: NextFunction) => {
	let sessionId = req.headers['x-session-id'] as string;

	if (!sessionId) {
		sessionId = uuidv4();
		// Don't set cookie automatically - client needs to capture from response
	}

	req.sessionId = sessionId;

	// Return sessionId in response header for client to store
	res.setHeader('X-Session-Id', sessionId);

	next();
};
