import cors from 'cors';
import express from 'express';
import helmet from 'helmet';
import morgan from 'morgan';
import { rateLimit } from 'express-rate-limit';

import { errorHandler, notFound } from './middleware/errorHandler';
import { sessionMiddleware } from './middleware/session';
import routes from './routes';

const app = express();

// Security headers
app.use(helmet());

// Request logging (concise in production, verbose in development)
app.use(morgan(process.env.NODE_ENV === 'production' ? 'combined' : 'dev'));

// Middleware
app.use(
	cors({
		origin: process.env.FRONTEND_URL,
		credentials: true,
		exposedHeaders: ['X-Session-Id'],
	})
);
app.use(express.json({ limit: '100kb' }));
app.use(sessionMiddleware);

// Rate limiting: a generous global cap, plus a stricter cap on auth. The caps
// default to production values but can be overridden via env (used by the test
// suite to disable or tighten limits without touching request behaviour).
const parseLimit = (value: string | undefined, fallback: number): number => {
	const parsed = Number(value);
	return Number.isFinite(parsed) && parsed > 0 ? parsed : fallback;
};

const apiLimiter = rateLimit({
	windowMs: 15 * 60 * 1000, // 15 minutes
	max: parseLimit(process.env.RATE_LIMIT_MAX, 600),
	standardHeaders: true,
	legacyHeaders: false,
	message: { success: false, error: 'Too many requests, please slow down.' },
});

const authLimiter = rateLimit({
	windowMs: 15 * 60 * 1000,
	max: parseLimit(process.env.AUTH_RATE_LIMIT_MAX, 30),
	standardHeaders: true,
	legacyHeaders: false,
	message: { success: false, error: 'Too many authentication attempts, please try again later.' },
});

app.use('/api', apiLimiter);
app.use('/api/auth', authLimiter);

// Routes
app.use('/api', routes);

// Health check
app.get('/', (req, res) => {
	res.json({ message: 'API Running', sessionId: req.sessionId });
});

// Error handling (should be last)
app.use(notFound);
app.use(errorHandler);

export default app;
