import { toLatinDigits } from './jalali';

export interface ValidationResult {
  valid: boolean;
  normalized: string;
  error?: string;
}

/**
 * Official Iranian National ID (کد ملی) Modulo-11 check-digit validator:
 * - Exactly 10 digits
 * - Reject identical digits (e.g. 0000000000, 1111111111)
 * - Weights 10..2 on first 9 digits
 * - rem = sum % 11; check === (rem < 2 ? rem : 11 - rem)
 */
export function validateIranianNationalId(raw: string): ValidationResult {
  const normalized = toLatinDigits(raw).replace(/[\s-]/g, '');
  if (!/^\d{10}$/.test(normalized)) {
    return {
      valid: false,
      normalized,
      error: 'کد ملی باید دقیقاً ۱۰ رقم عددی باشد.',
    };
  }
  if (/^(\d)\1{9}$/.test(normalized)) {
    return {
      valid: false,
      normalized,
      error: 'کد ملی با ارقام یکسان نامعتبر است.',
    };
  }
  const check = Number(normalized[9]);
  let sum = 0;
  for (let i = 0; i < 9; i++) {
    sum += Number(normalized[i]) * (10 - i);
  }
  const rem = sum % 11;
  const expected = rem < 2 ? rem : 11 - rem;
  if (check !== expected) {
    return {
      valid: false,
      normalized,
      error: 'رقم کنترلی کد ملی (الگوریتم پیمانه ۱۱) صحیح نیست.',
    };
  }
  return { valid: true, normalized };
}

/**
 * Iranian Legal Entity National ID (شناسه ملی اشخاص حقوقی) validator:
 * - Exactly 11 numeric digits, non-identical, with standard institutional check digit validation
 */
export function validateLegalEntityId(raw: string): ValidationResult {
  const normalized = toLatinDigits(raw).replace(/[\s-]/g, '');
  if (!/^\d{11}$/.test(normalized)) {
    return {
      valid: false,
      normalized,
      error: 'شناسه ملی اشخاص حقوقی باید دقیقاً ۱۱ رقم عددی باشد.',
    };
  }
  if (/^(\d)\1{10}$/.test(normalized)) {
    return {
      valid: false,
      normalized,
      error: 'شناسه ملی حقوقی با ارقام یکسان نامعتبر است.',
    };
  }
  const dec = Number(normalized[9]) + 2;
  const weights = [29, 27, 23, 19, 17, 29, 27, 23, 19, 17];
  let sum = 0;
  for (let i = 0; i < 10; i++) {
    sum += (Number(normalized[i]) + dec) * weights[i];
  }
  let rem = sum % 11;
  if (rem === 10) rem = 0;
  if (rem !== Number(normalized[10])) {
    return {
      valid: false,
      normalized,
      error: 'رقم کنترلی شناسه ملی اشخاص حقوقی نامعتبر است.',
    };
  }
  return { valid: true, normalized };
}

export function maskPersianName(fullName: string): string {
  const parts = fullName.trim().split(/\s+/);
  return parts
    .map((part) => {
      if (part.length <= 1) return '*';
      return `${part[0]}***`;
    })
    .join(' ');
}

export function maskNationalId(nationalId: string): string {
  const clean = toLatinDigits(nationalId).trim();
  if (clean.length < 7) return '***';
  return `${clean.slice(0, 4)}***${clean.slice(-3)}`;
}

export function maskPhone(phone: string): string {
  const clean = toLatinDigits(phone).trim();
  if (clean.length < 7) return '***';
  return `${clean.slice(0, 4)}****${clean.slice(-3)}`;
}
