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

export interface RemoveExerciseDialogProps {
  readonly open: boolean;
  readonly exerciseName: string;
  readonly disabled: boolean;
  readonly onCancel: () => void;
  readonly onConfirm: () => void;
}

export function RemoveExerciseDialog({
  open,
  exerciseName,
  disabled,
  onCancel,
  onConfirm,
}: RemoveExerciseDialogProps) {
  const titleId = useId();
  const descriptionId = useId();

  return (
    <Dialog
      open={open}
      onClose={onCancel}
      aria-labelledby={titleId}
      aria-describedby={descriptionId}
      maxWidth="xs"
      fullWidth
    >
      <DialogTitle id={titleId}>Skip/replace this today?</DialogTitle>
      <DialogContent>
        <DialogContentText id={descriptionId}>
          Remove {exerciseName} from this workout? Your saved workout stays
          unchanged.
        </DialogContentText>
      </DialogContent>
      <DialogActions>
        <Button color="secondary" onClick={onCancel} disabled={disabled}>
          Cancel
        </Button>
        <Button
          color="error"
          variant="contained"
          onClick={onConfirm}
          disabled={disabled}
        >
          Remove
        </Button>
      </DialogActions>
    </Dialog>
  );
}
