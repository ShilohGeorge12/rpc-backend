import { NextFunction, Response } from 'express';
import { v4 as uuidv4 } from 'uuid';

import { AppError } from '../middleware/errorHandler';
import { getIdentity } from '../middleware/identity';
import { Tournament } from '../models/Tournament.model';
import { AuthRequest, TournamentSize } from '../types';

const BOT_PREFIX = 'bot:';

class TournamentController {
	// Create a new tournament. Remaining slots are filled with CPU bots and the
	// bracket starts immediately, so a single player can play a full run.
	async create(req: AuthRequest, res: Response, next: NextFunction) {
		try {
			const userId = getIdentity(req);
			const { name, size } = req.body;

			if (!name) throw new AppError('Tournament name is required', 400);
			const tournamentSize = (size || 4) as TournamentSize;
			if (![4, 8, 16].includes(tournamentSize)) {
				throw new AppError('Size must be 4, 8, or 16', 400);
			}

			const totalRounds = Math.log2(tournamentSize);
			const brackets = this.generateBrackets(tournamentSize);

			// The human host plus CPU bots to fill the field.
			const participants = [userId];
			for (let i = 1; i < tournamentSize; i++) {
				participants.push(`${BOT_PREFIX}CPU ${i}`);
			}

			const tournament = new Tournament({
				tournamentId: uuidv4(),
				name,
				hostId: userId,
				participants,
				size: tournamentSize,
				totalRounds,
				brackets,
				status: 'in_progress',
			});

			this.assignFirstRound(tournament);
			this.autoResolveBotMatches(tournament);
			this.finalize(tournament);

			await tournament.save();
			res.status(201).json({ success: true, data: tournament });
		} catch (error) {
			next(AppError.from(error, 'Failed to create tournament', 500));
		}
	}

	// Join an existing waiting tournament (kept for multi-human lobbies).
	async join(req: AuthRequest, res: Response, next: NextFunction) {
		try {
			const userId = getIdentity(req);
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
				this.autoResolveBotMatches(tournament);
				this.finalize(tournament);
			}

			await tournament.save();
			res.json({ success: true, data: tournament });
		} catch (error) {
			next(AppError.from(error, 'Failed to join tournament', 500));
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
			next(AppError.from(error, 'Failed to fetch tournament', 500));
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
			next(AppError.from(error, 'Failed to fetch tournaments', 500));
		}
	}

	// Submit a match result within a tournament (the human's match). Any
	// bot-vs-bot matches that become ready as a result are resolved automatically.
	async submitMatch(req: AuthRequest, res: Response, next: NextFunction) {
		try {
			const { tournamentId, matchId } = req.params;
			const { winner, player1Move, player2Move } = req.body;

			const tournament = await Tournament.findOne({ tournamentId });
			if (!tournament) throw new AppError('Tournament not found', 404);
			if (tournament.status !== 'in_progress') throw new AppError('Tournament not in progress', 400);

			const match = tournament.brackets.find((m) => m.matchId === matchId);
			if (!match) throw new AppError('Match not found', 404);
			if (match.winner) throw new AppError('Match already decided', 400);
			if (!match.player1 || !match.player2) throw new AppError('Match is not ready', 400);
			if (winner !== match.player1 && winner !== match.player2) {
				throw new AppError('Winner must be one of the match participants', 400);
			}

			match.winner = winner;
			match.player1Move = player1Move;
			match.player2Move = player2Move;
			this.advanceWinner(tournament, match);

			this.autoResolveBotMatches(tournament);
			this.finalize(tournament);

			await tournament.save();
			res.json({ success: true, data: tournament });
		} catch (error) {
			next(AppError.from(error, 'Failed to submit match result', 500));
		}
	}

	// ── Helpers ──────────────────────────────────────────

	private isBot(id: string | null): boolean {
		return !!id && id.startsWith(BOT_PREFIX);
	}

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

	private advanceWinner(tournament: any, match: any) {
		const nextRoundMatch = this.findNextMatch(tournament, match.round, match.matchId);
		if (nextRoundMatch) {
			const nextSlot = !nextRoundMatch.player1 ? 'player1' : 'player2';
			nextRoundMatch[nextSlot] = match.winner;
		}
	}

	// Resolve every ready bot-vs-bot match, repeating as winners advance into
	// new bot-vs-bot pairings. Matches involving the human are left for them.
	private autoResolveBotMatches(tournament: any) {
		let progressed = true;
		while (progressed) {
			progressed = false;
			for (const m of tournament.brackets) {
				if (m.winner || !m.player1 || !m.player2) continue;
				if (this.isBot(m.player1) && this.isBot(m.player2)) {
					m.winner = Math.random() < 0.5 ? m.player1 : m.player2;
					this.advanceWinner(tournament, m);
					progressed = true;
				}
			}
		}
	}

	private finalize(tournament: any) {
		const finalMatch = tournament.brackets.find((m: any) => m.round === tournament.totalRounds);
		if (finalMatch && finalMatch.winner) {
			tournament.status = 'completed';
			tournament.winner = finalMatch.winner;
		}
		tournament.currentRound = this.computeCurrentRound(tournament);
	}

	private computeCurrentRound(tournament: any): number {
		for (let round = 1; round <= tournament.totalRounds; round++) {
			const matches = tournament.brackets.filter((m: any) => m.round === round);
			if (matches.some((m: any) => !m.winner)) return round;
		}
		return tournament.totalRounds;
	}
}

export const tournamentController = new TournamentController();
