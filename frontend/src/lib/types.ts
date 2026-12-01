export type UserRole = 'user' | 'admin';

export interface UserDto {
  id: string;
  name: string;
  email: string;
  role: UserRole;
}

export interface AuthResponse {
  token: string;
  user: UserDto;
}

export type DocumentStatus = 'extracted' | 'classified' | 'approved';
export type LineClassificationStatus =
  | 'pending'
  | 'suggested'
  | 'needs_info'
  | 'no_match'
  | 'approved';
export type ConfidenceLabel = 'high' | 'medium' | 'low';
export type ApprovalSource = 'suggested' | 'manual';

export interface CandidateDto {
  code: string;
  description: string;
  confidence: number;
  confidenceLabel: ConfidenceLabel;
  reasoning: string;
  dutyBasic: number | null;
}

export interface LineClassificationDto {
  status: LineClassificationStatus;
  candidates: CandidateDto[];
  clarifyingQuestion: string | null;
  additionalInfo: string | null;
  approvedCode: string | null;
  approvedSource: ApprovalSource | null;
  approvedBy: string | null;
  approvedAt: string | null;
  overridden: boolean;
  classifiedAt: string | null;
}

export interface LineItemDto {
  _id: string;
  description: string;
  quantity: number | null;
  unit: string | null;
  unitPrice: number | null;
  totalValue: number | null;
  countryOfOrigin: string | null;
  material: string | null;
  use: string | null;
  classification: LineClassificationDto;
}

export interface InvoiceHeaderDto {
  invoiceNumber: string | null;
  invoiceDate: string | null;
  currency: string | null;
  exporterName: string | null;
  importerName: string | null;
  incoterm: string | null;
  declaredTotalValue: number | null;
}

export interface DocumentDto {
  _id: string;
  owner: string;
  originalFileName: string;
  status: DocumentStatus;
  header: InvoiceHeaderDto;
  lineItems: LineItemDto[];
  createdAt: string;
  updatedAt: string;
}

export interface DocumentSummaryDto {
  _id: string;
  originalFileName: string;
  status: DocumentStatus;
  header: {
    invoiceNumber: string | null;
    currency: string | null;
    declaredTotalValue: number | null;
  };
  totalItems: number;
  approvedItems: number;
  createdAt: string;
  updatedAt: string;
}

export interface EditableLineItemInput {
  _id?: string;
  description: string;
  quantity: number | null;
  unit: string | null;
  unitPrice: number | null;
  totalValue: number | null;
  countryOfOrigin: string | null;
  material: string | null;
  use: string | null;
}

export type AuditAction =
  | 'DOCUMENT_CREATED'
  | 'ITEMS_EDITED'
  | 'ITEM_CLASSIFIED'
  | 'ITEM_APPROVED'
  | 'ITEM_RESET'
  | 'EXPORTED'
  | 'SKU_CLASSIFIED';

export interface AuditLogDto {
  _id: string;
  document: string | null;
  user: string;
  action: AuditAction;
  itemId: string | null;
  meta: Record<string, unknown>;
  createdAt: string;
}

export interface TariffCodeDto {
  _id: string;
  code: string;
  description: string;
  chapter: string;
  heading: string;
  dutyBasic: number | null;
  unit: string | null;
  country: string;
  source: string;
}

export interface TariffMetaDto {
  count: number;
  sources: string[];
}

export interface BatchRowResultDto {
  sku: string;
  description: string;
  status: 'suggested' | 'needs_info' | 'no_match' | 'error';
  topCandidate: CandidateDto | null;
  candidates: CandidateDto[];
  clarifyingQuestion: string | null;
  error: string | null;
}

export interface BatchClassifyResponseDto {
  rows: BatchRowResultDto[];
}

export interface UsageSummaryDto {
  month: string;
  skuCount: number;
  pricePerSkuUsd: number;
  estimatedCostUsd: number;
}
