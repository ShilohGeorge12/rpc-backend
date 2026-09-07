import { NextFunction, Response } from 'express';

import { AppError } from '../middleware/errorHandler';
import { generateToken } from '../middleware/auth';
import { User } from '../models/User.model';
import { AuthRequest } from '../types';

class AuthController {
	async register(req: AuthRequest, res: Response, next: NextFunction) {
		try {
			const { username, email, password } = req.body;

			if (!username || !email || !password) {
				throw new AppError('Username, email, and password are required', 400);
			}

			if (username.length < 3 || username.length > 20) {
				throw new AppError('Username must be 3-20 characters', 400);
			}

			if (password.length < 6) {
				throw new AppError('Password must be at least 6 characters', 400);
			}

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
			if (error instanceof AppError) next(error);
			else next(new AppError('Registration failed', 500));
		}
	}

	async login(req: AuthRequest, res: Response, next: NextFunction) {
		try {
			const { email, password } = req.body;

			if (!email || !password) {
				throw new AppError('Email and password are required', 400);
			}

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
			if (error instanceof AppError) next(error);
			else next(new AppError('Login failed', 500));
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
			if (error instanceof AppError) next(error);
			else next(new AppError('Failed to fetch profile', 500));
		}
	}

	async updateProfile(req: AuthRequest, res: Response, next: NextFunction) {
		try {
			const { username, avatar } = req.body;
			const updates: any = {};

			if (username) {
				if (username.length < 3 || username.length > 20) {
					throw new AppError('Username must be 3-20 characters', 400);
				}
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
			if (error instanceof AppError) next(error);
			else next(new AppError('Failed to update profile', 500));
		}
	}
}

export const authController = new AuthController();
