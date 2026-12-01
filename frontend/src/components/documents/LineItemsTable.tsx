'use client';

import React from 'react';
import { Check, Plus, Sparkles, Trash2 } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { StatusBadge } from '@/components/ui/Badge';
import { Card } from '@/components/ui/Card';
import { EditableLineItemInput, LineItemDto } from '@/lib/types';

export interface EditableLineRow extends EditableLineItemInput {
  clientKey: string;
  classification?: LineItemDto['classification'];
}

interface LineItemsTableProps {
  rows: EditableLineRow[];
  selectedKey: string | null;
  hasUnsavedChanges: boolean;
  classifyingKey: string | null;
  onSelectRow: (clientKey: string) => void;
  onChangeRow: (clientKey: string, next: EditableLineRow) => void;
  onAddRow: () => void;
  onDeleteRow: (clientKey: string) => void;
  onClassifyRow: (itemId: string, clientKey: string) => void;
}

function parseNullableNumber(raw: string): number | null {
  if (raw.trim() === '') return null;
  const n = Number(raw);
  return Number.isFinite(n) ? n : null;
}

export function LineItemsTable({
  rows,
  selectedKey,
  hasUnsavedChanges,
  classifyingKey,
  onSelectRow,
  onChangeRow,
  onAddRow,
  onDeleteRow,
  onClassifyRow,
}: LineItemsTableProps) {
  return (
    <Card className="overflow-hidden">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-sand-200 px-5 py-4">
        <div>
          <h2 className="text-lg font-bold text-espresso">Line Items</h2>
          <p className="text-xs text-espresso-700">
            Select a row to inspect HS code candidates and approve a classification.
          </p>
        </div>
        <Button variant="ghost" size="sm" onClick={onAddRow}>
          <Plus className="h-4 w-4" aria-hidden="true" />
          Add row
        </Button>
      </div>

      <div className="overflow-x-auto">
        <table className="w-full min-w-[960px] border-collapse text-left text-sm">
          <thead className="bg-espresso text-xs uppercase tracking-wider text-sand">
            <tr>
              <th scope="col" className="px-3 py-2.5 font-semibold">
                Description
              </th>
              <th scope="col" className="w-20 px-2 py-2.5 font-semibold">
                Qty
              </th>
              <th scope="col" className="w-20 px-2 py-2.5 font-semibold">
                Unit
              </th>
              <th scope="col" className="w-24 px-2 py-2.5 font-semibold">
                Unit Price
              </th>
              <th scope="col" className="w-24 px-2 py-2.5 font-semibold">
                Total
              </th>
              <th scope="col" className="w-20 px-2 py-2.5 font-semibold">
                Origin
              </th>
              <th scope="col" className="w-32 px-2 py-2.5 font-semibold">
                Material
              </th>
              <th scope="col" className="w-32 px-2 py-2.5 font-semibold">
                Use
              </th>
              <th scope="col" className="w-32 px-2 py-2.5 font-semibold">
                Status / Code
              </th>
              <th scope="col" className="w-36 px-3 py-2.5 font-semibold text-right">
                Actions
              </th>
            </tr>
          </thead>
          <tbody className="divide-y divide-sand-200 bg-sand-50">
            {rows.map((row) => {
              const isSelected = row.clientKey === selectedKey;
              const status = row.classification?.status ?? 'pending';
              const approvedCode = row.classification?.approvedCode;
              const canClassify = Boolean(row._id) && !hasUnsavedChanges;

              return (
                <tr
                  key={row.clientKey}
                  onClick={() => onSelectRow(row.clientKey)}
                  className={`cursor-pointer transition-colors ${
                    isSelected ? 'bg-sand-200/60' : 'hover:bg-sand/60'
                  }`}
                >
                  <td className="px-3 py-2">
                    <input
                      type="text"
                      aria-label="Item description"
                      value={row.description}
                      onClick={(e) => e.stopPropagation()}
                      onChange={(e) =>
                        onChangeRow(row.clientKey, {
                          ...row,
                          description: e.target.value,
                        })
                      }
                      className="w-full min-w-[200px] rounded border border-sand-200 bg-sand-50 px-2 py-1 text-xs text-espresso focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-flare"
                    />
                  </td>
                  <td className="px-2 py-2">
                    <input
                      type="number"
                      step="any"
                      aria-label="Quantity"
                      value={row.quantity ?? ''}
                      onClick={(e) => e.stopPropagation()}
                      onChange={(e) =>
                        onChangeRow(row.clientKey, {
                          ...row,
                          quantity: parseNullableNumber(e.target.value),
                        })
                      }
                      className="w-full rounded border border-sand-200 bg-sand-50 px-2 py-1 text-xs text-espresso focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-flare"
                    />
                  </td>
                  <td className="px-2 py-2">
                    <input
                      type="text"
                      aria-label="Unit"
                      value={row.unit ?? ''}
                      onClick={(e) => e.stopPropagation()}
                      onChange={(e) =>
                        onChangeRow(row.clientKey, {
                          ...row,
                          unit: e.target.value === '' ? null : e.target.value,
                        })
                      }
                      className="w-full rounded border border-sand-200 bg-sand-50 px-2 py-1 text-xs text-espresso focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-flare"
                    />
                  </td>
                  <td className="px-2 py-2">
                    <input
                      type="number"
                      step="any"
                      aria-label="Unit price"
                      value={row.unitPrice ?? ''}
                      onClick={(e) => e.stopPropagation()}
                      onChange={(e) =>
                        onChangeRow(row.clientKey, {
                          ...row,
                          unitPrice: parseNullableNumber(e.target.value),
                        })
                      }
                      className="w-full rounded border border-sand-200 bg-sand-50 px-2 py-1 text-xs text-espresso focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-flare"
                    />
                  </td>
                  <td className="px-2 py-2">
                    <input
                      type="number"
                      step="any"
                      aria-label="Total value"
                      value={row.totalValue ?? ''}
                      onClick={(e) => e.stopPropagation()}
                      onChange={(e) =>
                        onChangeRow(row.clientKey, {
                          ...row,
                          totalValue: parseNullableNumber(e.target.value),
                        })
                      }
                      className="w-full rounded border border-sand-200 bg-sand-50 px-2 py-1 text-xs text-espresso focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-flare"
                    />
                  </td>
                  <td className="px-2 py-2">
                    <input
                      type="text"
                      aria-label="Country of origin"
                      value={row.countryOfOrigin ?? ''}
                      onClick={(e) => e.stopPropagation()}
                      onChange={(e) =>
                        onChangeRow(row.clientKey, {
                          ...row,
                          countryOfOrigin:
                            e.target.value === '' ? null : e.target.value,
                        })
                      }
                      className="w-full rounded border border-sand-200 bg-sand-50 px-2 py-1 text-xs text-espresso focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-flare"
                    />
                  </td>
                  <td className="px-2 py-2">
                    <input
                      type="text"
                      aria-label="Material"
                      value={row.material ?? ''}
                      onClick={(e) => e.stopPropagation()}
                      onChange={(e) =>
                        onChangeRow(row.clientKey, {
                          ...row,
                          material:
                            e.target.value === '' ? null : e.target.value,
                        })
                      }
                      className="w-full rounded border border-sand-200 bg-sand-50 px-2 py-1 text-xs text-espresso focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-flare"
                    />
                  </td>
                  <td className="px-2 py-2">
                    <input
                      type="text"
                      aria-label="Intended use"
                      value={row.use ?? ''}
                      onClick={(e) => e.stopPropagation()}
                      onChange={(e) =>
                        onChangeRow(row.clientKey, {
                          ...row,
                          use: e.target.value === '' ? null : e.target.value,
                        })
                      }
                      className="w-full rounded border border-sand-200 bg-sand-50 px-2 py-1 text-xs text-espresso focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-flare"
                    />
                  </td>
                  <td className="px-2 py-2">
                    <div className="flex flex-col items-start gap-1">
                      <StatusBadge status={status} />
                      {approvedCode && (
                        <span className="inline-flex items-center gap-1 font-mono text-xs font-bold text-espresso">
                          <Check className="h-3.5 w-3.5" aria-hidden="true" />
                          {approvedCode}
                        </span>
                      )}
                    </div>
                  </td>
                  <td className="px-3 py-2 text-right">
                    <div
                      className="inline-flex items-center gap-1.5"
                      onClick={(e) => e.stopPropagation()}
                    >
                      <Button
                        variant="secondary"
                        size="sm"
                        disabled={!canClassify}
                        loading={classifyingKey === row.clientKey}
                        title={
                          hasUnsavedChanges
                            ? 'Save changes before classifying'
                            : 'Classify this line item'
                        }
                        onClick={() => {
                          onSelectRow(row.clientKey);
                          if (row._id) {
                            onClassifyRow(row._id, row.clientKey);
                          }
                        }}
                      >
                        <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
                        Classify
                      </Button>
                      <button
                        type="button"
                        disabled={rows.length <= 1}
                        aria-label="Delete row"
                        onClick={() => onDeleteRow(row.clientKey)}
                        className="rounded-md p-1.5 text-espresso-700 hover:bg-sand-200 hover:text-flare disabled:cursor-not-allowed disabled:opacity-40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-flare"
                      >
                        <Trash2 className="h-4 w-4" aria-hidden="true" />
                      </button>
                    </div>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </Card>
  );
}
