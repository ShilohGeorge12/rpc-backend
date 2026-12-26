import { isValidObjectId } from 'mongoose';

import { AppError } from '../middleware/errorHandler';
import { GameStats } from '../models/GameStats.model';
import { User } from '../models/User.model';
import { UpdateStatsInput } from '../types';

export class StatsService {
	async getOrCreateStats(sessionId: string) {
		let stats = await GameStats.findOne({ sessionId });

		if (!stats) {
			stats = new GameStats({ sessionId });
			await stats.save();
		}

		return stats;
	}

	async updateStats(sessionId: string, input: UpdateStatsInput) {
		const stats = await this.getOrCreateStats(sessionId);
		const { result, playerMove, pointsEarned } = input;

		// Update basic stats
		stats.totalGames += 1;
		stats.totalPoints += pointsEarned;

		// Update win/loss/tie and streak
		if (result === 'win') {
			stats.totalWins += 1;
			stats.winStreak += 1;
			if (stats.winStreak > stats.longestWinStreak) {
				stats.longestWinStreak = stats.winStreak;
			}
		} else if (result === 'loss') {
			stats.totalLosses += 1;
			stats.winStreak = 0;
		} else {
			stats.totalTies += 1;
		}

		// Update move-specific stats
		const moveStat = stats.moveStats[playerMove];
		moveStat.usage += 1;
		if (result === 'win') moveStat.wins += 1;
		if (result === 'loss') moveStat.losses += 1;
		if (result === 'tie') moveStat.ties += 1;

		// Update last five results
		stats.lastFiveResults.push(result);
		if (stats.lastFiveResults.length > 5) {
			stats.lastFiveResults.shift();
		}

		stats.lastPlayed = new Date();
		await stats.save();

		return stats;
	}

	async resetStats(sessionId: string) {
		await GameStats.findOneAndDelete({ sessionId });
		const newStats = new GameStats({ sessionId });
		await newStats.save();
		return newStats;
	}

	async setDisplayName(sessionId: string, displayName: string) {
		const stats = await this.getOrCreateStats(sessionId);
		stats.displayName = displayName;
		await stats.save();
		return stats;
	}

	async getLeaderboard(limit: number = 10) {
		const rows = await GameStats.find()
			.sort({ totalWins: -1, totalPoints: -1 })
			.limit(limit)
			.select('sessionId displayName totalWins totalPoints totalGames longestWinStreak')
			.lean();

		// Resolve names: a logged-in player's identity is their account id, so we
		// batch-look-up their usernames/avatars in a single query (no N+1). A
		// player-chosen displayName (set by anyone, guest or not) takes priority.
		const accountIds = rows.map((r) => r.sessionId).filter((id) => isValidObjectId(id));
		const userMap = new Map<string, { username: string; avatar?: string }>();
		if (accountIds.length) {
			const users = await User.find({ _id: { $in: accountIds } }).select('username avatar').lean();
			for (const u of users) userMap.set(String(u._id), { username: u.username, avatar: u.avatar });
		}

		return rows.map((r) => {
			const account = userMap.get(r.sessionId);
			return {
				sessionId: r.sessionId,
				totalWins: r.totalWins,
				totalPoints: r.totalPoints,
				totalGames: r.totalGames,
				longestWinStreak: r.longestWinStreak,
				// Priority: chosen handle -> account username -> null (client shows a fallback).
				displayName: r.displayName || account?.username || null,
				avatar: account?.avatar || undefined,
			};
		});
	}
}

export const statsService = new StatsService();
