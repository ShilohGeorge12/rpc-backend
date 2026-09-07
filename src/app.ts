import cors from 'cors';
import express from 'express';

import { errorHandler, notFound } from './middleware/errorHandler';
import { sessionMiddleware } from './middleware/session';
import routes from './routes';

const app = express();

// Middleware
app.use(
	cors({
		origin: process.env.FRONTEND_URL,
		credentials: true,
		exposedHeaders: ['X-Session-Id'],
	})
);
app.use(express.json());
app.use(sessionMiddleware);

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
