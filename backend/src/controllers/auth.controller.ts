import bcrypt from 'bcryptjs';
import { Request, Response } from 'express';
import jwt from 'jsonwebtoken';
import { env } from '../config/env';
import { User } from '../models/User.model';
import { ApiError } from '../utils/ApiError';
import { asyncHandler } from '../utils/asyncHandler';
import { verifyInviteCode } from '../utils/invite';

const BCRYPT_COST = 12;

function signAccessToken(userId: string, role: 'user' | 'admin'): string {
  return jwt.sign({ sub: userId, role }, env.JWT_SECRET, {
    expiresIn: env.JWT_EXPIRES_IN as jwt.SignOptions['expiresIn'],
  });
}

export const authConfig = asyncHandler(async (_req: Request, res: Response) => {
  res.json({
    success: true,
    data: {
      inviteRequired: Boolean(env.INVITE_CODE),
    },
  });
});

export const register = asyncHandler(async (req: Request, res: Response) => {
  const { name, email, password, inviteCode } = req.body as {
    name: string;
    email: string;
    password: string;
    inviteCode?: string;
  };

  if (env.INVITE_CODE && !verifyInviteCode(env.INVITE_CODE, inviteCode)) {
    throw new ApiError(
      403,
      'INVITE_REQUIRED',
      'A valid invite code is required to register'
    );
  }

  const existing = await User.findOne({ email }).select('_id').lean();
  if (existing) {
    throw new ApiError(409, 'EMAIL_IN_USE', 'An account with this email already exists');
  }

  const passwordHash = await bcrypt.hash(password, BCRYPT_COST);
  const user = await User.create({
    name,
    email,
    passwordHash,
    role: 'user',
  });

  const token = signAccessToken(user._id.toString(), user.role);

  res.status(201).json({
    success: true,
    data: {
      token,
      user: {
        id: user._id.toString(),
        name: user.name,
        email: user.email,
        role: user.role,
      },
    },
  });
});

export const login = asyncHandler(async (req: Request, res: Response) => {
  const { email, password } = req.body as {
    email: string;
    password: string;
  };

  const user = await User.findOne({ email });
  if (!user) {
    throw new ApiError(401, 'INVALID_CREDENTIALS', 'Invalid email or password');
  }

  const matches = await bcrypt.compare(password, user.passwordHash);
  if (!matches) {
    throw new ApiError(401, 'INVALID_CREDENTIALS', 'Invalid email or password');
  }
  if (user.disabled) {
    throw new ApiError(403, 'ACCOUNT_DISABLED', 'Your account has been disabled');
  }

  const token = signAccessToken(user._id.toString(), user.role);

  res.json({
    success: true,
    data: {
      token,
      user: {
        id: user._id.toString(),
        name: user.name,
        email: user.email,
        role: user.role,
      },
    },
  });
});

export const me = asyncHandler(async (req: Request, res: Response) => {
  if (!req.user) {
    throw new ApiError(401, 'UNAUTHORIZED', 'Not authenticated');
  }

  res.json({
    success: true,
    data: {
      user: {
        id: req.user.id,
        name: req.user.name,
        email: req.user.email,
        role: req.user.role,
      },
    },
  });
});
