import { NextFunction, Response } from 'express';
import jwt from 'jsonwebtoken';

import { AppError } from './errorHandler';
import { AuthRequest, JwtPayload } from '../types';

const JWT_SECRET = process.env.JWT_SECRET || 'rps-dev-secret-change-in-production';

export const authMiddleware = (req: AuthRequest, res: Response, next: NextFunction) => {
	const authHeader = req.headers.authorization;

	if (!authHeader || !authHeader.startsWith('Bearer ')) {
		return next(new AppError('Authentication required. Please log in.', 401));
	}

	const token = authHeader.split(' ')[1];

	try {
		const decoded = jwt.verify(token, JWT_SECRET) as JwtPayload;
		req.userId = decoded.userId;
		next();
	} catch {
		return next(new AppError('Invalid or expired token. Please log in again.', 401));
	}
};

// Optional auth — sets userId if token present, but doesn't block
export const optionalAuth = (req: AuthRequest, _res: Response, next: NextFunction) => {
	const authHeader = req.headers.authorization;
	if (authHeader && authHeader.startsWith('Bearer ')) {
		try {
			const token = authHeader.split(' ')[1];
			const decoded = jwt.verify(token, JWT_SECRET) as JwtPayload;
			req.userId = decoded.userId;
		} catch {
			// Ignore invalid tokens for optional auth
		}
	}
	next();
};

export const generateToken = (userId: string): string => {
	return jwt.sign({ userId }, JWT_SECRET, { expiresIn: '30d' });
};
