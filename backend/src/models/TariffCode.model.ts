import mongoose, { Schema, Document as MongooseDocument } from 'mongoose';

export interface ITariffCode extends MongooseDocument {
  code: string;
  description: string;
  chapter: string;
  heading: string;
  dutyBasic: number | null;
  unit: string | null;
  country: string;
  source: string;
  createdAt: Date;
  updatedAt: Date;
}

const tariffCodeSchema = new Schema<ITariffCode>(
  {
    code: {
      type: String,
      required: true,
      unique: true,
      match: /^\d+$/,
      trim: true,
      index: true,
    },
    description: {
      type: String,
      required: true,
      trim: true,
    },
    chapter: {
      type: String,
      required: true,
      trim: true,
    },
    heading: {
      type: String,
      required: true,
      trim: true,
    },
    dutyBasic: {
      type: Number,
      default: null,
    },
    unit: {
      type: String,
      default: null,
      trim: true,
    },
    country: {
      type: String,
      default: 'IN',
      required: true,
      trim: true,
    },
    source: {
      type: String,
      required: true,
      trim: true,
    },
  },
  {
    timestamps: true,
  }
);

tariffCodeSchema.index(
  { description: 'text' },
  { weights: { description: 10 }, name: 'tariff_description_text' }
);

export const TariffCode = mongoose.model<ITariffCode>('TariffCode', tariffCodeSchema);
