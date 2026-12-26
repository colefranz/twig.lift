'use client';

import type { WorkoutSession } from '@branz/contracts';
import {
  Box,
  Button,
  ButtonBase,
  Card,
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
                  <ButtonBase
                    component={Link}
                    href={sessionHref(session.id)}
                    onClick={onClose}
                    sx={{
                      display: 'flex',
                      width: '100%',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      gap: 2,
                      px: 2,
                      py: 1.5,
                      textAlign: 'left',
                    }}
                  >
                    <Box sx={{ minWidth: 0 }}>
                      <Typography
                        component="span"
                        variant="subtitle1"
                        sx={{ display: 'block' }}
                      >
                        {session.name}
                      </Typography>
                      <Typography
                        component="span"
                        variant="body2"
                        color="text.secondary"
                        sx={{ display: 'block' }}
                      >
                        {formatSessionDate(sessionTimestamp(session))}
                      </Typography>
                    </Box>
                    <Typography
                      component="span"
                      variant="body2"
                      color="text.secondary"
                      sx={{ flexShrink: 0 }}
                    >
                      {formatExerciseCount(session.exercises.length)}
                    </Typography>
                  </ButtonBase>
                </Card>
              </Box>
            ))}
          </Stack>
        </Stack>
      </DialogContent>
      <DialogActions>
        <Button type="button" onClick={onClose}>
          Cancel
        </Button>
      </DialogActions>
    </Dialog>
  );
}
