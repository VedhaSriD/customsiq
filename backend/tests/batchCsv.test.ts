import { describe, expect, it } from 'vitest';
import { parseBatchCsv } from '../src/services/batch.service';
import { ApiError } from '../src/utils/ApiError';

describe('parseBatchCsv', () => {
  it('handles case-insensitive and whitespace-padded headers and skips empty lines', () => {
    const csv = [
      ' SKU ,  Description , Material ,  USE ',
      'SKU-001,Cotton T-shirt,Cotton,Apparel',
      '',
      '   ',
      'SKU-002,Steel pot,,Kitchenware',
    ].join('\n');

    const rows = parseBatchCsv(csv);

    expect(rows).toEqual([
      {
        sku: 'SKU-001',
        description: 'Cotton T-shirt',
        material: 'Cotton',
        use: 'Apparel',
      },
      {
        sku: 'SKU-002',
        description: 'Steel pot',
        material: null,
        use: 'Kitchenware',
      },
    ]);
  });

  it('throws 400 ApiError when required columns are missing', () => {
    const csv = 'sku,material\nSKU-001,Cotton\n';
    expect(() => parseBatchCsv(csv)).toThrow(ApiError);
    try {
      parseBatchCsv(csv);
    } catch (err) {
      expect(err).toBeInstanceOf(ApiError);
      expect((err as ApiError).statusCode).toBe(400);
      expect((err as ApiError).code).toBe('INVALID_CSV_COLUMNS');
    }
  });

  it('rejects CSV files with more than 50 data rows', () => {
    const header = 'sku,description';
    const dataRows = Array.from(
      { length: 51 },
      (_, idx) => `SKU-${idx + 1},Sample item ${idx + 1}`
    );
    const csv = [header, ...dataRows].join('\n');

    expect(() => parseBatchCsv(csv)).toThrow(ApiError);
    try {
      parseBatchCsv(csv);
    } catch (err) {
      expect(err).toBeInstanceOf(ApiError);
      expect((err as ApiError).statusCode).toBe(400);
      expect((err as ApiError).code).toBe('BATCH_LIMIT_EXCEEDED');
    }
  });

  it('rejects empty CSV with no data rows', () => {
    const csv = 'sku,description\n\n';
    expect(() => parseBatchCsv(csv)).toThrow(ApiError);
  });
});
