const dayLabelFormatter = new Intl.DateTimeFormat(undefined, {
  day: 'numeric',
  month: 'long',
  year: 'numeric',
});

function localDateFromDayKey(dayKey: string): Date {
  const [year, month, day] = dayKey.split('-').map(Number);
  return new Date(year, month - 1, day);
}

export function formatDayLabel(dayKey: string): string {
  return dayLabelFormatter.format(localDateFromDayKey(dayKey));
}

export function formatDayWorkoutLabel(dayKey: string, count: number): string {
  return `${formatDayLabel(dayKey)}, ${count} ${
    count === 1 ? 'workout' : 'workouts'
  }`;
}
