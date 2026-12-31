import type { PersonalRecord } from '../core/gym/workout-summary';

const numberFormatter = new Intl.NumberFormat('en-US', {
  maximumFractionDigits: 1,
});

export function formatWorkoutVolume(volume: number): string {
  return numberFormatter.format(volume);
}

export function formatWorkoutDuration(seconds: number): string {
  const safeSeconds = Math.max(0, Math.floor(seconds));
  if (safeSeconds < 60) {
    return `${safeSeconds}s`;
  }
  const totalMinutes = Math.round(safeSeconds / 60);
  const hours = Math.floor(totalMinutes / 60);
  const minutes = totalMinutes % 60;
  return hours > 0 ? `${hours}h ${minutes}m` : `${totalMinutes}m`;
}

export function formatHoldDuration(seconds: number): string {
  const safeSeconds = Math.max(0, Math.round(seconds));
  const minutes = Math.floor(safeSeconds / 60);
  const remainder = safeSeconds % 60;
  return minutes > 0 ? `${minutes}m ${remainder}s` : `${remainder}s`;
}

export function formatPersonalRecord(record: PersonalRecord): string {
  switch (record.kind) {
    case 'weight':
      return `${record.exerciseName} · ${numberFormatter.format(record.value)}`;
    case 'reps':
      return `${record.exerciseName} · ${record.value} reps`;
    case 'duration':
      return `${record.exerciseName} · ${formatHoldDuration(record.value)} hold`;
  }
}
