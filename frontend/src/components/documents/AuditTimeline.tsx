'use client';

import React from 'react';
import { History } from 'lucide-react';
import { Card } from '@/components/ui/Card';
import { formatDateTime } from '@/lib/format';
import { AuditLogDto } from '@/lib/types';

interface AuditTimelineProps {
  entries: AuditLogDto[];
}

const ACTION_LABELS: Record<string, string> = {
  DOCUMENT_CREATED: 'Document extracted and created',
  ITEMS_EDITED: 'Invoice header or line items saved',
  ITEM_CLASSIFIED: 'Line item classified',
  ITEM_APPROVED: 'HS code approved by reviewer',
  ITEM_RESET: 'Classification reset after item edit',
  EXPORTED: 'Pre-declaration draft exported',
  SKU_CLASSIFIED: 'SKU classification metered',
};

export function AuditTimeline({ entries }: AuditTimelineProps) {
  return (
    <Card className="p-5">
      <div className="mb-4 flex items-center gap-2">
        <History className="h-4 w-4 text-espresso" aria-hidden="true" />
        <h2 className="text-lg font-bold text-espresso">Audit Trail</h2>
      </div>

      {entries.length === 0 ? (
        <p className="text-xs text-espresso-700">No audit events recorded yet.</p>
      ) : (
        <ol className="space-y-3 border-l-2 border-sand-200 pl-4">
          {entries.map((entry) => {
            const label = ACTION_LABELS[entry.action] ?? entry.action;
            const metaSummary = Object.entries(entry.meta ?? {})
              .map(([k, v]) => `${k}: ${String(v)}`)
              .join(' | ');

            return (
              <li key={entry._id} className="relative text-xs">
                <span
                  className="absolute -left-[21px] top-1 h-2.5 w-2.5 rounded-full bg-espresso"
                  aria-hidden="true"
                />
                <div className="flex flex-wrap items-baseline justify-between gap-2">
                  <span className="font-semibold text-espresso">{label}</span>
                  <span className="text-espresso-700">
                    {formatDateTime(entry.createdAt)}
                  </span>
                </div>
                {metaSummary && (
                  <p className="mt-0.5 font-mono text-[11px] text-espresso-700">
                    {metaSummary}
                  </p>
                )}
              </li>
            );
          })}
        </ol>
      )}
    </Card>
  );
}
