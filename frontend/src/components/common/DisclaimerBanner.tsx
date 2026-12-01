'use client';

import React, { useEffect, useState } from 'react';
import { AlertTriangle, ShieldAlert } from 'lucide-react';
import { api } from '@/lib/api';
import { TariffMetaDto } from '@/lib/types';

export function DisclaimerBanner() {
  const [meta, setMeta] = useState<TariffMetaDto | null>(null);

  useEffect(() => {
    let active = true;
    api
      .getTariffMeta()
      .then((res) => {
        if (active) setMeta(res);
      })
      .catch(() => {
        // Non-blocking metadata banner
      });
    return () => {
      active = false;
    };
  }, []);

  const hasSampleSource = Boolean(
    meta?.sources.some((s) => s.toUpperCase().includes('SAMPLE'))
  );

  return (
    <div
      className="mb-5 rounded-xl border border-sand-200 bg-sand-50 px-4 py-3 text-sm text-espresso"
      role="note"
      aria-label="Customs classification disclaimer"
    >
      <div className="flex flex-wrap items-start gap-2.5">
        <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0 text-espresso" aria-hidden="true" />
        <div className="space-y-1">
          <p className="font-medium text-espresso">
            Suggestions only. You remain responsible for declared HS codes.
          </p>
          {meta && (
            <p className="text-xs text-espresso-700">
              Active tariff schedule: {meta.count} codes loaded
              {meta.sources.length > 0
                ? ` (${meta.sources.join(', ')})`
                : ' (none loaded)'}
              .
            </p>
          )}
          {hasSampleSource && (
            <p className="inline-flex items-center gap-1.5 rounded-md bg-flare px-2.5 py-1 text-xs font-semibold text-sand-50">
              <AlertTriangle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              Sample tariff dataset loaded. Load official ITC-HS tariff data before operational use.
            </p>
          )}
        </div>
      </div>
    </div>
  );
}
