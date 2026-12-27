'use client';

import { Box, IconButton, TextField, Typography } from '@mui/material';
import type { FocusEvent, KeyboardEvent, ReactNode } from 'react';
import type { SessionSetDescription } from '../../core/gym/session-format';
import type { BufferedNumberInput } from '../../hooks/useBufferedNumber';
import { CloseIcon } from '../AppIcons';

export interface SessionSetValueFieldProps {
  readonly label: string;
  readonly inputMode: 'decimal' | 'numeric';
  readonly input: BufferedNumberInput;
  readonly disabled: boolean;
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

export function describeSetLabel(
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

export function SessionSetValueField({
  label,
  inputMode,
  input,
  disabled,
}: SessionSetValueFieldProps) {
  const handleKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    input.onKeyDown(event);
    if (event.key === 'Enter') {
      moveToNextSetInput(event.currentTarget);
    }
  };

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
          onFocus: (event: FocusEvent<HTMLInputElement>) =>
            event.currentTarget.select(),
          onKeyDown: handleKeyDown,
        },
      }}
    />
  );
}

export interface SessionSetRowProps {
  readonly description: SessionSetDescription;
  readonly exerciseName: string;
  readonly actionsDisabled: boolean;
  readonly renderInputs: (setLabel: string) => ReactNode;
  readonly onAddDrop?: () => void;
  readonly onRemove?: () => void;
}

export function SessionSetRow({
  description,
  exerciseName,
  actionsDisabled,
  renderInputs,
  onAddDrop,
  onRemove,
}: SessionSetRowProps) {
  const label = describeSetLabel(exerciseName, description);
  const setNumberLabel =
    description.kind === 'drop' ? '↳' : `Set ${description.setNumber}`;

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
      {renderInputs(label)}
      <IconButton
        type="button"
        size="small"
        aria-label={`Add drop set to ${label}`}
        disabled={!description.canAddDrop || actionsDisabled || !onAddDrop}
        onClick={onAddDrop}
        sx={{ flexShrink: 0 }}
      >
        <span aria-hidden>+↓</span>
      </IconButton>
      <IconButton
        type="button"
        size="small"
        aria-label={`Remove ${label}`}
        disabled={!description.canDelete || actionsDisabled || !onRemove}
        onClick={onRemove}
        sx={{ flexShrink: 0 }}
      >
        <CloseIcon fontSize="small" />
      </IconButton>
    </Box>
  );
}
