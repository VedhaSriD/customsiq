import React from 'react';
import {
  ConfidenceLabel,
  DocumentStatus,
  LineClassificationStatus,
} from '@/lib/types';

export type BadgeTone =
  | 'espresso'
  | 'sand'
  | 'sand-bordered'
  | 'flare';

interface BadgeProps {
  tone?: BadgeTone;
  children: React.ReactNode;
  className?: string;
}

const TONE_CLASSES: Record<BadgeTone, string> = {
  espresso: 'bg-espresso text-sand border border-espresso',
  sand: 'bg-sand-200 text-espresso border border-sand-200',
  'sand-bordered': 'bg-sand-200 text-espresso border border-espresso',
  flare: 'bg-flare text-sand-50 border border-flare',
};

export function Badge({
  tone = 'sand',
  children,
  className = '',
}: BadgeProps) {
  return (
    <span
      className={`inline-flex items-center gap-1 rounded-md px-2 py-0.5 text-xs font-semibold uppercase tracking-wide ${TONE_CLASSES[tone]} ${className}`}
    >
      {children}
    </span>
  );
}

export function ConfidenceBadge({
  label,
  confidence,
}: {
  label: ConfidenceLabel;
  confidence?: number;
}) {
  const toneMap: Record<ConfidenceLabel, BadgeTone> = {
    high: 'espresso',
    medium: 'sand-bordered',
    low: 'flare',
  };

  const pct =
    confidence !== undefined ? ` (${Math.round(confidence * 100)}%)` : '';

  return (
    <Badge tone={toneMap[label]}>
      {label}
      {pct}
    </Badge>
  );
}

export function StatusBadge({
  status,
}: {
  status: DocumentStatus | LineClassificationStatus | 'error';
}) {
  const toneMap: Record<string, BadgeTone> = {
    approved: 'espresso',
    classified: 'sand-bordered',
    suggested: 'sand-bordered',
    extracted: 'sand',
    pending: 'sand',
    needs_info: 'flare',
    no_match: 'flare',
    error: 'flare',
  };

  const labelMap: Record<string, string> = {
    approved: 'Approved',
    classified: 'Classified',
    suggested: 'Suggested',
    extracted: 'Extracted',
    pending: 'Pending',
    needs_info: 'Needs info',
    no_match: 'No match',
    error: 'Error',
  };

  return (
    <Badge tone={toneMap[status] ?? 'sand'}>
      {labelMap[status] ?? status}
    </Badge>
  );
}
