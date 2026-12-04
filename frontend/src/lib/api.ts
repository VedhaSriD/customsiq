import {
  ApprovalSource,
  AuditLogDto,
  AuthResponse,
  BatchClassifyResponseDto,
  DocumentDto,
  DocumentSummaryDto,
  EditableLineItemInput,
  InvoiceHeaderDto,
  LineItemDto,
  TariffCodeDto,
  TariffMetaDto,
  UsageSummaryDto,
  UserDto,
} from './types';

export const TOKEN_STORAGE_KEY = 'customsiq_token';

const API_BASE =
  process.env.NEXT_PUBLIC_API_URL || 'http://localhost:5000/api';

export class ApiClientError extends Error {
  public readonly code: string;
  public readonly status: number;
  public readonly details?: unknown;

  constructor(
    code: string,
    message: string,
    status: number,
    details?: unknown
  ) {
    super(message);
    this.name = 'ApiClientError';
    this.code = code;
    this.status = status;
    this.details = details;
  }
}

export function getStoredToken(): string | null {
  if (typeof window === 'undefined') return null;
  try {
    return window.localStorage.getItem(TOKEN_STORAGE_KEY);
  } catch {
    return null;
  }
}

export function setStoredToken(token: string): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(TOKEN_STORAGE_KEY, token);
  } catch {
    // Ignore storage quota/security errors
  }
}

export function clearStoredToken(): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.removeItem(TOKEN_STORAGE_KEY);
  } catch {
    // Ignore storage access errors
  }
}

function handleUnauthorized(): void {
  clearStoredToken();
  if (typeof window !== 'undefined') {
    const path = window.location.pathname;
    if (path !== '/login' && path !== '/register') {
      window.location.href = '/login';
    }
  }
}

interface ApiSuccess<T> {
  success: true;
  data: T;
}

interface ApiFailure {
  success: false;
  error: {
    code: string;
    message: string;
    details?: unknown;
  };
}

type ApiEnvelope<T> = ApiSuccess<T> | ApiFailure;

async function request<T>(
  path: string,
  options: {
    method?: string;
    body?: unknown;
    isFormData?: boolean;
  } = {}
): Promise<T> {
  const token = getStoredToken();
  const headers: Record<string, string> = {};

  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }

  let fetchBody: BodyInit | undefined;
  if (options.body !== undefined) {
    if (options.isFormData && options.body instanceof FormData) {
      fetchBody = options.body;
    } else {
      headers['Content-Type'] = 'application/json';
      fetchBody = JSON.stringify(options.body);
    }
  }

  const response = await fetch(`${API_BASE}${path}`, {
    method: options.method ?? 'GET',
    headers,
    body: fetchBody,
  });

  if (response.status === 401) {
    handleUnauthorized();
  }

  let parsed: ApiEnvelope<T> | null = null;
  try {
    parsed = (await response.json()) as ApiEnvelope<T>;
  } catch {
    throw new ApiClientError(
      'INVALID_RESPONSE',
      `Unexpected server response (HTTP ${response.status})`,
      response.status
    );
  }

  if (!response.ok || !parsed.success) {
    const errPayload = !parsed.success
      ? parsed.error
      : { code: 'REQUEST_FAILED', message: `HTTP ${response.status}` };
    throw new ApiClientError(
      errPayload.code,
      errPayload.message,
      response.status,
      errPayload.details
    );
  }

  return parsed.data;
}

async function downloadBlob(
  path: string,
  fallbackFileName: string
): Promise<{ blob: Blob; fileName: string }> {
  const token = getStoredToken();
  const headers: Record<string, string> = {};
  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }

  const response = await fetch(`${API_BASE}${path}`, {
    method: 'GET',
    headers,
  });

  if (response.status === 401) {
    handleUnauthorized();
  }

  if (!response.ok) {
    try {
      const errJson = (await response.json()) as ApiFailure;
      throw new ApiClientError(
        errJson.error?.code ?? 'EXPORT_FAILED',
        errJson.error?.message ?? `Export failed (HTTP ${response.status})`,
        response.status
      );
    } catch (err) {
      if (err instanceof ApiClientError) throw err;
      throw new ApiClientError(
        'EXPORT_FAILED',
        `Export failed (HTTP ${response.status})`,
        response.status
      );
    }
  }

  const disposition = response.headers.get('content-disposition') ?? '';
  const match = disposition.match(/filename="?([^"]+)"?/i);
  const fileName = match?.[1] || fallbackFileName;
  const blob = await response.blob();
  return { blob, fileName };
}

export const api = {
  authConfig() {
    return request<{ inviteRequired: boolean }>('/auth/config');
  },
  register(input: {
    name: string;
    email: string;
    password: string;
    inviteCode?: string;
  }) {
    return request<AuthResponse>('/auth/register', {
      method: 'POST',
      body: input,
    });
  },
  login(input: { email: string; password: string }) {
    return request<AuthResponse>('/auth/login', {
      method: 'POST',
      body: input,
    });
  },
  me() {
    return request<{ user: UserDto }>('/auth/me');
  },
  listDocuments() {
    return request<DocumentSummaryDto[]>('/documents');
  },
  uploadDocument(file: File) {
    const formData = new FormData();
    formData.append('file', file);
    return request<DocumentDto>('/documents', {
      method: 'POST',
      body: formData,
      isFormData: true,
    });
  },
  getDocument(id: string) {
    return request<DocumentDto>(`/documents/${encodeURIComponent(id)}`);
  },
  updateDocument(
    id: string,
    payload: { header: InvoiceHeaderDto; lineItems: EditableLineItemInput[] }
  ) {
    return request<DocumentDto>(`/documents/${encodeURIComponent(id)}`, {
      method: 'PUT',
      body: payload,
    });
  },
  deleteDocument(id: string) {
    return request<{ deleted: boolean }>(
      `/documents/${encodeURIComponent(id)}`,
      { method: 'DELETE' }
    );
  },
  classifyItem(id: string, itemId: string, additionalInfo?: string) {
    return request<LineItemDto>(
      `/documents/${encodeURIComponent(id)}/items/${encodeURIComponent(
        itemId
      )}/classify`,
      {
        method: 'POST',
        body:
          additionalInfo !== undefined ? { additionalInfo } : {},
      }
    );
  },
  classifyAll(id: string) {
    return request<{
      document: DocumentDto;
      classifiedCount: number;
      failed: Array<{ itemId: string; error: string }>;
    }>(
      `/documents/${encodeURIComponent(id)}/classify-all`,
      { method: 'POST' }
    );
  },
  approveItem(
    id: string,
    itemId: string,
    code: string,
    source: ApprovalSource
  ) {
    return request<DocumentDto>(
      `/documents/${encodeURIComponent(id)}/items/${encodeURIComponent(
        itemId
      )}/approve`,
      {
        method: 'POST',
        body: { code, source },
      }
    );
  },
  getDocumentAudit(id: string) {
    return request<AuditLogDto[]>(
      `/documents/${encodeURIComponent(id)}/audit`
    );
  },
  exportDocument(id: string, format: 'pdf' | 'json') {
    return downloadBlob(
      `/documents/${encodeURIComponent(id)}/export?format=${format}`,
      `pre_declaration_draft.${format}`
    );
  },
  classifyBatch(file: File) {
    const formData = new FormData();
    formData.append('file', file);
    return request<BatchClassifyResponseDto>('/batch/classify', {
      method: 'POST',
      body: formData,
      isFormData: true,
    });
  },
  searchTariff(q: string) {
    return request<TariffCodeDto[]>(
      `/tariff/search?q=${encodeURIComponent(q)}`
    );
  },
  getTariffMeta() {
    return request<TariffMetaDto>('/tariff/meta');
  },
  getUsageSummary(month?: string) {
    const qs = month ? `?month=${encodeURIComponent(month)}` : '';
    return request<UsageSummaryDto>(`/usage/summary${qs}`);
  },
};
