import { NextFunction, Response } from 'express';

import { AppError } from '../middleware/errorHandler';
import { generateToken } from '../middleware/auth';
import { User } from '../models/User.model';
import { AuthRequest } from '../types';

class AuthController {
	async register(req: AuthRequest, res: Response, next: NextFunction) {
		try {
			const { username, email, password } = req.body;

			// Check if user already exists
			const existingUser = await User.findOne({ $or: [{ email }, { username }] });
			if (existingUser) {
				throw new AppError(
					existingUser.email === email ? 'Email already registered' : 'Username already taken',
					409
				);
			}

			const user = new User({ username, email, password });
			await user.save();

			const token = generateToken(user._id.toString());

			res.status(201).json({
				success: true,
				data: {
					token,
					user: {
						id: user._id,
						username: user.username,
						email: user.email,
						avatar: user.avatar,
						createdAt: user.createdAt,
					},
				},
			});
		} catch (error) {
			next(AppError.from(error, 'Registration failed', 500));
		}
	}

	async login(req: AuthRequest, res: Response, next: NextFunction) {
		try {
			const { email, password } = req.body;

			const user = await User.findOne({ email });
			if (!user) {
				throw new AppError('Invalid email or password', 401);
			}

			const isMatch = await user.comparePassword(password);
			if (!isMatch) {
				throw new AppError('Invalid email or password', 401);
			}

			const token = generateToken(user._id.toString());

			res.json({
				success: true,
				data: {
					token,
					user: {
						id: user._id,
						username: user.username,
						email: user.email,
						avatar: user.avatar,
						createdAt: user.createdAt,
					},
				},
			});
		} catch (error) {
			next(AppError.from(error, 'Login failed', 500));
		}
	}

	async getMe(req: AuthRequest, res: Response, next: NextFunction) {
		try {
			const user = await User.findById(req.userId).select('-password');
			if (!user) {
				throw new AppError('User not found', 404);
			}

			res.json({
				success: true,
				data: {
					id: user._id,
					username: user.username,
					email: user.email,
					avatar: user.avatar,
					createdAt: user.createdAt,
				},
			});
		} catch (error) {
			next(AppError.from(error, 'Failed to fetch profile', 500));
		}
	}

	async updateProfile(req: AuthRequest, res: Response, next: NextFunction) {
		try {
			const { username, avatar } = req.body;
			const updates: Record<string, string> = {};

			if (username) {
				const existing = await User.findOne({ username, _id: { $ne: req.userId } });
				if (existing) throw new AppError('Username already taken', 409);
				updates.username = username;
			}
			if (avatar !== undefined) updates.avatar = avatar;

			const user = await User.findByIdAndUpdate(req.userId, updates, { new: true }).select('-password');
			if (!user) throw new AppError('User not found', 404);

			res.json({
				success: true,
				data: {
					id: user._id,
					username: user.username,
					email: user.email,
					avatar: user.avatar,
					createdAt: user.createdAt,
				},
			});
		} catch (error) {
			next(AppError.from(error, 'Failed to update profile', 500));
		}
	}
}

export const authController = new AuthController();
