import {
  RECORD_NAME_MAX_LENGTH,
  type WorkoutColor,
  type WorkoutTemplate,
} from '@branz/contracts';
import { moveToIndex } from './ordering';

export const DUPLICATE_NAME_SUFFIX = ' (Copy)';

export interface WorkoutDraft {
  readonly name: string;
  readonly color: WorkoutColor;
  readonly exerciseIds: readonly string[];
}

export function emptyDraft(color: WorkoutColor): WorkoutDraft {
  return { name: '', color, exerciseIds: [] };
}

export function draftFromTemplate(
  template: Pick<WorkoutTemplate, 'name' | 'color' | 'exerciseIds'>,
): WorkoutDraft {
  return {
    name: template.name,
    color: template.color,
    exerciseIds: [...template.exerciseIds],
  };
}

export const WORKOUT_NAME_REQUIRED_MESSAGE = 'Name is required.';
export const WORKOUT_NAME_TOO_LONG_MESSAGE = `Name must be ${RECORD_NAME_MAX_LENGTH} characters or fewer.`;

export function normalizeWorkoutName(name: string): string {
  return name.trim();
}

export function workoutNameError(name: string): string | null {
  const trimmed = normalizeWorkoutName(name);
  if (trimmed.length === 0) {
    return WORKOUT_NAME_REQUIRED_MESSAGE;
  }
  if (trimmed.length > RECORD_NAME_MAX_LENGTH) {
    return WORKOUT_NAME_TOO_LONG_MESSAGE;
  }
  return null;
}

export function isValidWorkoutName(name: string): boolean {
  return workoutNameError(name) === null;
}

export function canSaveDraft(draft: WorkoutDraft): boolean {
  return isValidWorkoutName(draft.name) && draft.exerciseIds.length > 0;
}

export function hasExercise(draft: WorkoutDraft, exerciseId: string): boolean {
  return draft.exerciseIds.includes(exerciseId);
}

export function addExercise(
  draft: WorkoutDraft,
  exerciseId: string,
): WorkoutDraft {
  if (exerciseId.trim().length === 0 || hasExercise(draft, exerciseId)) {
    return draft;
  }
  return {
    ...draft,
    exerciseIds: [...draft.exerciseIds, exerciseId],
  };
}

export function removeExercise(
  draft: WorkoutDraft,
  exerciseId: string,
): WorkoutDraft {
  if (!hasExercise(draft, exerciseId)) {
    return draft;
  }
  return {
    ...draft,
    exerciseIds: draft.exerciseIds.filter((id) => id !== exerciseId),
  };
}

export function moveExercise(
  draft: WorkoutDraft,
  exerciseId: string,
  toIndex: number,
): WorkoutDraft {
  const fromIndex = draft.exerciseIds.indexOf(exerciseId);
  if (fromIndex === -1) {
    return draft;
  }
  const exerciseIds = moveToIndex(draft.exerciseIds, fromIndex, toIndex);
  return exerciseIds === draft.exerciseIds ? draft : { ...draft, exerciseIds };
}

export function duplicateTemplateName(name: string): string {
  const baseLength = RECORD_NAME_MAX_LENGTH - DUPLICATE_NAME_SUFFIX.length;
  const base = name.trim().slice(0, baseLength).trimEnd();
  return `${base}${DUPLICATE_NAME_SUFFIX}`;
}
