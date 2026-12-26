import { NextFunction, Response } from 'express';
import { ZodType } from 'zod';

import { AppError } from './errorHandler';
import { AuthRequest } from '../types';

/**
 * Validate and coerce req.body against a zod schema. On success the parsed
 * (and trimmed/defaulted) data replaces req.body so controllers receive a
 * clean, typed payload. On failure a 400 with a readable message is raised.
 */
export const validateBody =
	(schema: ZodType) => (req: AuthRequest, _res: Response, next: NextFunction) => {
		const result = schema.safeParse(req.body);
		if (!result.success) {
			const message = result.error.issues
				.map((issue) => `${issue.path.join('.') || 'body'}: ${issue.message}`)
				.join('; ');
			return next(new AppError(message || 'Invalid request body', 400));
		}
		req.body = result.data;
		next();
	};
