'use client';

import type { WorkoutColor } from '@branz/contracts';
import { styled } from '@mui/material/styles';
import { workoutColors } from '../lib/theme-colors';

export const MAX_WORKOUT_INDICATORS = 2;
const INDICATOR_HEIGHT = 0.75;
const INDICATOR_GAP = 0.125;
const INDICATOR_BOTTOM = 1;

export function workoutIndicatorPaddingBottom(rows: number): number {
  return (
    INDICATOR_BOTTOM +
    rows * INDICATOR_HEIGHT +
    Math.max(rows - 1, 0) * INDICATOR_GAP
  );
}

const Indicators = styled('span')(({ theme }) => ({
  position: 'absolute',
  left: 0,
  right: 0,
  bottom: theme.spacing(INDICATOR_BOTTOM),
  display: 'flex',
  flexDirection: 'column',
  alignItems: 'center',
  justifyContent: 'center',
  gap: theme.spacing(INDICATOR_GAP),
  pointerEvents: 'none',
}));

const Indicator = styled('span')(({ theme }) => ({
  width: theme.spacing(2.5),
  height: theme.spacing(INDICATOR_HEIGHT),
  borderRadius: theme.shape.borderRadius,
}));

export interface WorkoutColorIndicatorsProps {
  readonly colors: readonly WorkoutColor[];
}

export function WorkoutColorIndicators({
  colors,
}: WorkoutColorIndicatorsProps) {
  return (
    <Indicators aria-hidden="true">
      {colors.slice(0, MAX_WORKOUT_INDICATORS).map((color, index) => (
        <Indicator
          key={index}
          data-workout-color={color}
          style={{ backgroundColor: workoutColors[color].main }}
        />
      ))}
    </Indicators>
  );
}
