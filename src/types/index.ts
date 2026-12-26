import { Request } from 'express';

// ── Shared ──────────────────────────────────────────────
export interface MoveStats {
	wins: number;
	losses: number;
	ties: number;
	usage: number;
}

export interface ApiResponse<T = any> {
	success: boolean;
	data?: T;
	error?: string;
	message?: string;
}

// ── Auth ────────────────────────────────────────────────
export interface AuthRequest extends Request {
	userId?: string;
}

export interface JwtPayload {
	userId: string;
}

// ── Game Stats ──────────────────────────────────────────
export interface GameStatsDocument {
	sessionId: string;
	displayName?: string;
	totalGames: number;
	totalWins: number;
	totalLosses: number;
	totalTies: number;
	totalPoints: number;
	winStreak: number;
	longestWinStreak: number;
	moveStats: {
		Rock: MoveStats;
		Paper: MoveStats;
		Scissors: MoveStats;
	};
	lastFiveResults: string[];
	lastPlayed: Date;
}

export interface UpdateStatsInput {
	result: 'win' | 'loss' | 'tie';
	playerMove: 'Rock' | 'Paper' | 'Scissors';
	pointsEarned: number;
}

// ── User ────────────────────────────────────────────────
export interface IUser {
	username: string;
	email: string;
	password: string;
	avatar?: string;
	createdAt: Date;
}

// ── Game Session (Save/Load) ────────────────────────────
export interface ISaveSlot {
	userId: string;
	saveName: string;
	matchType: string;
	difficulty: string;
	theme: string;
	score: number;
	playerWins: number;
	cpuWins: number;
	roundsPlayed: number;
	gameHistory: any[];
	sessionStats: any;
	isActive: boolean;
	completed: boolean;
	lastPlayed: Date;
}

// ── Achievement ─────────────────────────────────────────
export interface IAchievement {
	name: string;
	description: string;
	icon: string;
	condition: string;
	threshold: number;
}

export interface IUserAchievement {
	userId: string;
	achievementId: string;
	unlockedAt: Date;
}

// ── Time Attack ─────────────────────────────────────────
export interface ITimeAttackResult {
	userId: string;
	sessionId: string;
	score: number;
	totalRounds: number;
	avgReactionTime: number;
	reactionTimes: number[];
	bonusPoints: number;
	completedAt: Date;
}

// ── Tournament ──────────────────────────────────────────
export type TournamentStatus = 'waiting' | 'in_progress' | 'completed';
export type TournamentSize = 4 | 8 | 16;

export interface ITournamentMatch {
	matchId: string;
	round: number;
	player1: string | null;
	player2: string | null;
	winner: string | null;
	player1Move?: string;
	player2Move?: string;
}

export interface ITournament {
	tournamentId: string;
	name: string;
	hostId: string;
	participants: string[];
	size: TournamentSize;
	currentRound: number;
	totalRounds: number;
	brackets: ITournamentMatch[];
	status: TournamentStatus;
	winner?: string;
	createdAt: Date;
	lastUpdated: Date;
}

// ── Multiplayer Room ────────────────────────────────────
export type RoomStatus = 'waiting' | 'playing' | 'finished';
export type MatchMode = 'bestOf3' | 'bestOf5';

export interface IMultiplayerRoom {
	roomId: string;
	hostId: string;
	guestId: string | null;
	hostName: string;
	guestName: string | null;
	matchMode: MatchMode;
	hostWins: number;
	guestWins: number;
	neededWins: number;
	currentRound: number;
	hostMove: string | null;
	guestMove: string | null;
	status: RoomStatus;
	createdAt: Date;
	// Stable per-player tokens so a dropped player can rejoin after reconnecting.
	hostToken: string;
	guestToken: string | null;
	hostConnected: boolean;
	guestConnected: boolean;
}

export type PlayerRole = 'host' | 'guest';
