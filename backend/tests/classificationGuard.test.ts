import { describe, expect, it } from 'vitest';
import {
  applyClassificationGuard,
  getConfidenceLabel,
} from '../src/services/classificationGuard';

const dbCandidates = [
  {
    code: '620520',
    description: "Men's or boys' woven casual and dress shirts of cotton",
    dutyBasic: null,
  },
  {
    code: '610910',
    description: 'Knitted or crocheted T-shirts singlets and other vests of cotton',
    dutyBasic: 20,
  },
  {
    code: '611020',
    description: 'Knitted or crocheted jerseys pullovers cardigans of cotton',
    dutyBasic: 20,
  },
  {
    code: '620443',
    description: "Women's or girls' woven dresses of synthetic fibres",
    dutyBasic: null,
  },
];

describe('classificationGuard', () => {
  it('drops codes outside the candidate set, dedupes, clamps confidence, sorts desc, and caps at 3', () => {
    const result = applyClassificationGuard(dbCandidates, {
      ranked: [
        { code: '999999', confidence: 0.99, reasoning: 'Invented code' },
        { code: '610910', confidence: 0.45, reasoning: 'Lower duplicate' },
        { code: '610910', confidence: 0.85, reasoning: 'Higher duplicate' },
        { code: '620520', confidence: 1.4, reasoning: 'Should clamp to 1' },
        { code: '611020', confidence: -0.2, reasoning: 'Should clamp to 0' },
        { code: '620443', confidence: 0.65, reasoning: 'Valid candidate' },
      ],
      clarifyingQuestion: null,
    });

    expect(result.status).toBe('suggested');
    expect(result.candidates).toHaveLength(3);
    expect(result.candidates.map((c) => c.code)).toEqual([
      '620520',
      '610910',
      '620443',
    ]);
    expect(result.candidates[0].confidence).toBe(1);
    expect(result.candidates[1].confidence).toBe(0.85);
    expect(result.candidates[2].confidence).toBe(0.65);
  });

  it('assigns confidence labels accurately at boundaries 0.80 and 0.50', () => {
    expect(getConfidenceLabel(0.8)).toBe('high');
    expect(getConfidenceLabel(0.799)).toBe('medium');
    expect(getConfidenceLabel(0.5)).toBe('medium');
    expect(getConfidenceLabel(0.499)).toBe('low');
  });

  it('sets status to needs_info when clarifyingQuestion is present even with high confidence', () => {
    const result = applyClassificationGuard(dbCandidates, {
      ranked: [
        {
          code: '620520',
          confidence: 0.92,
          reasoning: 'Matches cotton shirts',
        },
      ],
      clarifyingQuestion: 'Is the fabric woven or knitted?',
    });

    expect(result.status).toBe('needs_info');
    expect(result.candidates).toHaveLength(1);
    expect(result.clarifyingQuestion).toBe('Is the fabric woven or knitted?');
  });

  it('sets status to needs_info when top confidence is below 0.50 and still returns candidates', () => {
    const result = applyClassificationGuard(dbCandidates, {
      ranked: [
        {
          code: '620520',
          confidence: 0.49,
          reasoning: 'Uncertain match',
        },
      ],
      clarifyingQuestion: null,
    });

    expect(result.status).toBe('needs_info');
    expect(result.candidates).toHaveLength(1);
    expect(result.candidates[0].confidenceLabel).toBe('low');
  });

  it('sets status to no_match when no valid candidate remains', () => {
    const result = applyClassificationGuard(dbCandidates, {
      ranked: [
        { code: '888888', confidence: 0.9, reasoning: 'Hallucinated code' },
      ],
      clarifyingQuestion: null,
    });

    expect(result.status).toBe('no_match');
    expect(result.candidates).toEqual([]);
    expect(result.clarifyingQuestion).toBeTruthy();
  });

  it('uses database description and dutyBasic rather than anything from LLM', () => {
    const result = applyClassificationGuard(dbCandidates, {
      ranked: [
        {
          code: '610910',
          confidence: 0.82,
          reasoning: 'Matches cotton t-shirts',
        },
      ],
      clarifyingQuestion: null,
    });

    expect(result.candidates[0].description).toBe(
      'Knitted or crocheted T-shirts singlets and other vests of cotton'
    );
    expect(result.candidates[0].dutyBasic).toBe(20);
  });
});
