'use client';

import React from 'react';
import { Card } from '@/components/ui/Card';
import { Input } from '@/components/ui/Input';
import { formatMoney } from '@/lib/format';
import { InvoiceHeaderDto } from '@/lib/types';

interface InvoiceHeaderFormProps {
  header: InvoiceHeaderDto;
  onChange: (next: InvoiceHeaderDto) => void;
}

export function InvoiceHeaderForm({
  header,
  onChange,
}: InvoiceHeaderFormProps) {
  const updateStr = (
    field: Exclude<keyof InvoiceHeaderDto, 'declaredTotalValue'>,
    value: string
  ) => {
    onChange({
      ...header,
      [field]: value === '' ? null : value,
    });
  };

  return (
    <Card className="p-5">
      <h2 className="mb-4 text-lg font-bold text-espresso">Invoice Header</h2>
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Input
          label="Invoice Number"
          value={header.invoiceNumber ?? ''}
          onChange={(e) => updateStr('invoiceNumber', e.target.value)}
          placeholder="e.g. INV-2026-001"
        />
        <Input
          label="Invoice Date"
          value={header.invoiceDate ?? ''}
          onChange={(e) => updateStr('invoiceDate', e.target.value)}
          placeholder="YYYY-MM-DD"
        />
        <Input
          label="Currency"
          value={header.currency ?? ''}
          onChange={(e) => updateStr('currency', e.target.value)}
          placeholder="e.g. USD, INR"
        />
        <Input
          label="Incoterm"
          value={header.incoterm ?? ''}
          onChange={(e) => updateStr('incoterm', e.target.value)}
          placeholder="e.g. CIF, FOB"
        />
        <Input
          label="Exporter Name"
          value={header.exporterName ?? ''}
          onChange={(e) => updateStr('exporterName', e.target.value)}
          placeholder="Exporter legal name"
        />
        <Input
          label="Importer Name"
          value={header.importerName ?? ''}
          onChange={(e) => updateStr('importerName', e.target.value)}
          placeholder="Importer legal name"
        />
        <div>
          <Input
            label="Declared Total Value"
            type="number"
            step="any"
            value={
              header.declaredTotalValue === null ||
              header.declaredTotalValue === undefined
                ? ''
                : String(header.declaredTotalValue)
            }
            onChange={(e) => {
              const raw = e.target.value;
              onChange({
                ...header,
                declaredTotalValue: raw === '' ? null : Number(raw),
              });
            }}
            placeholder="0.00"
          />
          {header.declaredTotalValue !== null &&
            header.declaredTotalValue !== undefined && (
              <p className="mt-1 text-xs text-espresso-700">
                Formatted: {formatMoney(header.declaredTotalValue, header.currency)}
              </p>
            )}
        </div>
      </div>
    </Card>
  );
}
