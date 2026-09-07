import { NextFunction, Request, Response } from 'express';

import { ApiResponse } from '../types';

export class AppError extends Error {
	statusCode: number;

	constructor(message: string, statusCode: number = 500) {
		super(message);
		this.statusCode = statusCode;
		Error.captureStackTrace(this, this.constructor);
	}
}

export const errorHandler = (err: Error | AppError, req: Request, res: Response, next: NextFunction) => {
	console.error('Error:', err);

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
