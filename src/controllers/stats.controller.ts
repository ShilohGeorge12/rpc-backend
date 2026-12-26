import { NextFunction, Response } from 'express';

import { AppError } from '../middleware/errorHandler';
import { getIdentity } from '../middleware/identity';
import { statsService } from '../services/stats.service';
import { ApiResponse, AuthRequest } from '../types';

export class StatsController {
	async getStats(req: AuthRequest, res: Response, next: NextFunction) {
		try {
			const stats = await statsService.getOrCreateStats(getIdentity(req));

			const response: ApiResponse = {
				success: true,
				data: stats,
			};

			res.json(response);
		} catch (error) {
			next(AppError.from(error, 'Failed to fetch stats', 500));
		}
	}

	async updateStats(req: AuthRequest, res: Response, next: NextFunction) {
		try {
			const { result, playerMove, pointsEarned } = req.body;

			const updatedStats = await statsService.updateStats(getIdentity(req), {
				result,
				playerMove,
				pointsEarned,
			});

			const response: ApiResponse = {
				success: true,
				data: updatedStats,
			};

			res.json(response);
		} catch (error) {
			next(AppError.from(error, 'Failed to update stats', 500));
		}
	}

	async resetStats(req: AuthRequest, res: Response, next: NextFunction) {
		try {
			const stats = await statsService.resetStats(getIdentity(req));

			const response: ApiResponse = {
				success: true,
				data: stats,
				message: 'Stats reset successfully',
			};

			res.json(response);
		} catch (error) {
			next(AppError.from(error, 'Failed to reset stats', 500));
		}
	}

	async setDisplayName(req: AuthRequest, res: Response, next: NextFunction) {
		try {
			const stats = await statsService.setDisplayName(getIdentity(req), req.body.displayName);

			const response: ApiResponse = {
				success: true,
				data: stats,
				message: 'Display name updated',
			};

			res.json(response);
		} catch (error) {
			next(AppError.from(error, 'Failed to update display name', 500));
		}
	}

	async getLeaderboard(req: AuthRequest, res: Response, next: NextFunction) {
		try {
			const limit = parseInt(req.query.limit as string) || 10;
			const leaderboard = await statsService.getLeaderboard(limit);

			const response: ApiResponse = {
				success: true,
				data: leaderboard,
			};

			res.json(response);
		} catch (error) {
			next(AppError.from(error, 'Failed to fetch leaderboard', 500));
		}
	}
}

export const statsController = new StatsController();
