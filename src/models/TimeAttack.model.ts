import mongoose, { Document, Schema } from 'mongoose';

import { ITimeAttackResult } from '../types';

export interface TimeAttackResultDocument extends ITimeAttackResult, Document {}

const TimeAttackResultSchema = new Schema<TimeAttackResultDocument>(
	{
		userId: { type: String, required: true, index: true },
		sessionId: { type: String, required: true },
		score: { type: Number, required: true },
		totalRounds: { type: Number, required: true },
		avgReactionTime: { type: Number, required: true },
		reactionTimes: { type: [Number], default: [] },
		bonusPoints: { type: Number, default: 0 },
		completedAt: { type: Date, default: Date.now },
	},
	{ timestamps: true }
);

TimeAttackResultSchema.index({ score: -1 });

export const TimeAttackResult = mongoose.model<TimeAttackResultDocument>('TimeAttackResult', TimeAttackResultSchema);
