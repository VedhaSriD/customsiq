import { NextFunction, Request, Response } from 'express';
import jwt from 'jsonwebtoken';
import { env } from '../config/env';
import { User } from '../models/User.model';
import { ApiError } from '../utils/ApiError';
import { asyncHandler } from '../utils/asyncHandler';

interface JwtPayload {
  sub?: string;
  role?: 'user' | 'admin';
}

export const requireAuth = asyncHandler(
  async (req: Request, _res: Response, next: NextFunction): Promise<void> => {
    const authHeader = req.headers.authorization;
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      throw new ApiError(401, 'UNAUTHORIZED', 'Authentication token is required');
    }

    const token = authHeader.slice('Bearer '.length).trim();
    if (!token) {
      throw new ApiError(401, 'UNAUTHORIZED', 'Authentication token is required');
    }

    let payload: JwtPayload;
    try {
      payload = jwt.verify(token, env.JWT_SECRET) as JwtPayload;
    } catch {
      throw new ApiError(401, 'INVALID_TOKEN', 'Invalid or expired authentication token');
    }

    if (!payload.sub) {
      throw new ApiError(401, 'INVALID_TOKEN', 'Invalid authentication token payload');
    }

    const user = await User.findById(payload.sub).select('_id name email role disabled');
    if (!user) {
      throw new ApiError(401, 'UNAUTHORIZED', 'User account no longer exists');
    }
    if (user.disabled) {
      throw new ApiError(403, 'ACCOUNT_DISABLED', 'Your account has been disabled');
    }

    req.user = {
      id: user._id.toString(),
      _id: user._id,
      name: user.name,
      email: user.email,
      role: user.role,
    };

    next();
  }
);
