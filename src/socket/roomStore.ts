import { createClient, RedisClientType } from 'redis';

import { IMultiplayerRoom } from '../types';

/**
 * Storage for live multiplayer rooms. Abstracted so the socket layer works the
 * same whether rooms live in process memory (single instance / local dev) or in
 * Redis (so multiple server instances share room state behind a load balancer).
 */
export interface RoomStore {
	get(roomId: string): Promise<IMultiplayerRoom | null>;
	set(room: IMultiplayerRoom): Promise<void>;
	delete(roomId: string): Promise<void>;
	all(): Promise<IMultiplayerRoom[]>;
}

export class InMemoryRoomStore implements RoomStore {
	private rooms = new Map<string, IMultiplayerRoom>();

	get(roomId: string): Promise<IMultiplayerRoom | null> {
		return Promise.resolve(this.rooms.get(roomId) ?? null);
	}
	set(room: IMultiplayerRoom): Promise<void> {
		this.rooms.set(room.roomId, room);
		return Promise.resolve();
	}
	delete(roomId: string): Promise<void> {
		this.rooms.delete(roomId);
		return Promise.resolve();
	}
	all(): Promise<IMultiplayerRoom[]> {
		return Promise.resolve([...this.rooms.values()]);
	}
}

export class RedisRoomStore implements RoomStore {
	private prefix = 'rps:room:';
	constructor(private client: RedisClientType, private ttlSeconds = 2 * 60 * 60) {}

	private key(roomId: string) {
		return `${this.prefix}${roomId}`;
	}

	async get(roomId: string): Promise<IMultiplayerRoom | null> {
		const raw = await this.client.get(this.key(roomId));
		return raw ? (JSON.parse(raw) as IMultiplayerRoom) : null;
	}
	async set(room: IMultiplayerRoom): Promise<void> {
		// A TTL doubles as automatic cleanup of abandoned rooms.
		await this.client.set(this.key(room.roomId), JSON.stringify(room), { EX: this.ttlSeconds });
	}
	async delete(roomId: string): Promise<void> {
		await this.client.del(this.key(roomId));
	}
	async all(): Promise<IMultiplayerRoom[]> {
		const keys = await this.client.keys(`${this.prefix}*`);
		if (keys.length === 0) return [];
		const values = await this.client.mGet(keys);
		return values.filter((v): v is string => !!v).map((v) => JSON.parse(v) as IMultiplayerRoom);
	}
}

/**
 * Build the room store (and, when Redis is configured, the pub/sub clients the
 * Socket.IO adapter needs). Returns pubClient/subClient only for Redis so the
 * caller can wire the adapter; they are undefined in the in-memory case.
 */
export const createRoomStore = async (): Promise<{
	store: RoomStore;
	pubClient?: RedisClientType;
	subClient?: RedisClientType;
}> => {
	const url = process.env.REDIS_URL;
	if (!url) {
		console.log('🗃️  Multiplayer rooms: in-memory (set REDIS_URL to scale across instances)');
		return { store: new InMemoryRoomStore() };
	}

	const pubClient: RedisClientType = createClient({ url });
	const subClient: RedisClientType = pubClient.duplicate();
	const dataClient: RedisClientType = pubClient.duplicate();
	await Promise.all([pubClient.connect(), subClient.connect(), dataClient.connect()]);
	console.log('🗃️  Multiplayer rooms: Redis');
	return { store: new RedisRoomStore(dataClient), pubClient, subClient };
};
