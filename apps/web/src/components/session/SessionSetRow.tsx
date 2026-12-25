'use client';

import { Box, IconButton, TextField, Typography } from '@mui/material';
import type { KeyboardEvent } from 'react';
import type { SessionSetDescription } from '../../core/gym/session-format';
import {
  useBufferedNumber,
  type BufferedNumberInput,
} from '../../hooks/useBufferedNumber';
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

interface SetValueFieldProps {
  readonly label: string;
  readonly inputMode: 'decimal' | 'numeric';
  readonly input: BufferedNumberInput;
  readonly disabled: boolean;
  readonly onKeyDown: (event: KeyboardEvent<HTMLInputElement>) => void;
}

function SetValueField({
  label,
  inputMode,
  input,
  disabled,
  onKeyDown,
}: SetValueFieldProps) {
  return (
    <TextField
      size="small"
      disabled={disabled}
      value={input.text}
      onChange={(event) => input.onChange(event.target.value)}
      onBlur={input.onBlur}
      sx={{
        flex: 1,
        minWidth: 0,
        '& input': {
          textAlign: 'center',
        },
      }}
      slotProps={{
        htmlInput: {
          inputMode,
          'aria-label': label,
          autoComplete: 'off',
          onKeyDown,
        },
      }}
    />
  );
}

const FOCUS_NEXT_TIMEOUT_MS = 3000;
const SET_INPUT_SELECTOR = 'article input';

function visibleSetInputs(): HTMLInputElement[] {
  return Array.from(
    document.querySelectorAll<HTMLInputElement>(SET_INPUT_SELECTOR),
  ).filter((input) => !input.disabled && input.getClientRects().length > 0);
}

function focusNextSetInput(current: HTMLInputElement): boolean {
  const inputs = visibleSetInputs();
  const index = inputs.indexOf(current);
  if (index === -1) {
    return false;
  }
  const next = inputs[index + 1];
  if (!next) {
    return false;
  }
  next.focus();
  return true;
}

function moveToNextSetInput(current: HTMLInputElement): void {
  if (focusNextSetInput(current)) {
    return;
  }
  const observer = new MutationObserver(() => {
    if (focusNextSetInput(current)) {
      stop();
    }
  });
  const timeout = window.setTimeout(stop, FOCUS_NEXT_TIMEOUT_MS);
  function stop() {
    observer.disconnect();
    window.clearTimeout(timeout);
  }
  observer.observe(document.body, { childList: true, subtree: true });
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

  const handleKeyDown =
    (
      input: BufferedNumberInput,
    ): ((event: KeyboardEvent<HTMLInputElement>) => void) =>
    (event) => {
      input.onKeyDown(event);
      if (event.key === 'Enter') {
        moveToNextSetInput(event.currentTarget);
      }
    };

  return (
    <Box
      sx={{
        display: 'flex',
        alignItems: 'center',
        gap: 1,
        minWidth: 0,
        pl: description.kind === 'drop' ? 3 : 0,
      }}
    >
      <Typography
        variant="body2"
        aria-hidden={description.kind === 'drop'}
        noWrap
        sx={{ flexShrink: 0 }}
      >
        {setNumberLabel}
      </Typography>
      <SetValueField
        label={`${label} weight`}
        inputMode="decimal"
        input={weight}
        disabled={inputDisabled}
        onKeyDown={handleKeyDown(weight)}
      />
      <Typography variant="body2" aria-hidden sx={{ flexShrink: 0 }}>
        lbs
      </Typography>
      <Typography variant="body2" aria-hidden sx={{ flexShrink: 0 }}>
        ×
      </Typography>
      <SetValueField
        label={`${label} reps`}
        inputMode="numeric"
        input={reps}
        disabled={inputDisabled}
        onKeyDown={handleKeyDown(reps)}
      />
      <IconButton
        type="button"
        size="small"
        aria-label={`Add drop set to ${label}`}
        disabled={!description.canAddDrop || actionsDisabled}
        onClick={onAddDrop}
        sx={{ flexShrink: 0 }}
      >
        <span aria-hidden>+↓</span>
      </IconButton>
      <IconButton
        type="button"
        size="small"
        aria-label={`Remove ${label}`}
        disabled={!description.canDelete || actionsDisabled}
        onClick={onRemove}
        sx={{ flexShrink: 0 }}
      >
        <CloseIcon fontSize="small" />
      </IconButton>
    </Box>
  );
}
