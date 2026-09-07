import mongoose, { Document, Schema } from 'mongoose';

import { ISaveSlot } from '../types';

export interface SaveSlotDocument extends ISaveSlot, Document {}

const RoundSchema = new Schema(
	{
		round: Number,
		playerMove: String,
		cpuMove: String,
		result: String,
		pointsChange: Number,
		timestamp: Date,
	},
	{ _id: false }
);

const MoveStatsSchema = new Schema(
	{
		wins: { type: Number, default: 0 },
		losses: { type: Number, default: 0 },
		ties: { type: Number, default: 0 },
		usage: { type: Number, default: 0 },
	},
	{ _id: false }
);

const SessionStatsSchema = new Schema(
	{
		wins: { type: Number, default: 0 },
		losses: { type: Number, default: 0 },
		ties: { type: Number, default: 0 },
		currentStreak: { type: Number, default: 0 },
		bestStreak: { type: Number, default: 0 },
		lastFiveResults: { type: [String], default: [] },
		moveStats: {
			type: Map,
			of: MoveStatsSchema,
			default: {},
		},
	},
	{ _id: false }
);

const SaveSlotSchema = new Schema<SaveSlotDocument>(
	{
		userId: { type: String, required: true, index: true },
		saveName: { type: String, default: 'Untitled Save' },
		matchType: { type: String, default: 'single' },
		difficulty: { type: String, default: 'medium' },
		theme: { type: String, default: 'dark' },
		score: { type: Number, default: 0 },
		playerWins: { type: Number, default: 0 },
		cpuWins: { type: Number, default: 0 },
		roundsPlayed: { type: Number, default: 0 },
		gameHistory: { type: Schema.Types.Mixed, default: [] },
		sessionStats: { type: SessionStatsSchema, default: () => ({}) },
		isActive: { type: Boolean, default: true },
		completed: { type: Boolean, default: false },
		lastPlayed: { type: Date, default: Date.now },
	},
	{ timestamps: true }
);

SaveSlotSchema.index({ userId: 1, createdAt: -1 });

export const SaveSlot = mongoose.model<SaveSlotDocument>('SaveSlot', SaveSlotSchema);
