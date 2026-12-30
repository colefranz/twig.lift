'use client';

import { WORKOUT_COLORS, type WorkoutColor } from '@branz/contracts';
import { Box, Radio, RadioGroup, Typography } from '@mui/material';
import { useId } from 'react';
import { themeColors, workoutColors } from '../../lib/theme-colors';

export interface WorkoutColorPickerProps {
  readonly value: WorkoutColor;
  readonly onChange: (color: WorkoutColor) => void;
}

function Swatch({
  color,
  selected,
}: {
  readonly color: WorkoutColor;
  readonly selected: boolean;
}) {
  return (
    <Box
      component="span"
      sx={{
        display: 'block',
        width: 24,
        height: 24,
        borderRadius: '50%',
        backgroundColor: workoutColors[color].main,
        boxShadow: selected
          ? `0 0 0 2px ${themeColors.surface}, 0 0 0 4px ${themeColors.ink}`
          : `inset 0 0 0 1px ${themeColors.border}`,
      }}
    />
  );
}

export function WorkoutColorPicker({
  value,
  onChange,
}: WorkoutColorPickerProps) {
  const labelId = useId();

  return (
    <Box>
      <Typography
        id={labelId}
        variant="body2"
        color="text.secondary"
        sx={{ mb: 1 }}
      >
        Workout color
      </Typography>
      <RadioGroup
        row
        aria-labelledby={labelId}
        value={value}
        onChange={(event) => {
          onChange(event.target.value as WorkoutColor);
        }}
        sx={{ ml: -1 }}
      >
        {WORKOUT_COLORS.map((color) => (
          <Radio
            key={color}
            value={color}
            slotProps={{
              input: {
                'aria-label': `${workoutColors[color].label} color`,
              },
            }}
            icon={<Swatch color={color} selected={false} />}
            checkedIcon={<Swatch color={color} selected />}
            sx={{
              width: 44,
              height: 44,
              p: 0,
              display: 'inline-flex',
              alignItems: 'center',
              justifyContent: 'center',
            }}
          />
        ))}
      </RadioGroup>
    </Box>
  );
}
