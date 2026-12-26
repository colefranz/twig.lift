export type NumericInputParseResult =
  | { readonly status: 'valid'; readonly value: number | null }
  | { readonly status: 'invalid' };

const DECIMAL_PATTERN = /^\d+(?:\.\d+)?$/;
const INTEGER_PATTERN = /^\d+$/;

function parsedValue(value: number): NumericInputParseResult {
  if (!Number.isFinite(value) || value < 0) {
    return { status: 'invalid' };
  }
  return { status: 'valid', value };
}

export function parseWeightText(text: string): NumericInputParseResult {
  const normalized = text.trim().replace(/,/g, '.');
  if (normalized.length === 0) {
    return { status: 'valid', value: null };
  }
  if (!DECIMAL_PATTERN.test(normalized)) {
    return { status: 'invalid' };
  }
  return parsedValue(Number(normalized));
}

export function parseRepsText(text: string): NumericInputParseResult {
  const normalized = text.trim();
  if (normalized.length === 0) {
    return { status: 'valid', value: null };
  }
  if (!INTEGER_PATTERN.test(normalized)) {
    return { status: 'invalid' };
  }
  const value = Number(normalized);
  if (!Number.isInteger(value) || value < 0) {
    return { status: 'invalid' };
  }
  return { status: 'valid', value };
}

export function parseDurationText(text: string): NumericInputParseResult {
  return parseRepsText(text);
}

export function formatNumberInput(value: number | null): string {
  if (value === null || !Number.isFinite(value)) {
    return '';
  }
  return String(value);
}
