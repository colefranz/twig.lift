'use client';

import { Alert, Stack, TextField, Typography } from '@mui/material';
import { useState, type FormEvent } from 'react';
import { activateAccount } from '../../lib/auth';
import { useStorageState } from '../../lib/storage/storage-context';
import { OnboardingActions } from './OnboardingActions';
import { useOnboardingNavigation } from './navigation';

export function AccountStep() {
  const { next } = useOnboardingNavigation();
  const storageState = useStorageState();
  const accounts =
    storageState.status === 'ready' ? storageState.runtime.account : null;
  const [name, setName] = useState('');
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();

    const trimmed = name.trim();
    if (!trimmed || pending) {
      return;
    }
    if (!accounts) {
      setError('Local storage is not available in this browser.');
      return;
    }

    setPending(true);
    setError(null);
    try {
      const account = await accounts.findOrCreate({ name: trimmed });
      activateAccount(account);
      next();
    } catch (cause) {
      setError(
        cause instanceof Error
          ? cause.message
          : 'Could not create the account. Please try again.',
      );
    } finally {
      setPending(false);
    }
  };

  return (
    <Stack
      component="form"
      onSubmit={handleSubmit}
      sx={{ flex: 1 }}
      spacing={3}
    >
      <Stack spacing={1.5}>
        <Typography variant="h4" component="h1" tabIndex={-1}>
          What should we call you?
        </Typography>
        <TextField
          autoFocus
          fullWidth
          label="Name"
          value={name}
          disabled={pending}
          helperText="Used to greet you on this device. You can change it later in Account."
          slotProps={{ htmlInput: { maxLength: 60 } }}
          onChange={(event) => {
            setName(event.target.value);
            if (error) {
              setError(null);
            }
          }}
        />
        {error && <Alert severity="error">{error}</Alert>}
      </Stack>

      <OnboardingActions
        primaryLabel="Continue"
        primaryType="submit"
        primaryDisabled={!name.trim() || pending}
        primaryPending={pending}
      />
    </Stack>
  );
}
