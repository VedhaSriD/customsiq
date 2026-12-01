import { TariffCode } from '../models/TariffCode.model';
import { escapeRegex } from '../utils/regex';

export interface RetrievedTariffCandidate {
  code: string;
  description: string;
  chapter: string;
  heading: string;
  dutyBasic: number | null;
  unit: string | null;
}

export async function retrieveCandidates(
  searchTerms: string[]
): Promise<RetrievedTariffCandidate[]> {
  const cleanedTerms = Array.from(
    new Set(
      searchTerms
        .map((t) => t.trim())
        .filter((t) => t.length >= 2)
    )
  );

  if (cleanedTerms.length === 0) {
    return [];
  }

  const queryString = cleanedTerms.join(' ');

  const textResults = await TariffCode.find(
    { $text: { $search: queryString } },
    {
      code: 1,
      description: 1,
      chapter: 1,
      heading: 1,
      dutyBasic: 1,
      unit: 1,
      score: { $meta: 'textScore' },
    }
  )
    .sort({ score: { $meta: 'textScore' } })
    .limit(15)
    .lean<RetrievedTariffCandidate[]>();

  if (textResults.length > 0) {
    return textResults.map((doc) => ({
      code: doc.code,
      description: doc.description,
      chapter: doc.chapter,
      heading: doc.heading,
      dutyBasic: doc.dutyBasic ?? null,
      unit: doc.unit ?? null,
    }));
  }

  const regexPattern = cleanedTerms.map(escapeRegex).join('|');
  const regex = new RegExp(regexPattern, 'i');

  const regexResults = await TariffCode.find(
    { description: { $regex: regex } },
    {
      code: 1,
      description: 1,
      chapter: 1,
      heading: 1,
      dutyBasic: 1,
      unit: 1,
    }
  )
    .limit(15)
    .lean<RetrievedTariffCandidate[]>();

  return regexResults.map((doc) => ({
    code: doc.code,
    description: doc.description,
    chapter: doc.chapter,
    heading: doc.heading,
    dutyBasic: doc.dutyBasic ?? null,
    unit: doc.unit ?? null,
  }));
}
