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
import { Fragment, useId, type ReactNode } from 'react';
import {
  countLoggedWorkingSets,
  describeSessionSets,
  formatLastPerformance,
  type SessionSetDescription,
} from '../../core/gym/session-format';
import { suggestedWeightForSet } from '../../core/gym/set-prefill';
import { useLastPerformance } from '../../hooks/useGymQueries';
import { CloseIcon } from '../AppIcons';

export interface SessionExerciseCardProps {
  readonly exerciseEntry: SessionExercise;
  readonly exerciseName: string;
  readonly expanded: boolean;
  readonly structuralDisabled: boolean;
  readonly onToggle: () => void;
  readonly onRemove?: () => void;
  readonly trackingTypeControl?: ReactNode;
  readonly renderSetRow: (
    description: SessionSetDescription,
    suggestedWeight: number | null,
  ) => ReactNode;
}

function loggedSetsLabel(count: number): string {
  return `${count} ${count === 1 ? 'set' : 'sets'} logged`;
}

export function SessionExerciseCard({
  exerciseEntry,
  exerciseName,
  expanded,
  structuralDisabled,
  onToggle,
  onRemove,
  trackingTypeControl,
  renderSetRow,
}: SessionExerciseCardProps) {
  const headerButtonId = useId();
  const panelId = useId();
  const trackingType = exerciseEntry.trackingType;
  const lastPerformanceQuery = useLastPerformance(exerciseEntry.exerciseId);
  const lastPerformanceSets = lastPerformanceQuery.data?.sets ?? null;
  const lastPerformance = formatLastPerformance(
    lastPerformanceSets,
    lastPerformanceQuery.data?.trackingType,
  );
  const sets = describeSessionSets(exerciseEntry.sets, trackingType);
  const loggedSets = countLoggedWorkingSets(exerciseEntry.sets, trackingType);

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
              sx={{
                flexShrink: 0,
                color: loggedSets > 0 ? 'primary.main' : 'text.secondary',
              }}
            >
              {loggedSetsLabel(loggedSets)}
            </Typography>
          </ButtonBase>
        </Typography>
        <IconButton
          type="button"
          aria-label={`Remove ${exerciseName}`}
          size="small"
          disabled={structuralDisabled || !onRemove}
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
        {lastPerformance || trackingTypeControl ? (
          <Stack
            direction="row"
            sx={{
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: 1,
              mb: 1,
              minHeight: 32,
            }}
          >
            {lastPerformance ? (
              <Typography variant="body2">Last: {lastPerformance}</Typography>
            ) : (
              <span />
            )}
            {trackingTypeControl}
          </Stack>
        ) : null}
        <Stack spacing={1}>
          {sets.map((description) => {
            const suggestedWeight = suggestedWeightForSet({
              trackingType,
              sets: exerciseEntry.sets,
              targetSetId: description.set.id,
              lastPerformanceSets,
            });
            return (
              <Fragment key={description.set.id}>
                {renderSetRow(description, suggestedWeight)}
              </Fragment>
            );
          })}
        </Stack>
      </Box>
    </Card>
  );
}
