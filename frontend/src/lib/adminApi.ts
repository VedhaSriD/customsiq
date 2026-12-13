import { TOKEN_STORAGE_KEY } from './api';

const API_BASE =
  process.env.NEXT_PUBLIC_API_URL || 'http://localhost:5000/api';

async function adminFetch<T>(path: string, init: RequestInit = {}): Promise<T> {
  const token =
    typeof window !== 'undefined'
      ? window.localStorage.getItem(TOKEN_STORAGE_KEY)
      : null;

  const headers = new Headers(init.headers);
  if (token) headers.set('Authorization', `Bearer ${token}`);
  if (!(init.body instanceof FormData) && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json');
  }

  const res = await fetch(`${API_BASE}/admin${path}`, { ...init, headers });
  const json = await res.json();
  if (!res.ok || !json.success) {
    throw new Error(json?.error?.message || `Request failed (${res.status})`);
  }
  return json.data as T;
}

export interface AdminStatusDto {
  dbState: string;
  llmProvider: string;
  geminiModel: string | null;
  counts: { users: number; documents: number; tariffs: number; cache: number };
}

export interface AdminUserDto {
  id: string;
  name: string;
  email: string;
  role: 'user' | 'admin';
  disabled: boolean;
  createdAt: string;
}

export interface AdminDocumentDto {
  id: string;
  originalFileName: string;
  status: string;
  itemCount: number;
  ownerEmail: string;
  ownerName: string;
  createdAt: string;
}

export interface AdminUsageDto {
  totalSkus: number;
  cacheHits: number;
  totalCostUsd: number;
  byUser: Array<{
    userId: string;
    email: string;
    name: string;
    totalSkus: number;
    cacheHits: number;
    totalCostUsd: number;
  }>;
}

export interface AdminTariffListDto {
  total: number;
  items: Array<{
    code: string;
    description: string;
    chapter: string;
    heading: string;
    dutyBasic: number | null;
    unit: string | null;
  }>;
}

export interface AdminAuditDto {
  id: string;
  action: string;
  userEmail: string;
  documentId: string | null;
  meta: Record<string, unknown>;
  createdAt: string;
}

export const adminApi = {
  getStatus: () => adminFetch<AdminStatusDto>('/status'),
  getUsers: () => adminFetch<AdminUserDto[]>('/users'),
  toggleDisableUser: (id: string) =>
    adminFetch<AdminUserDto>(`/users/${id}/disable`, { method: 'PATCH' }),
  deleteUser: (id: string) =>
    adminFetch<{ deletedUserId: string }>(`/users/${id}`, { method: 'DELETE' }),
  getDocuments: () => adminFetch<AdminDocumentDto[]>('/documents'),
  deleteDocument: (id: string) =>
    adminFetch<{ deletedDocumentId: string }>(`/documents/${id}`, {
      method: 'DELETE',
    }),
  getUsage: () => adminFetch<AdminUsageDto>('/usage'),
  getTariffs: (q?: string) =>
    adminFetch<AdminTariffListDto>(
      `/tariffs${q ? `?q=${encodeURIComponent(q)}` : ''}`
    ),
  uploadTariffs: (formData: FormData) =>
    adminFetch<Record<string, unknown>>('/tariffs/upload', {
      method: 'POST',
      body: formData,
    }),
  getAuditLogs: () => adminFetch<AdminAuditDto[]>('/audit'),
};
