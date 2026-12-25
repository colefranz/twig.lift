import { normalizeExerciseName, type ExerciseRecord } from '@branz/contracts';

export const FUZZY_MATCH_RANK = {
  exact: 0,
  prefix: 1,
  substring: 2,
  subsequence: 3,
} as const;

export type FuzzyMatchRank =
  (typeof FUZZY_MATCH_RANK)[keyof typeof FUZZY_MATCH_RANK];

interface RankedExercise {
  readonly exercise: ExerciseRecord;
  readonly rank: FuzzyMatchRank;
}

function isSubsequence(needle: string, haystack: string): boolean {
  let index = 0;
  for (const character of haystack) {
    if (character === needle[index]) {
      index += 1;
    }
    if (index === needle.length) {
      return true;
    }
  }
  return false;
}

export function fuzzyMatchRank(
  query: string,
  name: string,
): FuzzyMatchRank | null {
  const normalizedQuery = normalizeExerciseName(query);
  if (normalizedQuery.length === 0) {
    return null;
  }
  const normalizedName = normalizeExerciseName(name);
  if (normalizedName === normalizedQuery) {
    return FUZZY_MATCH_RANK.exact;
  }
  if (normalizedName.startsWith(normalizedQuery)) {
    return FUZZY_MATCH_RANK.prefix;
  }
  if (normalizedName.includes(normalizedQuery)) {
    return FUZZY_MATCH_RANK.substring;
  }
  if (isSubsequence(normalizedQuery, normalizedName)) {
    return FUZZY_MATCH_RANK.subsequence;
  }
  return null;
}

export function filterExercises(
  exercises: readonly ExerciseRecord[],
  query: string,
): ExerciseRecord[] {
  if (normalizeExerciseName(query).length === 0) {
    return [...exercises];
  }

  const matches: RankedExercise[] = [];
  for (const exercise of exercises) {
    const rank = fuzzyMatchRank(query, exercise.name);
    if (rank !== null) {
      matches.push({ exercise, rank });
    }
  }

  matches.sort((left, right) => {
    if (left.rank !== right.rank) {
      return left.rank - right.rank;
    }
    if (left.exercise.nameKey === right.exercise.nameKey) {
      return 0;
    }
    return left.exercise.nameKey < right.exercise.nameKey ? -1 : 1;
  });
  return matches.map((match) => match.exercise);
}

export function hasExactExerciseName(
  exercises: readonly ExerciseRecord[],
  name: string,
): boolean {
  const nameKey = normalizeExerciseName(name);
  return exercises.some((exercise) => exercise.nameKey === nameKey);
}
