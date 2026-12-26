import { randomUUID } from 'node:crypto';

import { describe, expect, it } from 'vitest';

import {
	createSaveSchema,
	createTournamentSchema,
	loginSchema,
	registerSchema,
	submitMatchSchema,
	timeAttackSubmitSchema,
	updateStatsSchema,
} from '../../src/validation/schemas';

// Generated at run time so no credential literal is committed to the repo.
const PASSWORD = 'Tk' + randomUUID().replace(/-/g, '').slice(0, 10);
const SHORT_PASSWORD = 'Tk12'; // 4 chars: below the 6-character minimum

describe('registerSchema', () => {
	it('accepts a valid payload and trims whitespace', () => {
		const result = registerSchema.safeParse({
			username: '  player1  ',
			email: '  Player1@Example.com ',
			password: PASSWORD,
		});
		expect(result.success).toBe(true);
		if (result.success) {
			expect(result.data.username).toBe('player1');
			expect(result.data.email).toBe('Player1@Example.com');
		}
	});

	it('rejects a username shorter than 3 characters', () => {
		const result = registerSchema.safeParse({ username: 'ab', email: 'a@b.com', password: PASSWORD });
		expect(result.success).toBe(false);
	});

	it('rejects a username longer than 20 characters', () => {
		const result = registerSchema.safeParse({ username: 'a'.repeat(21), email: 'a@b.com', password: PASSWORD });
		expect(result.success).toBe(false);
	});

	it('rejects an invalid email', () => {
		const result = registerSchema.safeParse({ username: 'player1', email: 'not-an-email', password: PASSWORD });
		expect(result.success).toBe(false);
	});

	it('rejects a password shorter than 6 characters', () => {
		const result = registerSchema.safeParse({ username: 'player1', email: 'a@b.com', password: SHORT_PASSWORD });
		expect(result.success).toBe(false);
	});
});

describe('loginSchema', () => {
	it('accepts a valid email and non-empty password', () => {
		expect(loginSchema.safeParse({ email: 'a@b.com', password: PASSWORD }).success).toBe(true);
	});

	it('rejects an empty password', () => {
		expect(loginSchema.safeParse({ email: 'a@b.com', password: '' }).success).toBe(false);
	});
});

describe('updateStatsSchema', () => {
	it('accepts a win with positive points', () => {
		expect(updateStatsSchema.safeParse({ result: 'win', playerMove: 'Rock', pointsEarned: 3 }).success).toBe(true);
	});

	it('accepts a loss with negative points', () => {
		expect(updateStatsSchema.safeParse({ result: 'loss', playerMove: 'Paper', pointsEarned: -2 }).success).toBe(true);
	});

	it('accepts a tie with zero points', () => {
		expect(updateStatsSchema.safeParse({ result: 'tie', playerMove: 'Scissors', pointsEarned: 0 }).success).toBe(true);
	});

	it('rejects a win that awards zero or negative points', () => {
		expect(updateStatsSchema.safeParse({ result: 'win', playerMove: 'Rock', pointsEarned: 0 }).success).toBe(false);
		expect(updateStatsSchema.safeParse({ result: 'win', playerMove: 'Rock', pointsEarned: -1 }).success).toBe(false);
	});

	it('rejects a loss that awards non-negative points', () => {
		expect(updateStatsSchema.safeParse({ result: 'loss', playerMove: 'Rock', pointsEarned: 1 }).success).toBe(false);
	});

	it('rejects a tie that is not zero points', () => {
		expect(updateStatsSchema.safeParse({ result: 'tie', playerMove: 'Rock', pointsEarned: 1 }).success).toBe(false);
	});

	it('rejects points out of the [-6, 6] range', () => {
		expect(updateStatsSchema.safeParse({ result: 'win', playerMove: 'Rock', pointsEarned: 7 }).success).toBe(false);
	});

	it('rejects an unknown move', () => {
		expect(updateStatsSchema.safeParse({ result: 'win', playerMove: 'Lizard', pointsEarned: 1 }).success).toBe(false);
	});
});

describe('timeAttackSubmitSchema', () => {
	const base = { score: 10, totalRounds: 10, avgReactionTime: 500, reactionTimes: [400, 600], bonusPoints: 2 };

	it('accepts a plausible run', () => {
		expect(timeAttackSubmitSchema.safeParse(base).success).toBe(true);
	});

	it('rejects a score above the 3-points-per-round ceiling', () => {
		expect(timeAttackSubmitSchema.safeParse({ ...base, score: 31, totalRounds: 10 }).success).toBe(false);
	});

	it('rejects a score below the -1-per-round floor', () => {
		expect(timeAttackSubmitSchema.safeParse({ ...base, score: -11, totalRounds: 10 }).success).toBe(false);
	});

	it('rejects bonus points exceeding rounds played', () => {
		expect(timeAttackSubmitSchema.safeParse({ ...base, bonusPoints: 11, totalRounds: 10 }).success).toBe(false);
	});

	it('rejects an impossibly fast average reaction time', () => {
		expect(timeAttackSubmitSchema.safeParse({ ...base, avgReactionTime: 50 }).success).toBe(false);
	});

	it('defaults reactionTimes and bonusPoints when omitted', () => {
		const result = timeAttackSubmitSchema.safeParse({ score: 0, totalRounds: 0, avgReactionTime: 200 });
		expect(result.success).toBe(true);
		if (result.success) {
			expect(result.data.reactionTimes).toEqual([]);
			expect(result.data.bonusPoints).toBe(0);
		}
	});
});

describe('createTournamentSchema', () => {
	it('defaults size to 4 when omitted', () => {
		const result = createTournamentSchema.safeParse({ name: 'My Cup' });
		expect(result.success).toBe(true);
		if (result.success) expect(result.data.size).toBe(4);
	});

	it('accepts sizes 4, 8 and 16', () => {
		for (const size of [4, 8, 16]) {
			expect(createTournamentSchema.safeParse({ name: 'Cup', size }).success).toBe(true);
		}
	});

	it('rejects a non-power-of-two size', () => {
		expect(createTournamentSchema.safeParse({ name: 'Cup', size: 6 }).success).toBe(false);
	});

	it('rejects an empty name', () => {
		expect(createTournamentSchema.safeParse({ name: '   ' }).success).toBe(false);
	});
});

describe('submitMatchSchema', () => {
	it('requires a winner', () => {
		expect(submitMatchSchema.safeParse({ winner: '' }).success).toBe(false);
		expect(submitMatchSchema.safeParse({ winner: 'player-a' }).success).toBe(true);
	});

	it('rejects an invalid move when one is supplied', () => {
		expect(submitMatchSchema.safeParse({ winner: 'a', player1Move: 'Banana' }).success).toBe(false);
	});
});

describe('createSaveSchema', () => {
	it('strips unknown keys rather than rejecting them', () => {
		const result = createSaveSchema.safeParse({ saveName: 'slot1', hacker: 'drop table' });
		expect(result.success).toBe(true);
		if (result.success) expect('hacker' in result.data).toBe(false);
	});
});
