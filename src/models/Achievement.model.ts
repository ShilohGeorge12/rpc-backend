import mongoose, { Document, Schema } from 'mongoose';

import { IAchievement, IUserAchievement } from '../types';

// All available achievements
export const ACHIEVEMENT_DEFINITIONS: IAchievement[] = [
	{ name: 'First Blood', description: 'Win your first game', icon: '🏆', condition: 'wins', threshold: 1 },
	{ name: 'On a Roll', description: 'Win 3 games in a row', icon: '🔥', condition: 'streak', threshold: 3 },
	{ name: 'Unstoppable', description: 'Win 5 games in a row', icon: '💥', condition: 'streak', threshold: 5 },
	{ name: 'Sharp Shooter', description: 'Win 10 games using only Rock', icon: '🪨', condition: 'rockWins', threshold: 10 },
	{ name: 'Paper Master', description: 'Win 10 games using only Paper', icon: '📄', condition: 'paperWins', threshold: 10 },
	{ name: 'Blade Runner', description: 'Win 10 games using only Scissors', icon: '✂️', condition: 'scissorsWins', threshold: 10 },
	{ name: 'Peacemaker', description: 'Get 5 ties', icon: '🤝', condition: 'ties', threshold: 5 },
	{ name: 'Centurion', description: 'Play 100 games', icon: '🎮', condition: 'games', threshold: 100 },
	{ name: 'King', description: 'Reach 100 points total', icon: '👑', condition: 'points', threshold: 100 },
	{ name: 'Legend', description: 'Win 50 games total', icon: '⭐', condition: 'wins', threshold: 50 },
	{ name: 'Veteran', description: 'Play 500 games', icon: '🎖️', condition: 'games', threshold: 500 },
	{ name: 'Godlike', description: 'Win 20 games in a row', icon: '🌟', condition: 'streak', threshold: 20 },
];

// Achievement document (just reference data, seeded on first use)
export interface AchievementDocument extends IAchievement, Document {}
const AchievementSchema = new Schema<AchievementDocument>(
	{
		name: { type: String, required: true, unique: true },
		description: { type: String, required: true },
		icon: { type: String, required: true },
		condition: { type: String, required: true },
		threshold: { type: Number, required: true },
	},
	{ timestamps: true }
);
export const Achievement = mongoose.model<AchievementDocument>('Achievement', AchievementSchema);

// User's unlocked achievements
export interface UserAchievementDocument extends IUserAchievement, Document {}
const UserAchievementSchema = new Schema<UserAchievementDocument>(
	{
		userId: { type: String, required: true, index: true },
		achievementId: { type: String, required: true },
		unlockedAt: { type: Date, default: Date.now },
	},
	{ timestamps: true }
);
UserAchievementSchema.index({ userId: 1, achievementId: 1 }, { unique: true });
export const UserAchievement = mongoose.model<UserAchievementDocument>('UserAchievement', UserAchievementSchema);
