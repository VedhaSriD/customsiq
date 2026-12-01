'use client';

import React, { useEffect, useState } from 'react';
import { Check, Search } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { Spinner } from '@/components/ui/Spinner';
import { api } from '@/lib/api';
import { TariffCodeDto } from '@/lib/types';

interface ManualCodePickerProps {
  disabled: boolean;
  approving: boolean;
  onApproveManual: (code: string) => void;
}

export function ManualCodePicker({
  disabled,
  approving,
  onApproveManual,
}: ManualCodePickerProps) {
  const [query, setQuery] = useState('');
  const [results, setResults] = useState<TariffCodeDto[]>([]);
  const [selectedCode, setSelectedCode] = useState<string | null>(null);
  const [searching, setSearching] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const trimmed = query.trim();
    if (trimmed.length < 2) {
      setResults([]);
      setError(null);
      return;
    }

    const timer = setTimeout(async () => {
      setSearching(true);
      setError(null);
      try {
        const list = await api.searchTariff(trimmed);
        setResults(list);
      } catch (err) {
        setError(
          err instanceof Error ? err.message : 'Failed to search tariff schedule'
        );
      } finally {
        setSearching(false);
      }
    }, 300);

    return () => clearTimeout(timer);
  }, [query]);

  return (
    <div className="rounded-xl border border-sand-200 bg-sand p-4">
      <h3 className="text-sm font-bold text-espresso">
        Manual Tariff Override
      </h3>
      <p className="mt-0.5 text-xs text-espresso-700">
        Search the tariff schedule by HS digits or keyword (minimum 2 characters).
      </p>

      <div className="mt-3 flex items-center gap-2">
        <div className="relative flex-1">
          <Input
            aria-label="Search tariff codes"
            placeholder="e.g. 6205 or cotton shirt"
            value={query}
            onChange={(e) => {
              setQuery(e.target.value);
              setSelectedCode(null);
            }}
          />
        </div>
        {searching && <Spinner size="sm" />}
      </div>

      {error && (
        <p className="mt-2 text-xs font-semibold text-flare" role="alert">
          {error}
        </p>
      )}

      {results.length > 0 && (
        <ul
          className="mt-3 max-h-48 divide-y divide-sand-200 overflow-y-auto rounded-lg border border-sand-200 bg-sand-50"
          role="listbox"
          aria-label="Tariff search results"
        >
          {results.map((item) => {
            const selected = selectedCode === item.code;
            return (
              <li key={item._id}>
                <button
                  type="button"
                  role="option"
                  aria-selected={selected}
                  onClick={() => setSelectedCode(item.code)}
                  className={`flex w-full items-start justify-between gap-2 px-3 py-2 text-left text-xs transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-flare ${
                    selected
                      ? 'bg-sand-200 font-semibold text-espresso'
                      : 'hover:bg-sand'
                  }`}
                >
                  <div>
                    <span className="font-mono font-bold text-espresso">
                      {item.code}
                    </span>
                    <p className="mt-0.5 text-espresso-700">
                      {item.description}
                    </p>
                  </div>
                  {selected && (
                    <Check
                      className="mt-0.5 h-4 w-4 shrink-0 text-espresso"
                      aria-hidden="true"
                    />
                  )}
                </button>
              </li>
            );
          })}
        </ul>
      )}

      {query.trim().length >= 2 && !searching && results.length === 0 && !error && (
        <p className="mt-2 flex items-center gap-1.5 text-xs text-espresso-700">
          <Search className="h-3.5 w-3.5" aria-hidden="true" />
          No matching tariff codes found.
        </p>
      )}

      {selectedCode && (
        <div className="mt-3 flex justify-end">
          <Button
            variant="secondary"
            size="sm"
            disabled={disabled}
            loading={approving}
            onClick={() => onApproveManual(selectedCode)}
          >
            Approve manual code {selectedCode}
          </Button>
        </div>
      )}
    </div>
  );
}
