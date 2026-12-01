'use client';

import React, { useEffect, useState } from 'react';
import { Check, HelpCircle, Sparkles } from 'lucide-react';
import { StatusBadge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { Input } from '@/components/ui/Input';
import { ApprovalSource, LineItemDto } from '@/lib/types';
import { CandidateCard } from './CandidateCard';
import { ManualCodePicker } from './ManualCodePicker';

interface ClassificationPanelProps {
  item: LineItemDto | null;
  hasUnsavedChanges: boolean;
  classifying: boolean;
  approvingCode: string | null;
  onClassifyWithInfo: (itemId: string, additionalInfo: string) => void;
  onApprove: (itemId: string, code: string, source: ApprovalSource) => void;
}

export function ClassificationPanel({
  item,
  hasUnsavedChanges,
  classifying,
  approvingCode,
  onClassifyWithInfo,
  onApprove,
}: ClassificationPanelProps) {
  const [additionalInfo, setAdditionalInfo] = useState('');

  useEffect(() => {
    setAdditionalInfo(item?.classification.additionalInfo ?? '');
  }, [item?._id, item?.classification.additionalInfo]);

  if (!item) {
    return (
      <Card className="p-5">
        <p className="text-sm text-espresso-700">
          Select a saved line item from the table to view HS code suggestions, answer clarifying questions, or approve a code.
        </p>
      </Card>
    );
  }

  const cls = item.classification;
  const showClarifyBox =
    cls.clarifyingQuestion !== null ||
    cls.status === 'needs_info' ||
    cls.status === 'no_match';

  return (
    <Card className="p-5 space-y-5">
      <div className="flex flex-wrap items-start justify-between gap-3 border-b border-sand-200 pb-4">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wide text-espresso-700">
            Selected Line Item
          </p>
          <h2 className="mt-0.5 text-lg font-bold text-espresso">
            {item.description}
          </h2>
          <p className="mt-1 text-xs text-espresso-700">
            Material: {item.material ?? '-'} | Use: {item.use ?? '-'}
          </p>
        </div>
        <div className="flex items-center gap-2">
          <StatusBadge status={cls.status} />
          {cls.approvedCode && (
            <span className="inline-flex items-center gap-1 rounded-md bg-espresso px-2.5 py-1 font-mono text-xs font-bold text-sand">
              <Check className="h-3.5 w-3.5" aria-hidden="true" />
              {cls.approvedCode} ({cls.approvedSource})
            </span>
          )}
        </div>
      </div>

      {hasUnsavedChanges && (
        <div className="rounded-lg border border-flare bg-sand px-3 py-2 text-xs font-medium text-espresso">
          Save your line item edits before running classification or approving a code.
        </div>
      )}

      {showClarifyBox && (
        <div className="rounded-xl border border-flare bg-sand p-4">
          <div className="flex items-start gap-2">
            <HelpCircle
              className="mt-0.5 h-4 w-4 shrink-0 text-flare"
              aria-hidden="true"
            />
            <div>
              <p className="text-sm font-bold text-espresso">
                Additional Detail Needed
              </p>
              <p className="mt-1 text-xs text-espresso-700">
                {cls.clarifyingQuestion ??
                  'Confidence is low. Provide clarifying product details (material composition, wattage, capacity, processing state, or intended use) and re-classify.'}
              </p>
            </div>
          </div>

          <form
            className="mt-3 flex flex-col gap-2 sm:flex-row"
            onSubmit={(e) => {
              e.preventDefault();
              onClassifyWithInfo(item._id, additionalInfo);
            }}
          >
            <Input
              aria-label="Additional product information"
              placeholder="Enter clarifying details (e.g. 100% woven cotton, 220V AC)"
              value={additionalInfo}
              onChange={(e) => setAdditionalInfo(e.target.value)}
            />
            <Button
              type="submit"
              variant="primary"
              size="md"
              disabled={hasUnsavedChanges || !additionalInfo.trim()}
              loading={classifying}
              className="shrink-0"
            >
              <Sparkles className="h-4 w-4" aria-hidden="true" />
              Re-classify with this info
            </Button>
          </form>
        </div>
      )}

      <div>
        <h3 className="mb-3 text-sm font-bold text-espresso">
          Top HS Code Candidates ({cls.candidates.length})
        </h3>
        {cls.candidates.length === 0 ? (
          <p className="rounded-lg border border-sand-200 bg-sand px-4 py-3 text-xs text-espresso-700">
            {cls.status === 'pending'
              ? 'Not classified yet. Click "Classify" on this row or "Classify all" above.'
              : 'No candidates returned for this description.'}
          </p>
        ) : (
          <div className="grid grid-cols-1 gap-3 lg:grid-cols-3">
            {cls.candidates.map((candidate, index) => (
              <CandidateCard
                key={candidate.code}
                candidate={candidate}
                rank={index + 1}
                isApprovedCode={
                  cls.status === 'approved' &&
                  cls.approvedCode === candidate.code
                }
                approving={approvingCode === candidate.code}
                disabled={hasUnsavedChanges}
                onApprove={(code) => onApprove(item._id, code, 'suggested')}
              />
            ))}
          </div>
        )}
      </div>

      <ManualCodePicker
        disabled={hasUnsavedChanges}
        approving={approvingCode !== null && approvingCode.startsWith('manual:')}
        onApproveManual={(code) => onApprove(item._id, code, 'manual')}
      />
    </Card>
  );
}
