import mongoose, { Schema, Types, Document as MongooseDocument } from 'mongoose';

export type AuditAction =
  | 'DOCUMENT_CREATED'
  | 'ITEMS_EDITED'
  | 'ITEM_CLASSIFIED'
  | 'ITEM_APPROVED'
  | 'ITEM_RESET'
  | 'EXPORTED'
  | 'SKU_CLASSIFIED'
  | 'ADMIN_USER_UPDATED'
  | 'ADMIN_USER_DELETED'
  | 'ADMIN_DOCUMENT_DELETED'
  | 'ADMIN_TARIFF_UPDATED';

export interface IAuditLog extends MongooseDocument {
  document: Types.ObjectId | null;
  user: Types.ObjectId;
  action: AuditAction;
  itemId: Types.ObjectId | null;
  meta: Record<string, unknown>;
  createdAt: Date;
  updatedAt: Date;
}

const auditLogSchema = new Schema<IAuditLog>(
  {
    document: {
      type: Schema.Types.ObjectId,
      ref: 'Document',
      default: null,
      index: true,
    },
    user: {
      type: Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    action: {
      type: String,
      enum: [
        'DOCUMENT_CREATED',
        'ITEMS_EDITED',
        'ITEM_CLASSIFIED',
        'ITEM_APPROVED',
        'ITEM_RESET',
        'EXPORTED',
        'SKU_CLASSIFIED',
        'ADMIN_USER_UPDATED',
        'ADMIN_USER_DELETED',
        'ADMIN_DOCUMENT_DELETED',
        'ADMIN_TARIFF_UPDATED',
      ],
      required: true,
    },
    itemId: {
      type: Schema.Types.ObjectId,
      default: null,
    },
    meta: {
      type: Schema.Types.Mixed,
      default: {},
    },
  },
  {
    timestamps: true,
  }
);

auditLogSchema.index({ user: 1, action: 1, createdAt: -1 });

export const AuditLog = mongoose.model<IAuditLog>('AuditLog', auditLogSchema);
