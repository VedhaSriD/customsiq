import { Request, Response } from 'express';
import * as adminService from '../services/admin.service';
import { ApiError } from '../utils/ApiError';
import { asyncHandler } from '../utils/asyncHandler';

export const getStatus = asyncHandler(async (_req: Request, res: Response) => {
  const data = await adminService.getSystemStatus();
  res.json({ success: true, data });
});

export const getUsers = asyncHandler(async (_req: Request, res: Response) => {
  const data = await adminService.listUsers();
  res.json({ success: true, data });
});

export const toggleDisableUser = asyncHandler(
  async (req: Request, res: Response) => {
    const data = await adminService.toggleUserDisabled(
      req.params.id,
      req.user!.id
    );
    res.json({ success: true, data });
  }
);

export const deleteUser = asyncHandler(async (req: Request, res: Response) => {
  const data = await adminService.deleteUser(req.params.id, req.user!.id);
  res.json({ success: true, data });
});

export const getDocuments = asyncHandler(
  async (_req: Request, res: Response) => {
    const data = await adminService.listAllDocuments();
    res.json({ success: true, data });
  }
);

export const deleteDocument = asyncHandler(
  async (req: Request, res: Response) => {
    const data = await adminService.deleteDocumentAsAdmin(
      req.params.id,
      req.user!.id
    );
    res.json({ success: true, data });
  }
);

export const getUsage = asyncHandler(async (_req: Request, res: Response) => {
  const data = await adminService.getSystemUsage();
  res.json({ success: true, data });
});

export const getTariffs = asyncHandler(async (req: Request, res: Response) => {
  const q = typeof req.query.q === 'string' ? req.query.q : undefined;
  const data = await adminService.listTariffs(q);
  res.json({ success: true, data });
});

export const uploadTariffs = asyncHandler(
  async (req: Request, res: Response) => {
    if (!req.file) {
      throw new ApiError(400, 'MISSING_FILE', 'CSV file is required');
    }
    const mode = req.body.mode === 'replace' ? 'replace' : 'upsert';
    const dryRun = req.body.dryRun === 'true' || req.body.dryRun === true;
    const confirmText =
      typeof req.body.confirmText === 'string' ? req.body.confirmText : undefined;

    const data = await adminService.uploadTariffCsv({
      buffer: req.file.buffer,
      fileName: req.file.originalname,
      mode,
      dryRun,
      confirmText,
      adminUserId: req.user!.id,
    });
    res.json({ success: true, data });
  }
);

export const getAuditLogs = asyncHandler(
  async (_req: Request, res: Response) => {
    const data = await adminService.listAuditLogs();
    res.json({ success: true, data });
  }
);
