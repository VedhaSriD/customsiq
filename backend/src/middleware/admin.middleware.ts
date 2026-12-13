import { NextFunction, Request, Response } from 'express';
import { ApiError } from '../utils/ApiError';

export function requireAdmin(
  req: Request,
  _res: Response,
  next: NextFunction
): void {
  if (!req.user) {
    throw new ApiError(401, 'UNAUTHORIZED', 'Authentication token is required');
  }
  if (req.user.role !== 'admin') {
    throw new ApiError(403, 'FORBIDDEN', 'Admin access is required');
  }
  next();
}
