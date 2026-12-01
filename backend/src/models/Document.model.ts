import mongoose, { Schema, Types, Document as MongooseDocument } from 'mongoose';

export type DocumentStatus = 'extracted' | 'classified' | 'approved';
export type LineClassificationStatus =
  | 'pending'
  | 'suggested'
  | 'needs_info'
  | 'no_match'
  | 'approved';
export type ConfidenceLabel = 'high' | 'medium' | 'low';
export type ApprovalSource = 'suggested' | 'manual';

export interface ICandidate {
  code: string;
  description: string;
  confidence: number;
  confidenceLabel: ConfidenceLabel;
  reasoning: string;
  dutyBasic: number | null;
}

export interface ILineClassification {
  status: LineClassificationStatus;
  candidates: ICandidate[];
  clarifyingQuestion: string | null;
  additionalInfo: string | null;
  approvedCode: string | null;
  approvedSource: ApprovalSource | null;
  approvedBy: Types.ObjectId | null;
  approvedAt: Date | null;
  overridden: boolean;
  classifiedAt: Date | null;
}

export interface ILineItem {
  _id: Types.ObjectId;
  description: string;
  quantity: number | null;
  unit: string | null;
  unitPrice: number | null;
  totalValue: number | null;
  countryOfOrigin: string | null;
  material: string | null;
  use: string | null;
  classification: ILineClassification;
}

export interface IInvoiceHeader {
  invoiceNumber: string | null;
  invoiceDate: string | null;
  currency: string | null;
  exporterName: string | null;
  importerName: string | null;
  incoterm: string | null;
  declaredTotalValue: number | null;
}

export interface IDocument extends MongooseDocument {
  owner: Types.ObjectId;
  originalFileName: string;
  status: DocumentStatus;
  header: IInvoiceHeader;
  lineItems: Types.DocumentArray<ILineItem>;
  createdAt: Date;
  updatedAt: Date;
}

const candidateSchema = new Schema<ICandidate>(
  {
    code: { type: String, required: true, trim: true },
    description: { type: String, required: true, trim: true },
    confidence: { type: Number, required: true, min: 0, max: 1 },
    confidenceLabel: {
      type: String,
      enum: ['high', 'medium', 'low'],
      required: true,
    },
    reasoning: { type: String, required: true, trim: true },
    dutyBasic: { type: Number, default: null },
  },
  { _id: false }
);

const lineClassificationSchema = new Schema<ILineClassification>(
  {
    status: {
      type: String,
      enum: ['pending', 'suggested', 'needs_info', 'no_match', 'approved'],
      default: 'pending',
      required: true,
    },
    candidates: { type: [candidateSchema], default: [] },
    clarifyingQuestion: { type: String, default: null },
    additionalInfo: { type: String, default: null },
    approvedCode: { type: String, default: null },
    approvedSource: {
      type: String,
      enum: ['suggested', 'manual'],
      default: null,
    },
    approvedBy: { type: Schema.Types.ObjectId, ref: 'User', default: null },
    approvedAt: { type: Date, default: null },
    overridden: { type: Boolean, default: false, required: true },
    classifiedAt: { type: Date, default: null },
  },
  { _id: false }
);

const lineItemSchema = new Schema<ILineItem>(
  {
    description: { type: String, required: true, trim: true, maxlength: 1000 },
    quantity: { type: Number, default: null },
    unit: { type: String, default: null, trim: true, maxlength: 32 },
    unitPrice: { type: Number, default: null },
    totalValue: { type: Number, default: null },
    countryOfOrigin: { type: String, default: null, trim: true, maxlength: 64 },
    material: { type: String, default: null, trim: true, maxlength: 200 },
    use: { type: String, default: null, trim: true, maxlength: 200 },
    classification: {
      type: lineClassificationSchema,
      default: () => ({
        status: 'pending',
        candidates: [],
        clarifyingQuestion: null,
        additionalInfo: null,
        approvedCode: null,
        approvedSource: null,
        approvedBy: null,
        approvedAt: null,
        overridden: false,
        classifiedAt: null,
      }),
    },
  },
  { _id: true }
);

const invoiceHeaderSchema = new Schema<IInvoiceHeader>(
  {
    invoiceNumber: { type: String, default: null, trim: true },
    invoiceDate: { type: String, default: null, trim: true },
    currency: { type: String, default: null, trim: true },
    exporterName: { type: String, default: null, trim: true },
    importerName: { type: String, default: null, trim: true },
    incoterm: { type: String, default: null, trim: true },
    declaredTotalValue: { type: Number, default: null },
  },
  { _id: false }
);

const documentSchema = new Schema<IDocument>(
  {
    owner: {
      type: Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    originalFileName: {
      type: String,
      required: true,
      trim: true,
      maxlength: 255,
    },
    status: {
      type: String,
      enum: ['extracted', 'classified', 'approved'],
      default: 'extracted',
      required: true,
    },
    header: {
      type: invoiceHeaderSchema,
      default: () => ({
        invoiceNumber: null,
        invoiceDate: null,
        currency: null,
        exporterName: null,
        importerName: null,
        incoterm: null,
        declaredTotalValue: null,
      }),
    },
    lineItems: {
      type: [lineItemSchema],
      default: [],
    },
  },
  {
    timestamps: true,
  }
);

export const DocumentModel = mongoose.model<IDocument>('Document', documentSchema);
