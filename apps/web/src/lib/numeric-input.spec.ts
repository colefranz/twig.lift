import { describe, expect, it } from 'vitest';
import {
  formatNumberInput,
  parseRepsText,
  parseWeightText,
} from './numeric-input';

function valid(value: number | null) {
  return { status: 'valid' as const, value };
}

function invalid() {
  return { status: 'invalid' as const };
}

describe('parseWeightText', () => {
  it('parses decimals and normalizes commas', () => {
    expect(parseWeightText(' 135 ')).toEqual(valid(135));
    expect(parseWeightText('135,5')).toEqual(valid(135.5));
    expect(parseWeightText('0')).toEqual(valid(0));
  });

  it('treats empty text as cleared', () => {
    expect(parseWeightText('')).toEqual(valid(null));
    expect(parseWeightText('   ')).toEqual(valid(null));
  });

  it('rejects invalid weights', () => {
    for (const text of ['-1', 'abc', '1.2.3', '1e3', 'Infinity']) {
      expect(parseWeightText(text)).toEqual(invalid());
    }
  });
});

describe('parseRepsText', () => {
  it('parses whole numbers and empty text', () => {
    expect(parseRepsText('8')).toEqual(valid(8));
    expect(parseRepsText('0')).toEqual(valid(0));
    expect(parseRepsText('')).toEqual(valid(null));
    expect(parseRepsText('   ')).toEqual(valid(null));
  });

  it('rejects non-integer reps', () => {
    for (const text of ['-1', '1.5', 'abc', '1e2']) {
      expect(parseRepsText(text)).toEqual(invalid());
    }
  });
});

describe('formatNumberInput', () => {
  it('formats values and clears null or non-finite input', () => {
    expect(formatNumberInput(null)).toBe('');
    expect(formatNumberInput(0)).toBe('0');
    expect(formatNumberInput(135.5)).toBe('135.5');
    expect(formatNumberInput(Number.NaN)).toBe('');
  });
});
