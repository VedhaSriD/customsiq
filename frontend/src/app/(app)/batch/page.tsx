'use client';

import React, { useState } from 'react';
import { Download, FileSpreadsheet, Upload } from 'lucide-react';
import { ConfidenceBadge, StatusBadge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { api, ApiClientError } from '@/lib/api';
import { BatchRowResultDto } from '@/lib/types';

function escapeCsvCell(value: string): string {
  if (/[",\n\r]/.test(value)) {
    return `"${value.replace(/"/g, '""')}"`;
  }
  return value;
}

export default function BatchPage() {
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [rows, setRows] = useState<BatchRowResultDto[]>([]);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleDownloadTemplate = () => {
    const template = [
      'sku,description,material,use',
      'SKU-101,"Men\'s woven cotton casual shirts",cotton,apparel',
      'SKU-102,"Stainless steel kitchen cooking pots and pans",stainless steel,kitchenware',
      'SKU-103,"Lithium-ion rechargeable battery packs",lithium-ion,portable electronics',
    ].join('\n');

    const blob = new Blob([template], { type: 'text/csv;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'customsiq_batch_template.csv';
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  };

  const handleDownloadResults = () => {
    if (rows.length === 0) return;
    const header =
      'sku,description,status,top_code,confidence,confidence_label,clarifying_question,error';
    const lines = rows.map((r) =>
      [
        escapeCsvCell(r.sku),
        escapeCsvCell(r.description),
        escapeCsvCell(r.status),
        escapeCsvCell(r.topCandidate?.code ?? ''),
        escapeCsvCell(
          r.topCandidate ? String(r.topCandidate.confidence) : ''
        ),
        escapeCsvCell(r.topCandidate?.confidenceLabel ?? ''),
        escapeCsvCell(r.clarifyingQuestion ?? ''),
        escapeCsvCell(r.error ?? ''),
      ].join(',')
    );

    const csv = [header, ...lines].join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'customsiq_batch_results.csv';
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedFile) {
      setError('Please select a CSV file first.');
      return;
    }

    if (selectedFile.size > 1024 * 1024) {
      setError('CSV file exceeds the 1 MB maximum size.');
      return;
    }

    setSubmitting(true);
    setError(null);
    try {
      const result = await api.classifyBatch(selectedFile);
      setRows(result.rows);
    } catch (err) {
      setError(
        err instanceof ApiClientError
          ? err.message
          : 'Batch classification failed'
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-espresso">
            CSV Batch Classification
          </h1>
          <p className="mt-1 text-sm text-espresso-700">
            Classify up to 50 SKUs in one upload. Required columns: sku, description. Optional: material, use.
          </p>
        </div>

        <Button variant="secondary" onClick={handleDownloadTemplate}>
          <Download className="h-4 w-4" aria-hidden="true" />
          Download CSV template
        </Button>
      </div>

      <Card className="p-5">
        <form
          onSubmit={handleSubmit}
          className="flex flex-col gap-4 sm:flex-row sm:items-end"
        >
          <div className="flex-1">
            <label
              htmlFor="batch-csv-input"
              className="mb-1.5 block text-sm font-medium text-espresso"
            >
              Upload SKU CSV (max 1 MB, max 50 rows)
            </label>
            <input
              id="batch-csv-input"
              type="file"
              accept=".csv,text/csv,application/vnd.ms-excel,text/plain"
              onChange={(e) => {
                setSelectedFile(e.target.files?.[0] ?? null);
                setError(null);
              }}
              className="block w-full rounded-lg border border-sand-200 bg-sand-50 px-3 py-2 text-sm text-espresso file:mr-3 file:rounded-md file:border-0 file:bg-espresso file:px-3 file:py-1.5 file:text-xs file:font-semibold file:text-sand-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-flare"
            />
          </div>

          <Button
            type="submit"
            variant="primary"
            loading={submitting}
            disabled={!selectedFile}
          >
            <Upload className="h-4 w-4" aria-hidden="true" />
            Run batch classification
          </Button>
        </form>

        {error && (
          <p className="mt-3 text-xs font-semibold text-flare" role="alert">
            {error}
          </p>
        )}
      </Card>

      {rows.length > 0 && (
        <Card className="overflow-hidden">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-sand-200 px-5 py-4">
            <div className="flex items-center gap-2">
              <FileSpreadsheet
                className="h-4 w-4 text-espresso"
                aria-hidden="true"
              />
              <h2 className="text-lg font-bold text-espresso">
                Results ({rows.length} SKUs)
              </h2>
            </div>

            <Button
              variant="secondary"
              size="sm"
              onClick={handleDownloadResults}
            >
              <Download className="h-4 w-4" aria-hidden="true" />
              Download results CSV
            </Button>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full min-w-[760px] border-collapse text-left text-sm">
              <thead className="bg-espresso text-xs uppercase tracking-wider text-sand">
                <tr>
                  <th scope="col" className="px-4 py-3 font-semibold">
                    SKU
                  </th>
                  <th scope="col" className="px-4 py-3 font-semibold">
                    Description
                  </th>
                  <th scope="col" className="px-4 py-3 font-semibold">
                    Top Code
                  </th>
                  <th scope="col" className="px-4 py-3 font-semibold">
                    Confidence
                  </th>
                  <th scope="col" className="px-4 py-3 font-semibold">
                    Status
                  </th>
                  <th scope="col" className="px-4 py-3 font-semibold">
                    Clarifying Question / Error
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-sand-200 bg-sand-50">
                {rows.map((row, idx) => (
                  <tr key={`${row.sku}-${idx}`} className="hover:bg-sand/60">
                    <td className="px-4 py-3 font-mono text-xs font-bold text-espresso">
                      {row.sku}
                    </td>
                    <td className="px-4 py-3 text-xs text-espresso">
                      {row.description}
                    </td>
                    <td className="px-4 py-3 font-mono text-xs font-bold text-espresso">
                      {row.topCandidate?.code ?? '-'}
                    </td>
                    <td className="px-4 py-3">
                      {row.topCandidate ? (
                        <ConfidenceBadge
                          label={row.topCandidate.confidenceLabel}
                          confidence={row.topCandidate.confidence}
                        />
                      ) : (
                        <span className="text-xs text-espresso-700">-</span>
                      )}
                    </td>
                    <td className="px-4 py-3">
                      <StatusBadge status={row.status} />
                    </td>
                    <td className="px-4 py-3 text-xs text-espresso-700">
                      {row.error ?? row.clarifyingQuestion ?? '-'}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
      )}
    </div>
  );
}
