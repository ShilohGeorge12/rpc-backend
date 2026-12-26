import { NextFunction, Request, Response } from 'express';

import { ApiResponse } from '../types';

export class AppError extends Error {
	statusCode: number;
	cause?: unknown;

	constructor(message: string, statusCode: number = 500, cause?: unknown) {
		super(message);
		this.statusCode = statusCode;
		this.cause = cause;
		Error.captureStackTrace(this, this.constructor);
	}

	/**
	 * Return the error unchanged if it is already an AppError (preserving its
	 * status and message); otherwise wrap it, keeping the original as `cause`
	 * so the real failure is still logged while the client sees a safe message.
	 */
	static from(error: unknown, message: string, statusCode: number = 500): AppError {
		if (error instanceof AppError) return error;
		return new AppError(message, statusCode, error);
	}
}

export const errorHandler = (err: Error | AppError, req: Request, res: Response, next: NextFunction) => {
	console.error('Error:', err);
	if (err instanceof AppError && err.cause) {
		console.error('Caused by:', err.cause);
	}

	const statusCode = err instanceof AppError ? err.statusCode : 500;
	const message = err.message || 'Internal Server Error';

	const response: ApiResponse = {
		success: false,
		error: message,
	};

	// Don't expose stack traces in production
	if (process.env.NODE_ENV === 'development') {
		response.message = err.stack;
	}

	res.status(statusCode).json(response);
};

// 404 handler
export const notFound = (req: Request, res: Response, next: NextFunction) => {
	const error = new AppError(`Not Found - ${req.originalUrl}`, 404);
	next(error);
};
