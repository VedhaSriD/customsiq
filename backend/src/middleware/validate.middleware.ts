import { NextFunction, Request, Response } from 'express';
import { ZodSchema } from 'zod';
import { ApiError } from '../utils/ApiError';

export interface ValidationSchemas {
  body?: ZodSchema;
  params?: ZodSchema;
  query?: ZodSchema;
}

export function validate(schemas: ValidationSchemas) {
  return (req: Request, _res: Response, next: NextFunction): void => {
    if (schemas.params) {
      const result = schemas.params.safeParse(req.params);
      if (!result.success) {
        next(
          new ApiError(
            400,
            'VALIDATION_ERROR',
            'Invalid path parameters',
            result.error.flatten()
          )
        );
        return;
      }
      req.params = result.data as Request['params'];
    }

    if (schemas.query) {
      const result = schemas.query.safeParse(req.query);
      if (!result.success) {
        next(
          new ApiError(
            400,
            'VALIDATION_ERROR',
            'Invalid query parameters',
            result.error.flatten()
          )
        );
        return;
      }
      req.query = result.data as Request['query'];
    }

    if (schemas.body) {
      const result = schemas.body.safeParse(req.body);
      if (!result.success) {
        next(
          new ApiError(
            400,
            'VALIDATION_ERROR',
            'Invalid request body',
            result.error.flatten()
          )
        );
        return;
      }
      req.body = result.data;
    }

    next();
  };
}
