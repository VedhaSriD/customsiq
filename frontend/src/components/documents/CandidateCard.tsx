'use client';

import React from 'react';
import { Check } from 'lucide-react';
import { ConfidenceBadge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { CandidateDto } from '@/lib/types';

interface CandidateCardProps {
  candidate: CandidateDto;
  rank: number;
  isApprovedCode: boolean;
  approving: boolean;
  disabled: boolean;
  onApprove: (code: string) => void;
}

export function CandidateCard({
  candidate,
  rank,
  isApprovedCode,
  approving,
  disabled,
  onApprove,
}: CandidateCardProps) {
  return (
    <div
      className={`rounded-xl border p-4 transition-colors ${
        isApprovedCode
          ? 'border-espresso bg-sand-200/50'
          : 'border-sand-200 bg-sand-50'
      }`}
    >
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <span className="text-xs font-semibold uppercase tracking-wide text-espresso-700">
            Candidate #{rank}
          </span>
          <p className="font-mono text-lg font-bold text-espresso">
            {candidate.code}
          </p>
        </div>
        <ConfidenceBadge
          label={candidate.confidenceLabel}
          confidence={candidate.confidence}
        />
      </div>

      <p className="mt-2 text-sm font-medium text-espresso">
        {candidate.description}
      </p>

      <p className="mt-2 text-xs leading-relaxed text-espresso-700">
        {candidate.reasoning}
      </p>

      {candidate.dutyBasic !== null && (
        <p className="mt-2 text-xs font-semibold text-espresso">
          Basic Customs Duty: {candidate.dutyBasic}%
        </p>
      )}

      <div className="mt-3 flex items-center justify-end">
        {isApprovedCode ? (
          <span className="inline-flex items-center gap-1.5 rounded-lg bg-espresso px-3 py-1.5 text-xs font-semibold text-sand">
            <Check className="h-3.5 w-3.5" aria-hidden="true" />
            Approved code
          </span>
        ) : (
          <Button
            variant="primary"
            size="sm"
            loading={approving}
            disabled={disabled}
            onClick={() => onApprove(candidate.code)}
          >
            Approve this code
          </Button>
        )}
      </div>
    </div>
  );
}
