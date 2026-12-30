import {
  WORKOUT_COLORS,
  type WorkoutColor,
  type WorkoutTemplate,
} from '@branz/contracts';

type ColorCountedTemplate = Pick<WorkoutTemplate, 'color' | 'deletedAt'>;

export function nextWorkoutColor(
  templates: readonly ColorCountedTemplate[],
): WorkoutColor {
  const counts = Object.fromEntries(
    WORKOUT_COLORS.map((color) => [color, 0]),
  ) as Record<WorkoutColor, number>;
  for (const template of templates) {
    if (template.deletedAt === null) {
      counts[template.color] += 1;
    }
  }

  let selected: WorkoutColor = WORKOUT_COLORS[0]!;
  for (const color of WORKOUT_COLORS) {
    if (counts[color] < counts[selected]) {
      selected = color;
    }
  }
  return selected;
}
