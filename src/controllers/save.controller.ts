import { NextFunction, Response } from 'express';

import { AppError } from '../middleware/errorHandler';
import { getIdentity } from '../middleware/identity';
import { SaveSlot } from '../models/SaveSlot.model';
import { AuthRequest } from '../types';

class SaveController {
	// Save a new game
	async save(req: AuthRequest, res: Response, next: NextFunction) {
		try {
			const userId = getIdentity(req);
			const {
				saveName, matchType, difficulty, theme, score,
				playerWins, cpuWins, roundsPlayed, gameHistory,
				sessionStats, isActive, completed,
			} = req.body;

			const saveSlot = new SaveSlot({
				userId,
				saveName: saveName || 'Untitled Save',
				matchType, difficulty, theme, score,
				playerWins, cpuWins, roundsPlayed,
				gameHistory, sessionStats,
				isActive: isActive ?? true,
				completed: completed ?? false,
				lastPlayed: new Date(),
			});

			await saveSlot.save();

			res.status(201).json({ success: true, data: saveSlot });
		} catch (error) {
			next(AppError.from(error, 'Failed to save game', 500));
		}
	}

	// Get all saves for a user
	async getSaves(req: AuthRequest, res: Response, next: NextFunction) {
		try {
			const userId = getIdentity(req);
			const saves = await SaveSlot.find({ userId }).sort({ updatedAt: -1 });
			res.json({ success: true, data: saves });
		} catch (error) {
			next(AppError.from(error, 'Failed to fetch saves', 500));
		}
	}

	// Get a specific save (must belong to the requester)
	async getSave(req: AuthRequest, res: Response, next: NextFunction) {
		try {
			const { saveId } = req.params;
			const save = await SaveSlot.findOne({ _id: saveId, userId: getIdentity(req) });
			if (!save) throw new AppError('Save not found', 404);
			res.json({ success: true, data: save });
		} catch (error) {
			next(AppError.from(error, 'Failed to fetch save', 500));
		}
	}

	// Update a save (must belong to the requester)
	async updateSave(req: AuthRequest, res: Response, next: NextFunction) {
		try {
			const { saveId } = req.params;
			const save = await SaveSlot.findOneAndUpdate(
				{ _id: saveId, userId: getIdentity(req) },
				req.body,
				{ new: true }
			);
			if (!save) throw new AppError('Save not found', 404);
			res.json({ success: true, data: save });
		} catch (error) {
			next(AppError.from(error, 'Failed to update save', 500));
		}
	}

	// Delete a save (must belong to the requester)
	async deleteSave(req: AuthRequest, res: Response, next: NextFunction) {
		try {
			const { saveId } = req.params;
			const save = await SaveSlot.findOneAndDelete({ _id: saveId, userId: getIdentity(req) });
			if (!save) throw new AppError('Save not found', 404);
			res.json({ success: true, message: 'Save deleted' });
		} catch (error) {
			next(AppError.from(error, 'Failed to delete save', 500));
		}
	}
}

export const saveController = new SaveController();
