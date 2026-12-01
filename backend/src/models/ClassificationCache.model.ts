import mongoose, { Schema, Document as MongooseDocument } from 'mongoose';

export interface IClassificationCache extends MongooseDocument {
  key: string;
  provider: string;
  result: Record<string, unknown>;
  createdAt: Date;
  updatedAt: Date;
}

const classificationCacheSchema = new Schema<IClassificationCache>(
  {
    key: {
      type: String,
      required: true,
      unique: true,
      trim: true,
    },
    provider: {
      type: String,
      required: true,
      trim: true,
    },
    result: {
      type: Schema.Types.Mixed,
      required: true,
    },
    createdAt: {
      type: Date,
      default: Date.now,
      expires: 60 * 60 * 24 * 30, // 30 days TTL
    },
  },
  {
    timestamps: true,
  }
);

export const ClassificationCache = mongoose.model<IClassificationCache>(
  'ClassificationCache',
  classificationCacheSchema
);
