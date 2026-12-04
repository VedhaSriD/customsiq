import { Types } from 'mongoose';
import Papa from 'papaparse';
import { ICandidate } from '../models/Document.model';
import { ApiError } from '../utils/ApiError';
import { LLM_CONCURRENCY, classifySku, runWithConcurrency } from './classification.service';

export interface ParsedBatchRow {
  sku: string;
  description: string;
  material: string | null;
  use: string | null;
}

export interface BatchRowResult {
  sku: string;
  description: string;
  status: 'suggested' | 'needs_info' | 'no_match' | 'error';
  topCandidate: ICandidate | null;
  candidates: ICandidate[];
  clarifyingQuestion: string | null;
  error: string | null;
}

const MAX_BATCH_ROWS = 50;

export function parseBatchCsv(csvText: string): ParsedBatchRow[] {
  const cleanedText = csvText.replace(/^\uFEFF/, '');
  const parsed = Papa.parse<Record<string, unknown>>(cleanedText, {
    header: true,
    skipEmptyLines: 'greedy',
    transformHeader: (header) => header.trim().toLowerCase(),
  });

  const fields = parsed.meta.fields ?? [];
  if (!fields.includes('sku') || !fields.includes('description')) {
    throw new ApiError(
      400,
      'INVALID_CSV_COLUMNS',
      'CSV must include "sku" and "description" columns'
    );
  }

  const nonEmptyRows = parsed.data.filter((row) =>
    Object.values(row).some(
      (val) => typeof val === 'string' && val.trim().length > 0
    )
  );

  if (nonEmptyRows.length === 0) {
    throw new ApiError(
      400,
      'EMPTY_CSV',
      'CSV contains no data rows to classify'
    );
  }

  if (nonEmptyRows.length > MAX_BATCH_ROWS) {
    throw new ApiError(
      400,
      'BATCH_LIMIT_EXCEEDED',
      `Batch CSV cannot exceed ${MAX_BATCH_ROWS} rows (received ${nonEmptyRows.length})`
    );
  }

  return nonEmptyRows.map((row) => {
    const sku = String(row.sku ?? '').trim();
    const description = String(row.description ?? '').trim();
    const materialRaw = String(row.material ?? '').trim();
    const useRaw = String(row.use ?? '').trim();

    return {
      sku,
      description,
      material: materialRaw.length > 0 ? materialRaw : null,
      use: useRaw.length > 0 ? useRaw : null,
    };
  });
}

export async function classifyBatchCsv(
  userId: Types.ObjectId | string,
  csvBuffer: Buffer
): Promise<{ rows: BatchRowResult[] }> {
  const rows = parseBatchCsv(csvBuffer.toString('utf8'));

  const results = await runWithConcurrency(rows, LLM_CONCURRENCY, async (row) => {
    if (!row.sku || !row.description) {
      return {
        sku: row.sku || '(missing)',
        description: row.description,
        status: 'error' as const,
        topCandidate: null,
        candidates: [],
        clarifyingQuestion: null,
        error: 'Both sku and description are required for each row',
      };
    }

    try {
      const result = await classifySku({
        userId,
        documentId: null,
        itemId: null,
        description: row.description,
        material: row.material,
        use: row.use,
      });

      return {
        sku: row.sku,
        description: row.description,
        status: result.status,
        topCandidate: result.candidates[0] ?? null,
        candidates: result.candidates,
        clarifyingQuestion: result.clarifyingQuestion,
        error: null,
      };
    } catch (err) {
      const message =
        err instanceof Error ? err.message : 'Failed to classify row';
      return {
        sku: row.sku,
        description: row.description,
        status: 'error' as const,
        topCandidate: null,
        candidates: [],
        clarifyingQuestion: null,
        error: message,
      };
    }
  });

  return { rows: results };
}
