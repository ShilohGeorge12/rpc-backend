import mongoose, { Document, Schema } from 'mongoose';

import { ITournament } from '../types';

export interface TournamentDocument extends ITournament, Document {}

const MatchSchema = new Schema(
	{
		matchId: { type: String, required: true },
		round: { type: Number, required: true },
		player1: { type: String, default: null },
		player2: { type: String, default: null },
		winner: { type: String, default: null },
		player1Move: { type: String },
		player2Move: { type: String },
	},
	{ _id: false }
);

const TournamentSchema = new Schema<TournamentDocument>(
	{
		tournamentId: { type: String, required: true, unique: true, index: true },
		name: { type: String, required: true },
		hostId: { type: String, required: true },
		participants: { type: [String], default: [] },
		size: { type: Number, required: true, enum: [4, 8, 16] },
		currentRound: { type: Number, default: 1 },
		totalRounds: { type: Number, required: true },
		brackets: { type: [MatchSchema], default: [] },
		status: { type: String, enum: ['waiting', 'in_progress', 'completed'], default: 'waiting' },
		winner: { type: String },
	},
	{ timestamps: true }
);

export const Tournament = mongoose.model<TournamentDocument>('Tournament', TournamentSchema);
