import { Server as SocketIOServer, Socket } from 'socket.io';
import { v4 as uuidv4 } from 'uuid';

import { IMultiplayerRoom, MatchMode } from '../types';

// In-memory room storage (replace with Redis in production)
const rooms = new Map<string, IMultiplayerRoom>();
const socketToRoom = new Map<string, string>();

type Moves = 'Rock' | 'Paper' | 'Scissors';

const determineWinner = (p1: Moves, p2: Moves): 'player1' | 'player2' | 'tie' => {
	if (p1 === p2) return 'tie';
	if ((p1 === 'Rock' && p2 === 'Scissors') || (p1 === 'Scissors' && p2 === 'Paper') || (p1 === 'Paper' && p2 === 'Rock')) {
		return 'player1';
	}
	return 'player2';
};

export const setupGameSocket = (io: SocketIOServer) => {
	io.on('connection', (socket: Socket) => {
		console.log(`🎮 Player connected: ${socket.id}`);

		// Create a new room
		socket.on('create_room', ({ playerName, matchMode }: { playerName: string; matchMode: MatchMode }) => {
			const roomId = uuidv4().slice(0, 6).toUpperCase();
			const neededWins = matchMode === 'bestOf5' ? 3 : 2;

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
			};

			rooms.set(roomId, room);
			socketToRoom.set(socket.id, roomId);
			socket.join(roomId);

			socket.emit('room_created', { roomId, room });
			console.log(`🏠 Room ${roomId} created by ${playerName}`);
		});

		// Join an existing room
		socket.on('join_room', ({ roomId, playerName }: { roomId: string; playerName: string }) => {
			const room = rooms.get(roomId);
			if (!room) {
				socket.emit('error', { message: 'Room not found' });
				return;
			}
			if (room.guestId) {
				socket.emit('error', { message: 'Room is full' });
				return;
			}

			room.guestId = socket.id;
			room.guestName = playerName || 'Player 2';
			room.status = 'playing';

			socketToRoom.set(socket.id, roomId);
			socket.join(roomId);

			socket.emit('room_joined', { roomId, room });
			io.to(roomId).emit('game_start', { room });
			console.log(`🚪 ${playerName} joined room ${roomId}`);
		});

		// Make a move
		socket.on('make_move', ({ move }: { move: Moves }) => {
			const roomId = socketToRoom.get(socket.id);
			if (!roomId) return;
			const room = rooms.get(roomId);
			if (!room || room.status !== 'playing') return;

			const isHost = socket.id === room.hostId;

			if (isHost) {
				room.hostMove = move;
			} else {
				room.guestMove = move;
			}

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

				io.to(roomId).emit('round_result', roundResult);

				// Check for match winner
				if (room.hostWins >= room.neededWins || room.guestWins >= room.neededWins) {
					room.status = 'finished';
					const matchWinner = room.hostWins >= room.neededWins ? room.hostId : room.guestId;
					io.to(roomId).emit('game_over', {
						winnerId: matchWinner,
						winnerName: matchWinner === room.hostId ? room.hostName : room.guestName,
						hostWins: room.hostWins,
						guestWins: room.guestWins,
					});
				} else {
					room.currentRound++;
				}

				// Reset moves for next round
				room.hostMove = null;
				room.guestMove = null;
			}
		});

		// Rematch
		socket.on('rematch', () => {
			const roomId = socketToRoom.get(socket.id);
			if (!roomId) return;
			const room = rooms.get(roomId);
			if (!room) return;

			room.hostWins = 0;
			room.guestWins = 0;
			room.currentRound = 1;
			room.hostMove = null;
			room.guestMove = null;
			room.status = 'playing';

			io.to(roomId).emit('game_start', { room });
		});

		// Leave room
		socket.on('leave_room', () => {
			handleDisconnect(socket);
		});

		// Disconnect
		socket.on('disconnect', () => {
			handleDisconnect(socket);
			console.log(`👋 Player disconnected: ${socket.id}`);
		});
	});

	function handleDisconnect(socket: Socket) {
		const roomId = socketToRoom.get(socket.id);
		if (!roomId) return;

		const room = rooms.get(roomId);
		if (room) {
			const leaverName = socket.id === room.hostId ? room.hostName : room.guestName;
			io.to(roomId).emit('opponent_left', { leaverName });

			// Clean up room
			rooms.delete(roomId);
		}

		socketToRoom.delete(socket.id);
		socket.leave(roomId);
	}
};

// Cleanup stale rooms every 30 minutes
setInterval(() => {
	const thirtyMinAgo = Date.now() - 30 * 60 * 1000;
	for (const [roomId, room] of rooms) {
		if (room.createdAt.getTime() < thirtyMinAgo) {
			rooms.delete(roomId);
			console.log(`🗑️ Cleaned up stale room ${roomId}`);
		}
	}
}, 30 * 60 * 1000);
