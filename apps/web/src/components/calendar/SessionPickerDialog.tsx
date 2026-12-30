'use client';

import type { WorkoutSession } from '@branz/contracts';
import {
  Box,
  Button,
  Card,
  CardActionArea,
  CardContent,
  Dialog,
  DialogActions,
  DialogContent,
  DialogContentText,
  DialogTitle,
  Stack,
  Typography,
} from '@mui/material';
import Link from 'next/link';
import { useId } from 'react';
import { sessionTimestamp } from '../../core/gym';
import { formatSessionDate } from '../../lib/format-date';
import { formatExerciseCount } from '../../lib/format-exercise-count';
import { WorkoutColorDot } from '../WorkoutColorDot';
import { formatDayLabel } from './day-label';
import { sessionHref } from './session-href';

export interface SessionPickerDialogProps {
  readonly dayKey: string;
  readonly sessions: readonly WorkoutSession[];
  readonly onClose: () => void;
}

export function SessionPickerDialog({
  dayKey,
  sessions,
  onClose,
}: SessionPickerDialogProps) {
  const titleId = useId();
  const descriptionId = useId();

  return (
    <Dialog
      open
      onClose={onClose}
      aria-labelledby={titleId}
      aria-describedby={descriptionId}
      maxWidth="xs"
      fullWidth
    >
      <DialogTitle id={titleId}>{formatDayLabel(dayKey)}</DialogTitle>
      <DialogContent>
        <Stack spacing={2} sx={{ pt: 1 }}>
          <DialogContentText id={descriptionId}>
            Choose a workout to open.
          </DialogContentText>
          <Stack
            component="ul"
            spacing={1}
            sx={{ listStyle: 'none', m: 0, p: 0 }}
          >
            {sessions.map((session) => (
              <Box component="li" key={session.id}>
                <Card variant="outlined">
                  <CardActionArea
                    component={Link}
                    href={sessionHref(session.id)}
                    onClick={onClose}
                  >
                    <CardContent>
                      <Stack
                        direction="row"
                        spacing={2}
                        sx={{
                          alignItems: 'center',
                          justifyContent: 'space-between',
                        }}
                      >
                        <Stack spacing={0.25} sx={{ minWidth: 0 }}>
                          <Stack
                            direction="row"
                            spacing={1}
                            sx={{ alignItems: 'center', minWidth: 0 }}
                          >
                            <WorkoutColorDot color={session.color} />
                            <Typography component="span" variant="subtitle1">
                              {session.name}
                            </Typography>
                          </Stack>
                          <Typography
                            component="span"
                            variant="body2"
                            color="text.secondary"
                          >
                            {formatSessionDate(sessionTimestamp(session))}
                          </Typography>
                        </Stack>
                        <Typography
                          component="span"
                          variant="body2"
                          color="text.secondary"
                          sx={{ flexShrink: 0 }}
                        >
                          {formatExerciseCount(session.exercises.length)}
                        </Typography>
                      </Stack>
                    </CardContent>
                  </CardActionArea>
                </Card>
              </Box>
            ))}
          </Stack>
        </Stack>
      </DialogContent>
      <DialogActions>
        <Button type="button" color="secondary" onClick={onClose}>
          Cancel
        </Button>
      </DialogActions>
    </Dialog>
  );
}
