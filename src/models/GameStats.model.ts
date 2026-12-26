import mongoose, { Document, Schema } from 'mongoose';

import { GameStatsDocument, MoveStats } from '../types';

const MoveStatsSchema = new Schema<MoveStats>({
	wins: { type: Number, default: 0 },
	losses: { type: Number, default: 0 },
	ties: { type: Number, default: 0 },
	usage: { type: Number, default: 0 },
});

const GameStatsSchema = new Schema<GameStatsDocument>(
	{
		sessionId: {
			type: String,
			required: true,
			unique: true,
			index: true,
		},
		// Optional player-chosen handle shown on the leaderboard. Lets anonymous
		// players (and logged-in players who want a custom name) set a label.
		displayName: { type: String, trim: true, maxlength: 20, default: '' },
		totalGames: { type: Number, default: 0 },
		totalWins: { type: Number, default: 0 },
		totalLosses: { type: Number, default: 0 },
		totalTies: { type: Number, default: 0 },
		totalPoints: { type: Number, default: 0 },
		winStreak: { type: Number, default: 0 },
		longestWinStreak: { type: Number, default: 0 },
		moveStats: {
			Rock: { type: MoveStatsSchema, default: () => ({}) },
			Paper: { type: MoveStatsSchema, default: () => ({}) },
			Scissors: { type: MoveStatsSchema, default: () => ({}) },
		},
		lastFiveResults: { type: [String], default: [] },
		lastPlayed: { type: Date, default: Date.now },
	},
	{
		timestamps: true,
	}
);

export const GameStats = mongoose.model<GameStatsDocument>('GameStats', GameStatsSchema);
