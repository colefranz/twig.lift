'use client';

import { RECORD_NAME_MAX_LENGTH } from '@branz/contracts';
import {
  Alert,
  Box,
  Button,
  Dialog,
  DialogActions,
  DialogContent,
  DialogContentText,
  DialogTitle,
  Stack,
  TextField,
} from '@mui/material';
import { useId, useState, type FormEvent } from 'react';
import {
  normalizeWorkoutName,
  workoutNameError,
} from '../../core/gym/template-draft';

export interface DuplicateWorkoutDialogProps {
  readonly initialName: string;
  readonly pending?: boolean;
  readonly error?: string | null;
  readonly onCancel: () => void;
  readonly onDuplicate: (name: string) => void;
}

export function DuplicateWorkoutDialog({
  initialName,
  pending = false,
  error = null,
  onCancel,
  onDuplicate,
}: DuplicateWorkoutDialogProps) {
  const titleId = useId();
  const descriptionId = useId();
  const inputId = useId();
  const [name, setName] = useState(initialName);
  const nameError = workoutNameError(name);

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (nameError !== null || pending) {
      return;
    }
    onDuplicate(normalizeWorkoutName(name));
  };

  return (
    <Dialog
      open
      onClose={() => {
        if (!pending) {
          onCancel();
        }
      }}
      aria-labelledby={titleId}
      aria-describedby={descriptionId}
      maxWidth="xs"
      fullWidth
    >
      <DialogTitle id={titleId}>Save as duplicate</DialogTitle>
      <Box component="form" onSubmit={handleSubmit} noValidate>
        <DialogContent>
          <Stack spacing={2} sx={{ pt: 1 }}>
            <DialogContentText id={descriptionId}>
              Save these exercises as a new workout. The original workout stays
              unchanged.
            </DialogContentText>
            <TextField
              id={inputId}
              autoFocus
              fullWidth
              required
              label="Workout name"
              value={name}
              onChange={(event) => setName(event.target.value)}
              error={nameError !== null}
              helperText={nameError ?? undefined}
              slotProps={{ htmlInput: { maxLength: RECORD_NAME_MAX_LENGTH } }}
            />
            {error ? <Alert severity="error">{error}</Alert> : null}
          </Stack>
        </DialogContent>
        <DialogActions>
          <Button
            type="button"
            color="secondary"
            onClick={onCancel}
            disabled={pending}
          >
            Cancel
          </Button>
          <Button
            type="submit"
            variant="contained"
            disabled={nameError !== null || pending}
          >
            Save duplicate
          </Button>
        </DialogActions>
      </Box>
    </Dialog>
  );
}
