'use client';

import type { SessionSet, TrackingType } from '@branz/contracts';
import { Typography } from '@mui/material';
import type { SessionSetDescription } from '../../core/gym/session-format';
import { useBufferedNumber } from '../../hooks/useBufferedNumber';
import {
  parseDurationText,
  parseRepsText,
  parseWeightText,
} from '../../lib/numeric-input';
import { SessionSetRow, SessionSetValueField } from './SessionSetRow';

interface SetInputsProps {
  readonly label: string;
  readonly set: SessionSet;
  readonly disabled: boolean;
  readonly onWeightCommit: (weight: number | null) => Promise<void> | void;
  readonly onRepsCommit: (reps: number | null) => Promise<void> | void;
  readonly onDurationCommit: (duration: number | null) => Promise<void> | void;
}

function WeightedSetInputs({
  label,
  set,
  disabled,
  onWeightCommit,
  onRepsCommit,
}: SetInputsProps) {
  const weight = useBufferedNumber({
    value: set.weight,
    parse: parseWeightText,
    onCommit: onWeightCommit,
  });
  const reps = useBufferedNumber({
    value: set.reps,
    parse: parseRepsText,
    onCommit: onRepsCommit,
  });

  return (
    <>
      <SessionSetValueField
        label={`${label} weight`}
        inputMode="decimal"
        input={weight}
        disabled={disabled}
      />
      <Typography variant="body2" aria-hidden sx={{ flexShrink: 0 }}>
        lbs
      </Typography>
      <Typography variant="body2" aria-hidden sx={{ flexShrink: 0 }}>
        ×
      </Typography>
      <SessionSetValueField
        label={`${label} reps`}
        inputMode="numeric"
        input={reps}
        disabled={disabled}
      />
    </>
  );
}

function RepsOnlySetInputs({
  label,
  set,
  disabled,
  onRepsCommit,
}: SetInputsProps) {
  const reps = useBufferedNumber({
    value: set.reps,
    parse: parseRepsText,
    onCommit: onRepsCommit,
  });

  return (
    <>
      <SessionSetValueField
        label={`${label} reps`}
        inputMode="numeric"
        input={reps}
        disabled={disabled}
      />
      <Typography variant="body2" aria-hidden sx={{ flexShrink: 0 }}>
        reps
      </Typography>
    </>
  );
}

function TimeSetInputs({
  label,
  set,
  disabled,
  onDurationCommit,
}: SetInputsProps) {
  const duration = useBufferedNumber({
    value: set.duration,
    parse: parseDurationText,
    onCommit: onDurationCommit,
  });

  return (
    <>
      <SessionSetValueField
        label={`${label} duration`}
        inputMode="numeric"
        input={duration}
        disabled={disabled}
      />
      <Typography variant="body2" aria-hidden sx={{ flexShrink: 0 }}>
        sec
      </Typography>
    </>
  );
}

export interface TrackingSetRowProps {
  readonly trackingType: TrackingType;
  readonly description: SessionSetDescription;
  readonly exerciseName: string;
  readonly inputDisabled: boolean;
  readonly actionsDisabled: boolean;
  readonly onWeightCommit: (weight: number | null) => Promise<void> | void;
  readonly onRepsCommit: (reps: number | null) => Promise<void> | void;
  readonly onDurationCommit: (duration: number | null) => Promise<void> | void;
  readonly onAddDrop: () => void;
  readonly onRemove: () => void;
}

export function TrackingSetRow({
  trackingType,
  description,
  exerciseName,
  inputDisabled,
  actionsDisabled,
  onWeightCommit,
  onRepsCommit,
  onDurationCommit,
  onAddDrop,
  onRemove,
}: TrackingSetRowProps) {
  return (
    <SessionSetRow
      description={description}
      exerciseName={exerciseName}
      actionsDisabled={actionsDisabled}
      onAddDrop={onAddDrop}
      onRemove={onRemove}
      renderInputs={(label) => {
        if (trackingType === 'reps_only') {
          return (
            <RepsOnlySetInputs
              label={label}
              set={description.set}
              disabled={inputDisabled}
              onWeightCommit={onWeightCommit}
              onRepsCommit={onRepsCommit}
              onDurationCommit={onDurationCommit}
            />
          );
        }
        if (trackingType === 'time') {
          return (
            <TimeSetInputs
              label={label}
              set={description.set}
              disabled={inputDisabled}
              onWeightCommit={onWeightCommit}
              onRepsCommit={onRepsCommit}
              onDurationCommit={onDurationCommit}
            />
          );
        }
        return (
          <WeightedSetInputs
            label={label}
            set={description.set}
            disabled={inputDisabled}
            onWeightCommit={onWeightCommit}
            onRepsCommit={onRepsCommit}
            onDurationCommit={onDurationCommit}
          />
        );
      }}
    />
  );
}
