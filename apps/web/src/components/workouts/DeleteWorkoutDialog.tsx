'use client';

import type { WorkoutTemplate } from '@branz/contracts';
import {
  Button,
  Dialog,
  DialogActions,
  DialogContent,
  DialogContentText,
  DialogTitle,
} from '@mui/material';
import { useId } from 'react';

export interface DeleteWorkoutDialogProps {
  readonly template: WorkoutTemplate | null;
  readonly pending: boolean;
  readonly onCancel: () => void;
  readonly onConfirm: () => void;
}

function deleteMessage(template: WorkoutTemplate | null): string {
  if (!template) {
    return '';
  }
  return `Delete ${template.name}? Sessions already logged are not affected.`;
}

export function DeleteWorkoutDialog({
  template,
  pending,
  onCancel,
  onConfirm,
}: DeleteWorkoutDialogProps) {
  const titleId = useId();

  return (
    <Dialog
      open={template !== null}
      onClose={onCancel}
      aria-labelledby={titleId}
      maxWidth="xs"
      fullWidth
    >
      <DialogTitle id={titleId}>Delete workout?</DialogTitle>
      <DialogContent>
        <DialogContentText>{deleteMessage(template)}</DialogContentText>
      </DialogContent>
      <DialogActions>
        <Button color="secondary" onClick={onCancel}>
          Cancel
        </Button>
        <Button
          color="error"
          variant="contained"
          onClick={onConfirm}
          disabled={pending}
        >
          Delete
        </Button>
      </DialogActions>
    </Dialog>
  );
}
