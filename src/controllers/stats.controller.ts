import { NextFunction, Request, Response } from 'express';

import { AppError } from '../middleware/errorHandler';
import { statsService } from '../services/stats.service';
import { ApiResponse } from '../types';

export class StatsController {
	async getStats(req: Request, res: Response, next: NextFunction) {
		try {
			const stats = await statsService.getOrCreateStats(req.sessionId);

			const response: ApiResponse = {
				success: true,
				data: stats,
			};

			res.json(response);
		} catch (error) {
			next(new AppError('Failed to fetch stats', 500));
		}
	}

	async updateStats(req: Request, res: Response, next: NextFunction) {
		try {
			const { result, playerMove, pointsEarned } = req.body;

			// Validation
			if (!result || !playerMove || pointsEarned === undefined) {
				throw new AppError('Missing required fields: result, playerMove, pointsEarned', 400);
			}

			if (!['win', 'loss', 'tie'].includes(result)) {
				throw new AppError('Invalid result. Must be win, loss, or tie', 400);
			}

			if (!['Rock', 'Paper', 'Scissors'].includes(playerMove)) {
				throw new AppError('Invalid playerMove. Must be Rock, Paper, or Scissors', 400);
			}

			const updatedStats = await statsService.updateStats(req.sessionId, {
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
			if (error instanceof AppError) {
				next(error);
			} else {
				next(new AppError('Failed to update stats', 500));
			}
		}
	}

	async resetStats(req: Request, res: Response, next: NextFunction) {
		try {
			const stats = await statsService.resetStats(req.sessionId);

			const response: ApiResponse = {
				success: true,
				data: stats,
				message: 'Stats reset successfully',
			};

			res.json(response);
		} catch (error) {
			next(new AppError('Failed to reset stats', 500));
		}
	}

	async getLeaderboard(req: Request, res: Response, next: NextFunction) {
		try {
			const limit = parseInt(req.query.limit as string) || 10;
			const leaderboard = await statsService.getLeaderboard(limit);

			const response: ApiResponse = {
				success: true,
				data: leaderboard,
			};

			res.json(response);
		} catch (error) {
			next(new AppError('Failed to fetch leaderboard', 500));
		}
	}
}

export const statsController = new StatsController();
