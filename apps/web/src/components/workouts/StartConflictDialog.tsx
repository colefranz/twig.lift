'use client';

import type { WorkoutSession } from '@branz/contracts';
import {
  Alert,
  Button,
  Dialog,
  DialogActions,
  DialogContent,
  DialogContentText,
  DialogTitle,
  Stack,
} from '@mui/material';
import { useId } from 'react';

export interface StartConflictDialogProps {
  readonly open: boolean;
  readonly session: WorkoutSession | null;
  readonly error: string | null;
  readonly pending: boolean;
  readonly onClose: () => void;
  readonly onResume: () => void;
  readonly onDiscard: () => void;
}

function conflictMessage(session: WorkoutSession | null): string {
  if (session) {
    return `${session.name} is already in progress. Starting a new workout replaces the active session.`;
  }
  return 'Another workout is already in progress. Starting a new workout replaces the active session.';
}

export function StartConflictDialog({
  open,
  session,
  error,
  pending,
  onClose,
  onResume,
  onDiscard,
}: StartConflictDialogProps) {
  const titleId = useId();

  return (
    <Dialog
      open={open}
      onClose={onClose}
      aria-labelledby={titleId}
      maxWidth="xs"
      fullWidth
    >
      <DialogTitle id={titleId}>Workout already in progress</DialogTitle>
      <DialogContent>
        <Stack spacing={1.5}>
          <DialogContentText>{conflictMessage(session)}</DialogContentText>
          {error ? <Alert severity="error">{error}</Alert> : null}
        </Stack>
      </DialogContent>
      <DialogActions>
        <Button color="secondary" onClick={onClose}>
          Cancel
        </Button>
        <Button color="primary" variant="outlined" onClick={onResume}>
          Resume
        </Button>
        <Button variant="contained" onClick={onDiscard} disabled={pending}>
          Discard and start
        </Button>
      </DialogActions>
    </Dialog>
  );
}
