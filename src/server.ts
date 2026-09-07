import 'dotenv/config';

import { createServer } from 'http';
import { Server as SocketIOServer } from 'socket.io';

import app from './app';
import { connectDB } from './config/database';
import { setupGameSocket } from './socket/gameSocket';

const PORT = process.env.PORT || 3001;

const startServer = async () => {
	await connectDB();

	const httpServer = createServer(app);

	const io = new SocketIOServer(httpServer, {
		cors: {
			origin: process.env.FRONTEND_URL || 'http://localhost:8078',
			methods: ['GET', 'POST'],
		},
		pingTimeout: 60000,
		pingInterval: 25000,
	});

	setupGameSocket(io);

	httpServer.listen(PORT, () => {
		console.log(`🚀 Server running on port ${PORT}`);
		console.log(`📍 http://localhost:${PORT}`);
		console.log(`🎮 Socket.IO ready`);
	});
};

startServer();
