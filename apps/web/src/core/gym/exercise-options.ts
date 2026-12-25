import {
  RECORD_NAME_MAX_LENGTH,
  normalizeExerciseName,
  type ExerciseRecord,
} from '@branz/contracts';
import { filterExercises, hasExactExerciseName } from './fuzzy';

export interface ExistingExerciseOption {
  readonly type: 'exercise';
  readonly key: string;
  readonly exercise: ExerciseRecord;
  readonly label: string;
  readonly added: boolean;
}

export interface CreateExerciseOption {
  readonly type: 'create';
  readonly key: string;
  readonly name: string;
  readonly label: string;
}

export type ExerciseOption = ExistingExerciseOption | CreateExerciseOption;

export function buildExerciseOptions(
  exercises: readonly ExerciseRecord[],
  selectedExerciseIds: readonly string[],
  input: string,
): ExerciseOption[] {
  const selected = new Set(selectedExerciseIds);
  const options: ExerciseOption[] = filterExercises(exercises, input).map(
    (exercise) => ({
      type: 'exercise',
      key: `exercise:${exercise.id}`,
      exercise,
      label: exercise.name,
      added: selected.has(exercise.id),
    }),
  );

  const trimmed = input.trim();
  if (
    trimmed.length > 0 &&
    trimmed.length <= RECORD_NAME_MAX_LENGTH &&
    !hasExactExerciseName(exercises, trimmed)
  ) {
    options.push({
      type: 'create',
      key: `create:${normalizeExerciseName(trimmed)}`,
      name: trimmed,
      label: `${trimmed} (new item)`,
    });
  }

  return options;
}

export function isExerciseOptionDisabled(option: ExerciseOption): boolean {
  return option.type === 'exercise' && option.added;
}
