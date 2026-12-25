'use client';

import {
  Alert,
  Box,
  Button,
  Card,
  CardContent,
  Container,
  Stack,
  TextField,
  Typography,
} from '@mui/material';
import { useMutation } from '@tanstack/react-query';
import { useState, type FormEvent } from 'react';
import { AppLoadingOverlay } from '../../components/AppLoadingOverlay';
import { BackupRestorePanel } from '../../components/BackupRestorePanel';
import { StorageErrorState } from '../../components/StorageErrorState';
import { InstallGuidance } from '../../components/onboarding/InstallGuidance';
import { useRequireUser } from '../../hooks/useRequireUser';
import { useSignOut } from '../../hooks/useSignOut';
import { activateAccount, useActiveAccount } from '../../lib/auth';
import { useIsStandalone } from '../../lib/pwa/standalone';
import { useStorageState } from '../../lib/storage/storage-context';

export default function AccountPage() {
  const { user, isLoading, isError, errorMessage, retry } = useRequireUser();
  const activeAccount = useActiveAccount();
  const storageState = useStorageState();
  const accounts =
    storageState.status === 'ready' ? storageState.runtime.account : null;
  const signOut = useSignOut();
  const isStandalone = useIsStandalone();
  const [nameDraft, setNameDraft] = useState<string | null>(null);

  const renameMutation = useMutation({
    mutationFn: async (name: string) => {
      if (!accounts) {
        throw new Error('Local storage is not available in this browser.');
      }
      if (!activeAccount) {
        throw new Error('Account is not available.');
      }
      return accounts.rename(activeAccount.id, { name });
    },
    onSuccess: (updated) => {
      activateAccount(updated);
      setNameDraft(null);
    },
  });

  if (isError) {
    return (
      <StorageErrorState
        message={
          errorMessage ?? 'Local storage is not available in this browser.'
        }
        onRetry={retry}
      />
    );
  }

  if (isLoading || typeof user !== 'string' || !activeAccount) {
    return <AppLoadingOverlay />;
  }

  const name = nameDraft ?? activeAccount.name;
  const isDirty = name.trim() !== activeAccount.name;
  const isRenaming = renameMutation.isPending;

  const handleRename = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();

    const trimmed = name.trim();
    if (!trimmed || !isDirty || isRenaming) {
      return;
    }

    renameMutation.mutate(trimmed);
  };

  return (
    <Container maxWidth="sm" sx={{ py: 4 }}>
      <Stack spacing={3}>
        <Typography component="h1" variant="h5" sx={{ fontWeight: 600 }}>
          Account
        </Typography>

        <Card variant="outlined">
          <CardContent>
            <Stack component="form" onSubmit={handleRename} spacing={2}>
              <Box>
                <Typography variant="subtitle1">Name</Typography>
                <Typography variant="body2" color="text.secondary">
                  Shown on this device.
                </Typography>
              </Box>
              <TextField
                fullWidth
                label="Name"
                value={name}
                disabled={isRenaming}
                slotProps={{ htmlInput: { maxLength: 60 } }}
                onChange={(event) => {
                  setNameDraft(event.target.value);
                  if (renameMutation.error) {
                    renameMutation.reset();
                  }
                }}
              />
              {renameMutation.error && (
                <Alert severity="error">{renameMutation.error.message}</Alert>
              )}
              <Stack direction="row" sx={{ justifyContent: 'flex-end' }}>
                <Button
                  type="submit"
                  variant="contained"
                  size="small"
                  disabled={!name.trim() || !isDirty || isRenaming}
                >
                  Save name
                </Button>
              </Stack>
            </Stack>
          </CardContent>
        </Card>

        <BackupRestorePanel />

        {!isStandalone && (
          <Card variant="outlined">
            <CardContent>
              <Stack spacing={1.5}>
                <Typography variant="subtitle1">Install app</Typography>
                <InstallGuidance />
              </Stack>
            </CardContent>
          </Card>
        )}

        <Card variant="outlined">
          <CardContent>
            <Stack spacing={1.5}>
              <Typography variant="subtitle1">Sign out</Typography>
              <Stack direction="row" sx={{ justifyContent: 'flex-end' }}>
                <Button variant="outlined" onClick={signOut}>
                  Sign out
                </Button>
              </Stack>
            </Stack>
          </CardContent>
        </Card>
      </Stack>
    </Container>
  );
}
