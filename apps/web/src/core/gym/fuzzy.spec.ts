import { normalizeExerciseName } from '@branz/contracts';
import { describe, expect, it } from 'vitest';
import {
  FUZZY_MATCH_RANK,
  filterExercises,
  fuzzyMatchRank,
  hasExactExerciseName,
} from './fuzzy';

const TIMESTAMP = '2026-01-01T00:00:00.000Z';

function exercise(id: string, name: string) {
  return {
    id,
    name,
    nameKey: normalizeExerciseName(name),
    isCustom: false,
    trackingType: 'weight_reps' as const,
    createdAt: TIMESTAMP,
    updatedAt: TIMESTAMP,
  };
}

describe('fuzzyMatchRank', () => {
  it('ranks exact, prefix, substring, and subsequence matches in order', () => {
    expect(fuzzyMatchRank('chest press', 'Chest Press')).toBe(
      FUZZY_MATCH_RANK.exact,
    );
    expect(fuzzyMatchRank('chest', 'Chest Press')).toBe(
      FUZZY_MATCH_RANK.prefix,
    );
    expect(fuzzyMatchRank('press', 'Chest Press')).toBe(
      FUZZY_MATCH_RANK.substring,
    );
    expect(fuzzyMatchRank('chs prs', 'Chest Press')).toBe(
      FUZZY_MATCH_RANK.subsequence,
    );
  });

  it('matches typed characters in order only', () => {
    expect(fuzzyMatchRank('chs prs', 'Chest Press')).not.toBeNull();
    expect(fuzzyMatchRank('prs chs', 'Chest Press')).toBeNull();
    expect(fuzzyMatchRank('zzz', 'Chest Press')).toBeNull();
    expect(fuzzyMatchRank('   ', 'Chest Press')).toBeNull();
  });
});

describe('filterExercises', () => {
  it('orders matches by rank and returns all exercises for a blank query', () => {
    const exercises = [
      exercise('subsequence', 'Cable Hack'),
      exercise('substring', 'Incline Chest'),
      exercise('prefix', 'Chest Press'),
      exercise('exact', 'Ch'),
    ];

    expect(filterExercises(exercises, ' ch ').map((entry) => entry.id)).toEqual(
      ['exact', 'prefix', 'substring', 'subsequence'],
    );
    expect(filterExercises(exercises, '  ').map((entry) => entry.id)).toEqual([
      'subsequence',
      'substring',
      'prefix',
      'exact',
    ]);
  });
});

describe('hasExactExerciseName', () => {
  it('matches normalized names and rejects partial names', () => {
    const exercises = [exercise('chest', 'Chest Press')];

    expect(hasExactExerciseName(exercises, '  CHEST   press ')).toBe(true);
    expect(hasExactExerciseName(exercises, 'Chest')).toBe(false);
  });
});
