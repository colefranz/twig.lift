'use client';

import type { SessionSet, TrackingType } from '@branz/contracts';
import { Typography } from '@mui/material';
import { useRef, useState } from 'react';
import type { SessionSetDescription } from '../../core/gym/session-format';
import {
  useBufferedNumber,
  type BufferedNumberInput,
} from '../../hooks/useBufferedNumber';
import {
  parseDurationText,
  parseRepsText,
  parseWeightText,
} from '../../lib/numeric-input';
import { SessionSetRow, SessionSetValueField } from './SessionSetRow';

interface SetInputsProps {
  readonly trackingType: TrackingType;
  readonly label: string;
  readonly set: SessionSet;
  readonly disabled: boolean;
  readonly suggestedWeight: number | null;
  readonly onWeightTouched?: () => void;
  readonly onWeightCommit?: (weight: number | null) => Promise<void> | void;
  readonly onRepsCommit?: (reps: number | null) => Promise<void> | void;
  readonly onDurationCommit?: (duration: number | null) => Promise<void> | void;
}

function SetInputs({
  trackingType,
  label,
  set,
  disabled,
  suggestedWeight,
  onWeightTouched,
  onWeightCommit,
  onRepsCommit,
  onDurationCommit,
}: SetInputsProps) {
  const weight = useBufferedNumber({
    value: set.weight ?? suggestedWeight,
    parse: parseWeightText,
    onCommit: onWeightCommit,
  });
  const weightInput: BufferedNumberInput = {
    ...weight,
    onChange: (text) => {
      if (suggestedWeight === null) {
        onWeightTouched?.();
      } else {
        const parsed = parseWeightText(text);
        if (parsed.status !== 'valid' || parsed.value !== suggestedWeight) {
          onWeightTouched?.();
        }
      }
      weight.onChange(text);
    },
  };
  const reps = useBufferedNumber({
    value: set.reps,
    parse: parseRepsText,
    onCommit: onRepsCommit,
  });
  const duration = useBufferedNumber({
    value: set.duration,
    parse: parseDurationText,
    onCommit: onDurationCommit,
  });

  if (trackingType === 'reps_only') {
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

  if (trackingType === 'time') {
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

  return (
    <>
      <SessionSetValueField
        label={`${label} weight`}
        inputMode="decimal"
        input={weightInput}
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

export interface TrackingSetRowProps {
  readonly trackingType: TrackingType;
  readonly description: SessionSetDescription;
  readonly exerciseName: string;
  readonly inputDisabled: boolean;
  readonly actionsDisabled: boolean;
  readonly suggestedWeight?: number | null;
  readonly onWeightCommit?: (weight: number | null) => Promise<void> | void;
  readonly onRepsCommit?: (
    reps: number | null,
    weightPrefill?: number | null,
  ) => Promise<void> | void;
  readonly onDurationCommit?: (duration: number | null) => Promise<void> | void;
  readonly onAddDrop?: () => void;
  readonly onRemove?: () => void;
}

export function TrackingSetRow({
  trackingType,
  description,
  exerciseName,
  inputDisabled,
  actionsDisabled,
  suggestedWeight,
  onWeightCommit,
  onRepsCommit,
  onDurationCommit,
  onAddDrop,
  onRemove,
}: TrackingSetRowProps) {
  const rowKey = `${description.set.id}:${trackingType}`;
  const [touchedRowKey, setTouchedRowKey] = useState<string | null>(null);
  const prefillPendingRef = useRef<string | null>(null);
  const weightTouched = touchedRowKey === rowKey;
  const markWeightTouched = () => setTouchedRowKey(rowKey);
  const displayedSuggestion =
    description.set.weight === null && !weightTouched && suggestedWeight != null
      ? suggestedWeight
      : null;
  const handleWeightCommit = onWeightCommit
    ? (value: number | null) => {
        markWeightTouched();
        return onWeightCommit(value);
      }
    : undefined;
  const handleRepsCommit = onRepsCommit
    ? (reps: number | null) => {
        const includePrefill =
          displayedSuggestion !== null && prefillPendingRef.current !== rowKey;
        if (includePrefill) {
          prefillPendingRef.current = rowKey;
        }
        let result: Promise<void> | void;
        try {
          result = onRepsCommit(
            reps,
            includePrefill ? displayedSuggestion : null,
          );
        } catch (error: unknown) {
          if (includePrefill) {
            prefillPendingRef.current = null;
          }
          throw error;
        }
        if (!includePrefill || result === undefined) {
          return result;
        }
        return result.then(
          () => {},
          (error: unknown) => {
            prefillPendingRef.current = null;
            throw error;
          },
        );
      }
    : undefined;

  return (
    <SessionSetRow
      description={description}
      exerciseName={exerciseName}
      actionsDisabled={actionsDisabled}
      onAddDrop={onAddDrop}
      onRemove={onRemove}
      renderInputs={(label) => (
        <SetInputs
          key={trackingType}
          trackingType={trackingType}
          label={label}
          set={description.set}
          disabled={inputDisabled}
          suggestedWeight={displayedSuggestion}
          onWeightTouched={markWeightTouched}
          onWeightCommit={handleWeightCommit}
          onRepsCommit={handleRepsCommit}
          onDurationCommit={onDurationCommit}
        />
      )}
    />
  );
}
