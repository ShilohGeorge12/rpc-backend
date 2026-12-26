import 'dotenv/config';

import { createAdapter } from '@socket.io/redis-adapter';
import { createServer } from 'http';
import { Server as SocketIOServer } from 'socket.io';

import app from './app';
import { connectDB } from './config/database';
import { setupGameSocket } from './socket/gameSocket';
import { createRoomStore } from './socket/roomStore';

const PORT = process.env.PORT || 5000;

const startServer = async () => {
	await connectDB();

	const httpServer = createServer(app);

	const io = new SocketIOServer(httpServer, {
		cors: {
			origin: process.env.FRONTEND_URL || 'http://localhost:8078',
			methods: ['GET', 'POST'],
			credentials: true,
		},
		pingTimeout: 60000,
		pingInterval: 25000,
	});

	// Room storage, and (when REDIS_URL is set) a Redis adapter so multiple
	// server instances share broadcasts and room state.
	const { store, pubClient, subClient } = await createRoomStore();
	if (pubClient && subClient) {
		io.adapter(createAdapter(pubClient, subClient));
	}

	setupGameSocket(io, store);

	httpServer.listen(PORT, () => {
		console.log(`🚀 Server running on port ${PORT}`);
		console.log(`📍 http://localhost:${PORT}`);
		console.log(`🎮 Socket.IO ready`);
	});
};

startServer().catch((err) => {
	console.error('❌ Failed to start server:', err);
	process.exit(1);
});
