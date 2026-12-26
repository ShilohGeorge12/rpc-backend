import { z } from 'zod';

// ── Shared ──────────────────────────────────────────────
const move = z.enum(['Rock', 'Paper', 'Scissors']);
const result = z.enum(['win', 'loss', 'tie']);

const moveStats = z
	.object({
		wins: z.number().int().nonnegative().default(0),
		losses: z.number().int().nonnegative().default(0),
		ties: z.number().int().nonnegative().default(0),
		usage: z.number().int().nonnegative().default(0),
	})
	.partial()
	.passthrough();

// ── Auth ────────────────────────────────────────────────
export const registerSchema = z.object({
	username: z.string().trim().min(3, 'Username must be 3-20 characters').max(20, 'Username must be 3-20 characters'),
	email: z.string().trim().email('A valid email is required'),
	password: z.string().min(6, 'Password must be at least 6 characters'),
});

export const loginSchema = z.object({
	email: z.string().trim().email('A valid email is required'),
	password: z.string().min(1, 'Password is required'),
});

export const updateProfileSchema = z.object({
	username: z.string().trim().min(3, 'Username must be 3-20 characters').max(20, 'Username must be 3-20 characters').optional(),
	avatar: z.string().max(2048).optional(),
});

// ── Stats ───────────────────────────────────────────────
// pointsEarned is clamped and its sign is checked against the result so a
// client cannot report, e.g., a loss that adds points.
export const updateStatsSchema = z
	.object({
		result,
		playerMove: move,
		pointsEarned: z.number().int().min(-6).max(6),
	})
	.refine(
		(d) =>
			(d.result === 'win' && d.pointsEarned > 0) ||
			(d.result === 'loss' && d.pointsEarned < 0) ||
			(d.result === 'tie' && d.pointsEarned === 0),
		{ message: 'pointsEarned does not match result', path: ['pointsEarned'] }
	);

export const setDisplayNameSchema = z.object({
	displayName: z.string().trim().min(1, 'Display name is required').max(20, 'Display name must be 20 characters or fewer'),
});

// ── Save slots ──────────────────────────────────────────
const saveShape = {
	saveName: z.string().trim().max(60).optional(),
	matchType: z.enum(['single', 'bestOf3', 'bestOf5']).optional(),
	difficulty: z.enum(['easy', 'medium', 'hard']).optional(),
	theme: z.enum(['dark', 'light']).optional(),
	score: z.number().int().optional(),
	playerWins: z.number().int().nonnegative().optional(),
	cpuWins: z.number().int().nonnegative().optional(),
	roundsPlayed: z.number().int().nonnegative().optional(),
	gameHistory: z.array(z.record(z.string(), z.unknown())).max(5000).optional(),
	sessionStats: z
		.object({
			wins: z.number().int().nonnegative().optional(),
			losses: z.number().int().nonnegative().optional(),
			ties: z.number().int().nonnegative().optional(),
			currentStreak: z.number().int().optional(),
			bestStreak: z.number().int().optional(),
			lastFiveResults: z.array(result).max(5).optional(),
			moveStats: z.record(z.string(), moveStats).optional(),
		})
		.passthrough()
		.optional(),
	isActive: z.boolean().optional(),
	completed: z.boolean().optional(),
};

// Create requires at least the core fields present; unknown keys are stripped.
export const createSaveSchema = z.object(saveShape).strip();
export const updateSaveSchema = z.object(saveShape).strip();

// ── Time attack ─────────────────────────────────────────
// Scores are bounded by the number of rounds (max 3 points/round) so the
// leaderboard cannot be trivially inflated.
export const timeAttackSubmitSchema = z
	.object({
		score: z.number().int(),
		totalRounds: z.number().int().min(0).max(300),
		avgReactionTime: z.number().min(100, 'Reaction time too fast - suspicious activity'),
		reactionTimes: z.array(z.number().nonnegative()).max(300).default([]),
		bonusPoints: z.number().int().nonnegative().default(0),
	})
	.refine((d) => d.score <= d.totalRounds * 3 && d.score >= -d.totalRounds, {
		message: 'score is out of the plausible range for the rounds played',
		path: ['score'],
	})
	.refine((d) => d.bonusPoints <= d.totalRounds, {
		message: 'bonusPoints cannot exceed rounds played',
		path: ['bonusPoints'],
	});

// ── Tournament ──────────────────────────────────────────
export const createTournamentSchema = z.object({
	name: z.string().trim().min(1, 'Tournament name is required').max(60),
	size: z
		.union([z.literal(4), z.literal(8), z.literal(16)])
		.optional()
		.default(4),
});

export const submitMatchSchema = z.object({
	winner: z.string().min(1, 'winner is required'),
	player1Move: move.optional(),
	player2Move: move.optional(),
});
