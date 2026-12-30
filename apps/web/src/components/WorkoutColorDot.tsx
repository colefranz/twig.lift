import type { WorkoutColor } from '@branz/contracts';
import { Box } from '@mui/material';
import { workoutColors } from '../lib/theme-colors';

export interface WorkoutColorDotProps {
  readonly color: WorkoutColor;
  readonly size?: number;
}

export function WorkoutColorDot({ color, size = 10 }: WorkoutColorDotProps) {
  return (
    <Box
      component="span"
      aria-hidden="true"
      data-workout-color={color}
      sx={{
        display: 'inline-block',
        width: size,
        height: size,
        borderRadius: '50%',
        backgroundColor: workoutColors[color].main,
        flexShrink: 0,
      }}
    />
  );
}
