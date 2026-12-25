'use client';

import type { SessionExercise } from '@branz/contracts';
import {
  Box,
  ButtonBase,
  Card,
  IconButton,
  Stack,
  Typography,
} from '@mui/material';
import { useId } from 'react';
import {
  countLoggedWorkingSets,
  describeSessionSets,
  formatLastPerformance,
} from '../../core/gym/session-format';
import { useLastPerformance } from '../../hooks/useGymQueries';
import { CloseIcon } from '../AppIcons';
import { SessionSetRow } from './SessionSetRow';

export interface SessionExerciseCardProps {
  readonly exerciseEntry: SessionExercise;
  readonly exerciseName: string;
  readonly expanded: boolean;
  readonly inputDisabled: boolean;
  readonly structuralDisabled: boolean;
  readonly onToggle: () => void;
  readonly onRemove: () => void;
  readonly onSetWeight: (
    setId: string,
    weight: number | null,
  ) => Promise<void> | void;
  readonly onSetReps: (
    setId: string,
    reps: number | null,
  ) => Promise<void> | void;
  readonly onAddDrop: (parentSetId: string) => void;
  readonly onRemoveSet: (setId: string) => void;
}

function loggedSetsLabel(count: number): string {
  return `${count} ${count === 1 ? 'set' : 'sets'} logged`;
}

export function SessionExerciseCard({
  exerciseEntry,
  exerciseName,
  expanded,
  inputDisabled,
  structuralDisabled,
  onToggle,
  onRemove,
  onSetWeight,
  onSetReps,
  onAddDrop,
  onRemoveSet,
}: SessionExerciseCardProps) {
  const headerButtonId = useId();
  const panelId = useId();
  const lastPerformanceQuery = useLastPerformance(exerciseEntry.exerciseId);
  const lastPerformance = formatLastPerformance(
    lastPerformanceQuery.data?.sets,
  );
  const sets = describeSessionSets(exerciseEntry.sets);
  const loggedSets = countLoggedWorkingSets(exerciseEntry.sets);

  return (
    <Card variant="outlined" component="article" aria-label={exerciseName}>
      <Stack direction="row" sx={{ alignItems: 'center', gap: 0.5, pr: 1 }}>
        <Typography
          component="h2"
          variant="subtitle1"
          sx={{ flexGrow: 1, minWidth: 0, m: 0 }}
        >
          <ButtonBase
            id={headerButtonId}
            type="button"
            aria-expanded={expanded}
            aria-controls={panelId}
            onClick={onToggle}
            sx={{
              display: 'flex',
              width: '100%',
              minWidth: 0,
              minHeight: 48,
              alignItems: 'center',
              justifyContent: 'space-between',
              textAlign: 'left',
              borderRadius: 2,
              gap: 1,
              px: 1.5,
              py: 1,
            }}
          >
            <Stack
              direction="row"
              sx={{ alignItems: 'center', gap: 1, minWidth: 0 }}
            >
              <Typography
                component="span"
                aria-hidden
                sx={{ color: 'text.secondary', width: 14, flexShrink: 0 }}
              >
                {expanded ? '▾' : '▸'}
              </Typography>
              <Typography component="span" variant="subtitle1" noWrap>
                {exerciseName}
              </Typography>
            </Stack>
            <Typography
              component="span"
              variant="body2"
              color="text.secondary"
              sx={{ flexShrink: 0 }}
            >
              {loggedSetsLabel(loggedSets)}
            </Typography>
          </ButtonBase>
        </Typography>
        <IconButton
          type="button"
          aria-label={`Remove ${exerciseName}`}
          size="small"
          disabled={structuralDisabled}
          onClick={onRemove}
          sx={{ minWidth: 44, minHeight: 44 }}
        >
          <CloseIcon fontSize="small" />
        </IconButton>
      </Stack>
      <Box
        id={panelId}
        role="region"
        aria-labelledby={headerButtonId}
        sx={{
          display: expanded ? 'block' : 'none',
          px: 1.5,
          pb: 2,
          pt: 0.5,
        }}
      >
        {lastPerformance ? (
          <Typography variant="body2" sx={{ mb: 1 }}>
            Last: {lastPerformance}
          </Typography>
        ) : null}
        <Stack spacing={1}>
          {sets.map((description) => (
            <SessionSetRow
              key={description.set.id}
              description={description}
              exerciseName={exerciseName}
              inputDisabled={inputDisabled}
              actionsDisabled={structuralDisabled}
              onWeightCommit={(weight) =>
                onSetWeight(description.set.id, weight)
              }
              onRepsCommit={(reps) => onSetReps(description.set.id, reps)}
              onAddDrop={() => onAddDrop(description.set.id)}
              onRemove={() => onRemoveSet(description.set.id)}
            />
          ))}
        </Stack>
      </Box>
    </Card>
  );
}
