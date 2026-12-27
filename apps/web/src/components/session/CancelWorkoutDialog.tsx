'use client';

import {
  Button,
  Dialog,
  DialogActions,
  DialogContent,
  DialogContentText,
  DialogTitle,
} from '@mui/material';
import { useId } from 'react';

export interface CancelWorkoutDialogProps {
  readonly open: boolean;
  readonly pending?: boolean;
  readonly onClose: () => void;
  readonly onConfirm: () => void;
}

export function CancelWorkoutDialog({
  open,
  pending = false,
  onClose,
  onConfirm,
}: CancelWorkoutDialogProps) {
  const titleId = useId();
  const descriptionId = useId();

  return (
    <Dialog
      open={open}
      onClose={() => {
        if (!pending) {
          onClose();
        }
      }}
      aria-labelledby={titleId}
      aria-describedby={descriptionId}
      maxWidth="xs"
      fullWidth
    >
      <DialogTitle id={titleId}>Cancel this workout?</DialogTitle>
      <DialogContent>
        <DialogContentText id={descriptionId}>
          All logged sets will be discarded. This workout will not be saved to
          history.
        </DialogContentText>
      </DialogContent>
      <DialogActions>
        <Button color="secondary" onClick={onClose} disabled={pending}>
          Keep going
        </Button>
        <Button
          color="error"
          variant="contained"
          onClick={onConfirm}
          disabled={pending}
        >
          Cancel workout
        </Button>
      </DialogActions>
    </Dialog>
  );
}
