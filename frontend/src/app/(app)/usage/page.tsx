'use client';

import React, { useEffect, useState } from 'react';
import { BarChart3 } from 'lucide-react';
import { Card } from '@/components/ui/Card';
import { Input } from '@/components/ui/Input';
import { Spinner } from '@/components/ui/Spinner';
import { api, ApiClientError } from '@/lib/api';
import { formatCurrencyUsd } from '@/lib/format';
import { UsageSummaryDto } from '@/lib/types';

function currentUtcMonth(): string {
  const now = new Date();
  const y = now.getUTCFullYear();
  const m = String(now.getUTCMonth() + 1).padStart(2, '0');
  return `${y}-${m}`;
}

export default function UsagePage() {
  const [month, setMonth] = useState<string>(currentUtcMonth);
  const [summary, setSummary] = useState<UsageSummaryDto | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError(null);

    api
      .getUsageSummary(month)
      .then((res) => {
        if (active) setSummary(res);
      })
      .catch((err) => {
        if (!active) return;
        setError(
          err instanceof ApiClientError
            ? err.message
            : 'Failed to load usage summary'
        );
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [month]);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-espresso">Usage Summary</h1>
          <p className="mt-1 text-sm text-espresso-700">
            Metered per classified SKU (including invoice items, batch rows, and cache hits) by UTC month.
          </p>
        </div>

        <div className="w-48">
          <Input
            label="UTC Month"
            type="month"
            value={month}
            onChange={(e) => {
              if (e.target.value) setMonth(e.target.value);
            }}
          />
        </div>
      </div>

      {error && (
        <div
          className="rounded-xl bg-flare px-4 py-3 text-sm font-semibold text-sand-50"
          role="alert"
        >
          {error}
        </div>
      )}

      {loading ? (
        <Card className="flex items-center justify-center p-10">
          <Spinner size="md" />
        </Card>
      ) : summary ? (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
          <Card className="p-5">
            <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wide text-espresso-700">
              <BarChart3 className="h-4 w-4" aria-hidden="true" />
              SKUs Classified ({summary.month})
            </div>
            <p className="mt-3 font-serif text-3xl font-bold text-espresso">
              {summary.skuCount}
            </p>
          </Card>

          <Card className="p-5">
            <p className="text-xs font-semibold uppercase tracking-wide text-espresso-700">
              Price Per SKU
            </p>
            <p className="mt-3 font-serif text-3xl font-bold text-espresso">
              {formatCurrencyUsd(summary.pricePerSkuUsd)}
            </p>
          </Card>

          <Card className="p-5">
            <p className="text-xs font-semibold uppercase tracking-wide text-espresso-700">
              Estimated Monthly Cost
            </p>
            <p className="mt-3 font-serif text-3xl font-bold text-espresso">
              {formatCurrencyUsd(summary.estimatedCostUsd)}
            </p>
          </Card>
        </div>
      ) : null}
    </div>
  );
}
