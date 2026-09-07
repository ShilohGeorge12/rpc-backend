import { NextFunction, Response } from 'express';

import { AppError } from '../middleware/errorHandler';
import { TimeAttackResult } from '../models/TimeAttack.model';
import { AuthRequest } from '../types';

class TimeAttackController {
	// Submit a completed time attack run
	async submit(req: AuthRequest, res: Response, next: NextFunction) {
		try {
			const userId = req.userId || (req.headers['x-session-id'] as string);
			const { score, totalRounds, avgReactionTime, reactionTimes, bonusPoints } = req.body;

			if (score === undefined || totalRounds === undefined || avgReactionTime === undefined) {
				throw new AppError('Missing required fields: score, totalRounds, avgReactionTime', 400);
			}

			// Server-side validation: prevent impossibly fast times
			if (avgReactionTime < 100) {
				throw new AppError('Reaction time too fast — suspicious activity', 400);
			}

			const result = new TimeAttackResult({
				userId,
				sessionId: userId,
				score,
				totalRounds,
				avgReactionTime,
				reactionTimes: reactionTimes || [],
				bonusPoints: bonusPoints || 0,
			});

			await result.save();
			res.status(201).json({ success: true, data: result });
		} catch (error) {
			if (error instanceof AppError) next(error);
			else next(new AppError('Failed to submit time attack result', 500));
		}
	}

	// Get leaderboard
	async getLeaderboard(req: AuthRequest, res: Response, next: NextFunction) {
		try {
			const limit = Math.min(parseInt(req.query.limit as string) || 10, 50);

			const leaderboard = await TimeAttackResult.find()
				.sort({ score: -1 })
				.limit(limit)
				.select('userId score totalRounds avgReactionTime bonusPoints completedAt');

			res.json({ success: true, data: leaderboard });
		} catch (error) {
			next(new AppError('Failed to fetch leaderboard', 500));
		}
	}

	// Get user's personal best
	async getPersonalBest(req: AuthRequest, res: Response, next: NextFunction) {
		try {
			const userId = req.userId || (req.headers['x-session-id'] as string);
			const best = await TimeAttackResult.findOne({ userId })
				.sort({ score: -1 })
				.select('score totalRounds avgReactionTime bonusPoints completedAt');

			res.json({ success: true, data: best || null });
		} catch (error) {
			next(new AppError('Failed to fetch personal best', 500));
		}
	}
}

export const timeAttackController = new TimeAttackController();
