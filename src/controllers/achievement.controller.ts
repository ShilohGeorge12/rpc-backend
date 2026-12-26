import { NextFunction, Response } from 'express';

import { AppError } from '../middleware/errorHandler';
import { getIdentity } from '../middleware/identity';
import { Achievement, ACHIEVEMENT_DEFINITIONS, UserAchievement } from '../models/Achievement.model';
import { GameStats } from '../models/GameStats.model';
import { AuthRequest } from '../types';

class AchievementController {
	// Seed achievements if they don't exist
	private async seedAchievements() {
		const count = await Achievement.countDocuments();
		if (count === 0) {
			await Achievement.insertMany(ACHIEVEMENT_DEFINITIONS);
		}
	}

	// Get all achievements with unlock status for current user
	async getAll(req: AuthRequest, res: Response, next: NextFunction) {
		try {
			await this.seedAchievements();
			const userId = getIdentity(req);

			const [allAchievements, userAchievements] = await Promise.all([
				Achievement.find(),
				UserAchievement.find({ userId }),
			]);

			const unlockedMap = new Map(userAchievements.map((ua) => [ua.achievementId, ua.unlockedAt]));

			const achievements = allAchievements.map((a) => ({
				...a.toObject(),
				unlocked: unlockedMap.has(a._id.toString()),
				unlockedAt: unlockedMap.get(a._id.toString()) || null,
			}));

			res.json({ success: true, data: achievements });
		} catch (error) {
			next(AppError.from(error, 'Failed to fetch achievements', 500));
		}
	}

	// Check and unlock any newly earned achievements based on current stats
	async checkAndUnlock(req: AuthRequest, res: Response, next: NextFunction) {
		try {
			await this.seedAchievements();
			const userId = getIdentity(req);

			// GameStats is keyed by the same identity, stored in its sessionId field.
			const stats = await GameStats.findOne({ sessionId: userId });
			if (!stats) throw new AppError('No stats found', 404);

			const allAchievements = await Achievement.find();
			const existingUnlocks = await UserAchievement.find({ userId });
			const unlockedIds = new Set(existingUnlocks.map((ua) => ua.achievementId));

			const newlyUnlocked: any[] = [];

			for (const achievement of allAchievements) {
				if (unlockedIds.has(achievement._id.toString())) continue;

				let currentValue = 0;
				switch (achievement.condition) {
					case 'wins': currentValue = stats.totalWins; break;
					case 'games': currentValue = stats.totalGames; break;
					case 'ties': currentValue = stats.totalTies; break;
					case 'points': currentValue = stats.totalPoints; break;
					case 'streak': currentValue = stats.longestWinStreak; break;
					case 'rockWins': currentValue = stats.moveStats.Rock?.wins || 0; break;
					case 'paperWins': currentValue = stats.moveStats.Paper?.wins || 0; break;
					case 'scissorsWins': currentValue = stats.moveStats.Scissors?.wins || 0; break;
				}

				if (currentValue >= achievement.threshold) {
					const unlock = new UserAchievement({
						userId,
						achievementId: achievement._id.toString(),
					});
					await unlock.save();
					newlyUnlocked.push({
						name: achievement.name,
						icon: achievement.icon,
						description: achievement.description,
					});
				}
			}

			res.json({ success: true, data: { newlyUnlocked, totalUnlocked: unlockedIds.size + newlyUnlocked.length } });
		} catch (error) {
			next(AppError.from(error, 'Failed to check achievements', 500));
		}
	}

	// Get achievement stats summary
	async getStats(req: AuthRequest, res: Response, next: NextFunction) {
		try {
			const userId = getIdentity(req);
			const allCount = await Achievement.countDocuments();
			const unlockedCount = await UserAchievement.countDocuments({ userId });
			res.json({ success: true, data: { total: allCount, unlocked: unlockedCount } });
		} catch (error) {
			next(AppError.from(error, 'Failed to fetch achievement stats', 500));
		}
	}
}

export const achievementController = new AchievementController();
