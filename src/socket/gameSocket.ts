import { Server as SocketIOServer, Socket } from 'socket.io';
import { v4 as uuidv4 } from 'uuid';

import { IMultiplayerRoom, MatchMode, PlayerRole } from '../types';
import { RoomStore } from './roomStore';

type Moves = 'Rock' | 'Paper' | 'Scissors';

// How long a disconnected player has to reconnect before the room is torn down.
const RECONNECT_GRACE_MS = 30 * 1000;

const determineWinner = (p1: Moves, p2: Moves): 'player1' | 'player2' | 'tie' => {
	if (p1 === p2) return 'tie';
	if ((p1 === 'Rock' && p2 === 'Scissors') || (p1 === 'Scissors' && p2 === 'Paper') || (p1 === 'Paper' && p2 === 'Rock')) {
		return 'player1';
	}
	return 'player2';
};

export const setupGameSocket = (io: SocketIOServer, store: RoomStore) => {
	// Per-instance maps: which room/role a live socket belongs to, and any
	// pending teardown timers for players who dropped.
	const socketToRoom = new Map<string, { roomId: string; role: PlayerRole }>();
	const graceTimers = new Map<string, NodeJS.Timeout>();

	const graceKey = (roomId: string, role: PlayerRole) => `${roomId}:${role}`;

	io.on('connection', (socket: Socket) => {
		console.log(`🎮 Player connected: ${socket.id}`);

		// Create a new room
		socket.on('create_room', async ({ playerName, matchMode }: { playerName: string; matchMode: MatchMode }) => {
			const roomId = uuidv4().slice(0, 6).toUpperCase();
			const neededWins = matchMode === 'bestOf5' ? 3 : 2;
			const hostToken = uuidv4();

			const room: IMultiplayerRoom = {
				roomId,
				hostId: socket.id,
				guestId: null,
				hostName: playerName || 'Player 1',
				guestName: null,
				matchMode,
				hostWins: 0,
				guestWins: 0,
				neededWins,
				currentRound: 1,
				hostMove: null,
				guestMove: null,
				status: 'waiting',
				createdAt: new Date(),
				hostToken,
				guestToken: null,
				hostConnected: true,
				guestConnected: false,
			};

			await store.set(room);
			socketToRoom.set(socket.id, { roomId, role: 'host' });
			await socket.join(roomId);

			socket.emit('room_created', { roomId, room, playerToken: hostToken, role: 'host' as PlayerRole });
			console.log(`🏠 Room ${roomId} created by ${room.hostName}`);
		});

		// Join an existing room
		socket.on('join_room', async ({ roomId, playerName }: { roomId: string; playerName: string }) => {
			const room = await store.get(roomId);
			if (!room) {
				socket.emit('error', { message: 'Room not found' });
				return;
			}
			if (room.guestId) {
				socket.emit('error', { message: 'Room is full' });
				return;
			}

			const guestToken = uuidv4();
			room.guestId = socket.id;
			room.guestName = playerName || 'Player 2';
			room.guestToken = guestToken;
			room.guestConnected = true;
			room.status = 'playing';
			await store.set(room);

			socketToRoom.set(socket.id, { roomId, role: 'guest' });
			await socket.join(roomId);

			socket.emit('room_joined', { roomId, room, playerToken: guestToken, role: 'guest' as PlayerRole });
			io.to(roomId).emit('game_start', { room });
			console.log(`🚪 ${room.guestName} joined room ${roomId}`);
		});

		// Reconnect to a room after a dropped connection
		socket.on('rejoin_room', async ({ roomId, playerToken }: { roomId: string; playerToken: string }) => {
			const room = await store.get(roomId);
			if (!room) {
				socket.emit('error', { message: 'Room no longer exists' });
				return;
			}

			let role: PlayerRole | null = null;
			if (playerToken && playerToken === room.hostToken) role = 'host';
			else if (playerToken && playerToken === room.guestToken) role = 'guest';

			if (!role) {
				socket.emit('error', { message: 'Could not rejoin room' });
				return;
			}

			// Point the room's live socket id and connection flag at this socket.
			if (role === 'host') {
				room.hostId = socket.id;
				room.hostConnected = true;
			} else {
				room.guestId = socket.id;
				room.guestConnected = true;
			}
			await store.set(room);

			// Cancel any pending teardown for this player.
			const key = graceKey(roomId, role);
			const timer = graceTimers.get(key);
			if (timer) {
				clearTimeout(timer);
				graceTimers.delete(key);
			}

			socketToRoom.set(socket.id, { roomId, role });
			await socket.join(roomId);

			socket.emit('rejoined', { room, role });
			socket.to(roomId).emit('opponent_reconnected', { role });
			console.log(`🔄 ${role} rejoined room ${roomId}`);
		});

		// Make a move
		socket.on('make_move', async ({ move }: { move: Moves }) => {
			const entry = socketToRoom.get(socket.id);
			if (!entry) return;
			const room = await store.get(entry.roomId);
			if (!room || room.status !== 'playing') return;

			const isHost = entry.role === 'host';

			// Ignore a second move for the same round.
			if (isHost && room.hostMove) return;
			if (!isHost && room.guestMove) return;

			if (isHost) room.hostMove = move;
			else room.guestMove = move;

			// Both players have moved — resolve the round
			if (room.hostMove && room.guestMove) {
				const result = determineWinner(room.hostMove as Moves, room.guestMove as Moves);

				if (result === 'player1') room.hostWins++;
				else if (result === 'player2') room.guestWins++;

				const roundResult = {
					round: room.currentRound,
					hostMove: room.hostMove,
					guestMove: room.guestMove,
					winner: result,
					hostWins: room.hostWins,
					guestWins: room.guestWins,
				};

				io.to(room.roomId).emit('round_result', roundResult);

				if (room.hostWins >= room.neededWins || room.guestWins >= room.neededWins) {
					room.status = 'finished';
					const hostIsWinner = room.hostWins >= room.neededWins;
					io.to(room.roomId).emit('game_over', {
						winnerId: hostIsWinner ? room.hostId : room.guestId,
						winnerName: hostIsWinner ? room.hostName : room.guestName,
						hostWins: room.hostWins,
						guestWins: room.guestWins,
					});
				} else {
					room.currentRound++;
				}

				room.hostMove = null;
				room.guestMove = null;
			}

			await store.set(room);
		});

		// Rematch
		socket.on('rematch', async () => {
			const entry = socketToRoom.get(socket.id);
			if (!entry) return;
			const room = await store.get(entry.roomId);
			if (!room) return;

			room.hostWins = 0;
			room.guestWins = 0;
			room.currentRound = 1;
			room.hostMove = null;
			room.guestMove = null;
			room.status = 'playing';
			await store.set(room);

			io.to(room.roomId).emit('game_start', { room });
		});

		// Intentional leave — tear down immediately.
		socket.on('leave_room', async () => {
			const entry = socketToRoom.get(socket.id);
			if (entry) {
				const room = await store.get(entry.roomId);
				if (room) {
					const leaverName = entry.role === 'host' ? room.hostName : room.guestName;
					io.to(entry.roomId).emit('opponent_left', { leaverName });
					await store.delete(entry.roomId);
				}
				socketToRoom.delete(socket.id);
				await socket.leave(entry.roomId);
			}
		});

		// Unexpected disconnect — allow a grace window to reconnect.
		socket.on('disconnect', () => {
			void handleDisconnect(socket);
			console.log(`👋 Player disconnected: ${socket.id}`);
		});
	});

	async function handleDisconnect(socket: Socket) {
		const entry = socketToRoom.get(socket.id);
		if (!entry) return;
		socketToRoom.delete(socket.id);

		const { roomId, role } = entry;
		const room = await store.get(roomId);
		if (!room) return;

		// Mark this side disconnected and tell the opponent.
		if (role === 'host') room.hostConnected = false;
		else room.guestConnected = false;
		await store.set(room);

		const leaverName = role === 'host' ? room.hostName : room.guestName;
		io.to(roomId).emit('opponent_disconnected', { leaverName, graceMs: RECONNECT_GRACE_MS });

		// Schedule teardown unless the player reconnects in time.
		const key = graceKey(roomId, role);
		const existing = graceTimers.get(key);
		if (existing) clearTimeout(existing);
		graceTimers.set(
			key,
			setTimeout(() => {
				void (async () => {
					graceTimers.delete(key);
					const current = await store.get(roomId);
					if (!current) return;
					const stillGone = role === 'host' ? !current.hostConnected : !current.guestConnected;
					if (stillGone) {
						io.to(roomId).emit('opponent_left', { leaverName });
						await store.delete(roomId);
					}
				})();
			}, RECONNECT_GRACE_MS)
		);
	}

	// Sweep abandoned rooms hourly (a safety net; Redis TTL also handles this).
	setInterval(() => {
		void (async () => {
			const twoHoursAgo = Date.now() - 2 * 60 * 60 * 1000;
			const rooms = await store.all();
			for (const room of rooms) {
				if (new Date(room.createdAt).getTime() < twoHoursAgo) {
					await store.delete(room.roomId);
					console.log(`🗑️ Cleaned up stale room ${room.roomId}`);
				}
			}
		})();
	}, 30 * 60 * 1000);
};
