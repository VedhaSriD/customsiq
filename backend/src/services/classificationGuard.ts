import { ConfidenceLabel, ICandidate } from '../models/Document.model';
import { RankCandidatesOutput } from './llm/llm.types';

export interface GuardDbCandidate {
  code: string;
  description: string;
  dutyBasic: number | null;
}

export type GuardedStatus = 'suggested' | 'needs_info' | 'no_match';

export interface GuardedClassificationResult {
  status: GuardedStatus;
  candidates: ICandidate[];
  clarifyingQuestion: string | null;
}

export function getConfidenceLabel(confidence: number): ConfidenceLabel {
  if (confidence >= 0.8) {
    return 'high';
  }
  if (confidence >= 0.5) {
    return 'medium';
  }
  return 'low';
}

function clampConfidence(value: number): number {
  if (!Number.isFinite(value)) {
    return 0;
  }
  return Math.max(0, Math.min(1, value));
}

export function applyClassificationGuard(
  dbCandidates: GuardDbCandidate[],
  llmOutput: RankCandidatesOutput
): GuardedClassificationResult {
  const dbMap = new Map<string, GuardDbCandidate>();
  for (const item of dbCandidates) {
    if (!dbMap.has(item.code)) {
      dbMap.set(item.code, item);
    }
  }

  const deduped = new Map<string, ICandidate>();

  for (const rankedItem of llmOutput.ranked) {
    const dbCandidate = dbMap.get(rankedItem.code);
    if (!dbCandidate) {
      continue;
    }

    const confidence = clampConfidence(rankedItem.confidence);
    const existing = deduped.get(rankedItem.code);

    if (!existing || confidence > existing.confidence) {
      deduped.set(rankedItem.code, {
        code: dbCandidate.code,
        description: dbCandidate.description,
        confidence,
        confidenceLabel: getConfidenceLabel(confidence),
        reasoning: rankedItem.reasoning.trim(),
        dutyBasic: dbCandidate.dutyBasic ?? null,
      });
    }
  }

  const candidates = Array.from(deduped.values())
    .sort((a, b) => b.confidence - a.confidence)
    .slice(0, 3);

  const trimmedQuestion = llmOutput.clarifyingQuestion?.trim() || null;

  if (candidates.length === 0) {
    return {
      status: 'no_match',
      candidates: [],
      clarifyingQuestion:
        trimmedQuestion ??
        'No valid matching tariff code was found. Please provide a fuller product description, material, and intended use.',
    };
  }

  const topConfidence = candidates[0].confidence;
  const status: GuardedStatus =
    trimmedQuestion !== null || topConfidence < 0.5
      ? 'needs_info'
      : 'suggested';

  return {
    status,
    candidates,
    clarifyingQuestion: trimmedQuestion,
  };
}
