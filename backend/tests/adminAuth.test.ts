import { NextFunction, Request, Response } from 'express';
import { describe, expect, it, vi } from 'vitest';
import { requireAdmin } from '../src/middleware/admin.middleware';
import { ApiError } from '../src/utils/ApiError';

describe('requireAdmin middleware', () => {
  it('throws 401 UNAUTHORIZED when req.user is missing', () => {
    const req = {} as Request;
    const res = {} as Response;
    const next = vi.fn() as NextFunction;

    expect(() => requireAdmin(req, res, next)).toThrowError(ApiError);
    try {
      requireAdmin(req, res, next);
    } catch (err) {
      expect((err as ApiError).statusCode).toBe(401);
      expect((err as ApiError).code).toBe('UNAUTHORIZED');
    }
    expect(next).not.toHaveBeenCalled();
  });

  it('throws 403 FORBIDDEN when req.user.role is user', () => {
    const req = {
      user: { id: '1', role: 'user', email: 'u@example.com', name: 'User' },
    } as unknown as Request;
    const res = {} as Response;
    const next = vi.fn() as NextFunction;

    try {
      requireAdmin(req, res, next);
      expect.unreachable('Should have thrown');
    } catch (err) {
      expect((err as ApiError).statusCode).toBe(403);
      expect((err as ApiError).code).toBe('FORBIDDEN');
    }
    expect(next).not.toHaveBeenCalled();
  });

  it('calls next() when req.user.role is admin', () => {
    const req = {
      user: { id: '2', role: 'admin', email: 'a@example.com', name: 'Admin' },
    } as unknown as Request;
    const res = {} as Response;
    const next = vi.fn() as NextFunction;

    requireAdmin(req, res, next);
    expect(next).toHaveBeenCalledOnce();
  });
});
