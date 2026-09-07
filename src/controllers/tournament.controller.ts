import { NextFunction, Response } from 'express';
import { v4 as uuidv4 } from 'uuid';

import { AppError } from '../middleware/errorHandler';
import { Tournament } from '../models/Tournament.model';
import { AuthRequest, TournamentSize } from '../types';

class TournamentController {
	// Create a new tournament
	async create(req: AuthRequest, res: Response, next: NextFunction) {
		try {
			const userId = req.userId || (req.headers['x-session-id'] as string);
			const { name, size } = req.body;

			if (!name) throw new AppError('Tournament name is required', 400);
			const tournamentSize = (size || 4) as TournamentSize;
			if (![4, 8, 16].includes(tournamentSize)) {
				throw new AppError('Size must be 4, 8, or 16', 400);
			}

			const totalRounds = Math.log2(tournamentSize);
			const brackets = this.generateBrackets(tournamentSize);

			const tournament = new Tournament({
				tournamentId: uuidv4(),
				name,
				hostId: userId,
				participants: [userId],
				size: tournamentSize,
				totalRounds,
				brackets,
				status: 'waiting',
			});

			await tournament.save();
			res.status(201).json({ success: true, data: tournament });
		} catch (error) {
			if (error instanceof AppError) next(error);
			else next(new AppError('Failed to create tournament', 500));
		}
	}

	// Join an existing tournament
	async join(req: AuthRequest, res: Response, next: NextFunction) {
		try {
			const userId = req.userId || (req.headers['x-session-id'] as string);
			const { tournamentId } = req.params;

			const tournament = await Tournament.findOne({ tournamentId });
			if (!tournament) throw new AppError('Tournament not found', 404);
			if (tournament.status !== 'waiting') throw new AppError('Tournament already started', 400);
			if (tournament.participants.includes(userId)) throw new AppError('Already joined', 400);
			if (tournament.participants.length >= tournament.size) throw new AppError('Tournament is full', 400);

			tournament.participants.push(userId);

			// Auto-start when full
			if (tournament.participants.length === tournament.size) {
				tournament.status = 'in_progress';
				this.assignFirstRound(tournament);
			}

			await tournament.save();
			res.json({ success: true, data: tournament });
		} catch (error) {
			if (error instanceof AppError) next(error);
			else next(new AppError('Failed to join tournament', 500));
		}
	}

	// Get tournament details
	async getTournament(req: AuthRequest, res: Response, next: NextFunction) {
		try {
			const { tournamentId } = req.params;
			const tournament = await Tournament.findOne({ tournamentId });
			if (!tournament) throw new AppError('Tournament not found', 404);
			res.json({ success: true, data: tournament });
		} catch (error) {
			if (error instanceof AppError) next(error);
			else next(new AppError('Failed to fetch tournament', 500));
		}
	}

	// List all tournaments
	async listTournaments(req: AuthRequest, res: Response, next: NextFunction) {
		try {
			const tournaments = await Tournament.find()
				.sort({ createdAt: -1 })
				.limit(20)
				.select('tournamentId name participants size status hostId createdAt');
			res.json({ success: true, data: tournaments });
		} catch (error) {
			next(new AppError('Failed to fetch tournaments', 500));
		}
	}

	// Submit a match result within a tournament
	async submitMatch(req: AuthRequest, res: Response, next: NextFunction) {
		try {
			const { tournamentId, matchId } = req.params;
			const { winner, player1Move, player2Move } = req.body;

			const tournament = await Tournament.findOne({ tournamentId });
			if (!tournament) throw new AppError('Tournament not found', 404);
			if (tournament.status !== 'in_progress') throw new AppError('Tournament not in progress', 400);

			const match = tournament.brackets.find((m) => m.matchId === matchId);
			if (!match) throw new AppError('Match not found', 404);

			match.winner = winner;
			match.player1Move = player1Move;
			match.player2Move = player2Move;

			// Advance winner to next round
			const nextRoundMatch = this.findNextMatch(tournament, match.round, match.matchId);
			if (nextRoundMatch) {
				const nextSlot = !nextRoundMatch.player1 ? 'player1' : 'player2';
				nextRoundMatch[nextSlot] = winner;
			}

			// Check if tournament is complete
			const finalMatch = tournament.brackets.find(
				(m) => m.round === tournament.totalRounds && m.winner
			);
			if (finalMatch) {
				tournament.status = 'completed';
				tournament.winner = finalMatch.winner!;
			} else {
				tournament.currentRound = this.getNextRound(tournament);
			}

			await tournament.save();
			res.json({ success: true, data: tournament });
		} catch (error) {
			if (error instanceof AppError) next(error);
			else next(new AppError('Failed to submit match result', 500));
		}
	}

	// ── Helpers ──────────────────────────────────────────

	private generateBrackets(size: number) {
		const rounds = Math.log2(size);
		const matches = [];

		for (let round = 1; round <= rounds; round++) {
			const matchesInRound = size / Math.pow(2, round);
			for (let i = 0; i < matchesInRound; i++) {
				matches.push({
					matchId: uuidv4(),
					round,
					player1: null,
					player2: null,
					winner: null,
				});
			}
		}
		return matches;
	}

	private assignFirstRound(tournament: any) {
		const firstRoundMatches = tournament.brackets.filter((m: any) => m.round === 1);
		const shuffled = [...tournament.participants].sort(() => Math.random() - 0.5);

		for (let i = 0; i < firstRoundMatches.length; i++) {
			firstRoundMatches[i].player1 = shuffled[i * 2] || null;
			firstRoundMatches[i].player2 = shuffled[i * 2 + 1] || null;
		}
	}

	private findNextMatch(tournament: any, currentRound: number, matchId: string) {
		const currentRoundMatches = tournament.brackets.filter((m: any) => m.round === currentRound);
		const matchIndex = currentRoundMatches.findIndex((m: any) => m.matchId === matchId);
		const nextRoundMatches = tournament.brackets.filter((m: any) => m.round === currentRound + 1);
		return nextRoundMatches[Math.floor(matchIndex / 2)] || null;
	}

	private getNextRound(tournament: any): number {
		const nextRoundMatches = tournament.brackets.filter(
			(m: any) => m.round === tournament.currentRound + 1 && !m.winner
		);
		if (nextRoundMatches.length === 0) return tournament.currentRound;
		return tournament.currentRound + 1;
	}
}

export const tournamentController = new TournamentController();
