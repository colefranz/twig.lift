import { formatRelativeTime } from './relative-time';

const DEFAULT_VISIBLE_EXERCISES = 3;

export function formatExercisePreview(
  names: readonly string[],
  maxVisible = DEFAULT_VISIBLE_EXERCISES,
): string {
  const visible = names.slice(0, maxVisible);
  if (visible.length === 0) {
    return 'No exercises';
  }
  const remaining = names.length - visible.length;
  const preview = visible.join(', ');
  return remaining > 0 ? `${preview} +${remaining} more` : preview;
}

export function formatLastDone(iso: string | null, now: Date): string {
  if (iso === null) {
    return 'Not done yet';
  }
  return `Last done ${formatRelativeTime(iso, now)}`;
}

export function formatWorkoutCount(count: number): string {
  return `${count} ${count === 1 ? 'workout' : 'workouts'}`;
}
