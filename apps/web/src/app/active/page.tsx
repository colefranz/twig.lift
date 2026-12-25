'use client';

import { Button, Container, Stack, Typography } from '@mui/material';
import Link from 'next/link';
import { AppLoadingOverlay } from '../../components/AppLoadingOverlay';
import { ScreenToolbar } from '../../components/ScreenToolbar';
import { StorageErrorState } from '../../components/StorageErrorState';
import { useRequireUser } from '../../hooks/useRequireUser';

export default function ActivePage() {
  const { user, isLoading, isError, errorMessage, retry } = useRequireUser();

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

  if (isLoading || typeof user !== 'string') {
    return <AppLoadingOverlay />;
  }

  return (
    <>
      <ScreenToolbar title="Active workout" />
      <Container maxWidth="sm" sx={{ py: 3 }}>
        <Stack spacing={2}>
          <Typography color="text.secondary">
            Your active workout will appear here in an upcoming update.
          </Typography>
          <Button
            component={Link}
            href="/home"
            variant="outlined"
            sx={{ alignSelf: 'flex-start' }}
          >
            Back to home
          </Button>
        </Stack>
      </Container>
    </>
  );
}
