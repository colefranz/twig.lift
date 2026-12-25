'use client';

import { IconButton, Stack, TextField, Typography } from '@mui/material';
import type { SessionSetDescription } from '../../core/gym/session-format';
import { useBufferedNumber } from '../../hooks/useBufferedNumber';
import { parseRepsText, parseWeightText } from '../../lib/numeric-input';
import { CloseIcon } from '../AppIcons';

export interface SessionSetRowProps {
  readonly description: SessionSetDescription;
  readonly exerciseName: string;
  readonly inputDisabled: boolean;
  readonly actionsDisabled: boolean;
  readonly onWeightCommit: (weight: number | null) => Promise<void> | void;
  readonly onRepsCommit: (reps: number | null) => Promise<void> | void;
  readonly onAddDrop: () => void;
  readonly onRemove: () => void;
}

function describeSetLabel(
  exerciseName: string,
  description: SessionSetDescription,
): string {
  if (description.kind === 'working') {
    return `${exerciseName} set ${description.setNumber}`;
  }
  if (description.parentSetNumber !== null) {
    return `${exerciseName} set ${description.parentSetNumber} drop ${description.dropNumber}`;
  }
  return `${exerciseName} drop ${description.dropNumber}`;
}

export function SessionSetRow({
  description,
  exerciseName,
  inputDisabled,
  actionsDisabled,
  onWeightCommit,
  onRepsCommit,
  onAddDrop,
  onRemove,
}: SessionSetRowProps) {
  const weight = useBufferedNumber({
    value: description.set.weight,
    parse: parseWeightText,
    onCommit: onWeightCommit,
  });
  const reps = useBufferedNumber({
    value: description.set.reps,
    parse: parseRepsText,
    onCommit: onRepsCommit,
  });
  const label = describeSetLabel(exerciseName, description);
  const setNumberLabel =
    description.kind === 'drop' ? '↳' : `Set ${description.setNumber}`;
  const hasActions = description.canAddDrop || description.canDelete;

  return (
    <Stack
      spacing={0.5}
      sx={{
        minWidth: 0,
        pl: description.kind === 'drop' ? 3 : 0,
      }}
    >
      <Stack
        direction="row"
        sx={{
          alignItems: 'center',
          gap: 1,
          minWidth: 0,
        }}
      >
        <Typography
          variant="body2"
          aria-hidden={description.kind === 'drop'}
          sx={{
            width: description.kind === 'drop' ? 20 : 44,
            flexShrink: 0,
          }}
        >
          {setNumberLabel}
        </Typography>
        <TextField
          size="small"
          disabled={inputDisabled}
          value={weight.text}
          onChange={(event) => weight.onChange(event.target.value)}
          onBlur={weight.onBlur}
          sx={{ flex: '1 1 0', minWidth: 0 }}
          slotProps={{
            htmlInput: {
              inputMode: 'decimal',
              'aria-label': `${label} weight`,
              autoComplete: 'off',
              onKeyDown: weight.onKeyDown,
            },
          }}
        />
        <Typography variant="body2" aria-hidden sx={{ flexShrink: 0 }}>
          lbs
        </Typography>
        <Typography variant="body2" aria-hidden sx={{ flexShrink: 0 }}>
          ×
        </Typography>
        <TextField
          size="small"
          disabled={inputDisabled}
          value={reps.text}
          onChange={(event) => reps.onChange(event.target.value)}
          onBlur={reps.onBlur}
          sx={{ flex: '1 1 0', minWidth: 0 }}
          slotProps={{
            htmlInput: {
              inputMode: 'numeric',
              'aria-label': `${label} reps`,
              autoComplete: 'off',
              onKeyDown: reps.onKeyDown,
            },
          }}
        />
      </Stack>
      {hasActions ? (
        <Stack
          direction="row"
          sx={{ justifyContent: 'flex-end', gap: 1, minWidth: 0 }}
        >
          {description.canAddDrop ? (
            <IconButton
              type="button"
              size="small"
              aria-label={`Add drop set to ${label}`}
              disabled={actionsDisabled}
              onClick={onAddDrop}
              sx={{ minWidth: 44, minHeight: 44 }}
            >
              <span aria-hidden>+↓</span>
            </IconButton>
          ) : null}
          {description.canDelete ? (
            <IconButton
              type="button"
              size="small"
              aria-label={`Remove ${label}`}
              disabled={actionsDisabled}
              onClick={onRemove}
              sx={{ minWidth: 44, minHeight: 44 }}
            >
              <CloseIcon fontSize="small" />
            </IconButton>
          ) : null}
        </Stack>
      ) : null}
    </Stack>
  );
}
