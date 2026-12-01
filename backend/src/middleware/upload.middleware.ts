import { NextFunction, Request, Response } from 'express';
import multer, { MulterError } from 'multer';
import { env } from '../config/env';
import { ApiError } from '../utils/ApiError';

const DOCUMENT_ALLOWED_MIMES = new Set([
  'application/pdf',
  'image/png',
  'image/jpeg',
]);

const BATCH_ALLOWED_MIMES = new Set([
  'text/csv',
  'application/vnd.ms-excel',
  'text/plain',
]);

function createUploadMiddleware(
  allowedMimes: Set<string>,
  maxBytes: number,
  friendlyMimeMessage: string,
  friendlySizeMessage: string
) {
  const uploader = multer({
    storage: multer.memoryStorage(),
    limits: {
      fileSize: maxBytes,
      files: 1,
    },
    fileFilter: (_req, file, cb) => {
      if (!allowedMimes.has(file.mimetype)) {
        cb(new ApiError(400, 'INVALID_FILE_TYPE', friendlyMimeMessage));
        return;
      }
      cb(null, true);
    },
  }).single('file');

  return (req: Request, res: Response, next: NextFunction): void => {
    uploader(req, res, (err: unknown) => {
      if (!err) {
        if (!req.file) {
          next(new ApiError(400, 'FILE_REQUIRED', 'Please upload a file in the "file" field'));
          return;
        }
        next();
        return;
      }

      if (err instanceof ApiError) {
        next(err);
        return;
      }

      if (err instanceof MulterError) {
        if (err.code === 'LIMIT_FILE_SIZE') {
          next(new ApiError(400, 'FILE_TOO_LARGE', friendlySizeMessage));
          return;
        }
        next(new ApiError(400, 'UPLOAD_ERROR', err.message));
        return;
      }

      next(err);
    });
  };
}

export const uploadInvoiceMiddleware = createUploadMiddleware(
  DOCUMENT_ALLOWED_MIMES,
  env.MAX_UPLOAD_MB * 1024 * 1024,
  'Only PDF, PNG, and JPEG invoice files are supported',
  `Invoice file exceeds the maximum allowed size of ${env.MAX_UPLOAD_MB} MB`
);

export const uploadBatchCsvMiddleware = createUploadMiddleware(
  BATCH_ALLOWED_MIMES,
  1024 * 1024,
  'Only CSV files (text/csv, application/vnd.ms-excel, or text/plain) are supported',
  'CSV file exceeds the maximum allowed size of 1 MB'
);
