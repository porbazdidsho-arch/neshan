import { CohortType, ReferrerLevel } from '../types';

function extractNumericSuffix(codes: string[], prefix: string): number {
  let maxNum = 0;
  for (const code of codes) {
    if (code.startsWith(prefix)) {
      const numPart = code.slice(prefix.length).replace(/\D/g, '');
      const parsed = Number.parseInt(numPart, 10);
      if (!Number.isNaN(parsed) && parsed > maxNum) {
        maxNum = parsed;
      }
    }
  }
  return maxNum;
}

export function generateReferrerCode(level: ReferrerLevel, existingCodes: string[]): string {
  const prefixMap: Record<ReferrerLevel, { prefix: string; seedStart: number }> = {
    'عام': { prefix: 'MA-', seedStart: 124 },
    'خاص': { prefix: 'MK-', seedStart: 213 },
    'ویژه': { prefix: 'MV-', seedStart: 30 },
  };
  const { prefix, seedStart } = prefixMap[level];
  const next = Math.max(extractNumericSuffix(existingCodes, prefix), seedStart) + 1;
  return `${prefix}${String(next).padStart(6, '0')}`;
}

export function generateTalentCode(
  cohort: CohortType,
  existingCodes: string[],
  year = '1405'
): string {
  const prefix = `${cohort}-${year}-`;
  const seedStart = cohort === 'SD' ? 820 : 320;
  const next = Math.max(extractNumericSuffix(existingCodes, prefix), seedStart) + 1;
  return `${prefix}${String(next).padStart(5, '0')}`;
}

export function generateEvaluatorCode(existingCodes: string[]): string {
  const prefix = 'AR-';
  const next = Math.max(extractNumericSuffix(existingCodes, prefix), 50) + 1;
  return `${prefix}${String(next).padStart(6, '0')}`;
}

export function generateProgramCode(existingCodes: string[], year = '1405'): string {
  const prefix = `PR-${year}-`;
  const next = Math.max(extractNumericSuffix(existingCodes, prefix), 17) + 1;
  return `${prefix}${String(next).padStart(4, '0')}`;
}

export function generatePersonUid(existingUids: string[]): string {
  const prefix = 'UID-1405-';
  const next = Math.max(extractNumericSuffix(existingUids, prefix), 1000) + 1;
  return `${prefix}${String(next).padStart(5, '0')}`;
}
