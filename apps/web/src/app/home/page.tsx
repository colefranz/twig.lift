'use client';

import { Container, Stack, Typography } from '@mui/material';
import { AppLoadingOverlay } from '../../components/AppLoadingOverlay';
import { useRequireUser } from '../../hooks/useRequireUser';

export default function HomePage() {
  const { user, isLoading } = useRequireUser();

  if (isLoading || typeof user !== 'string') {
    return <AppLoadingOverlay />;
  }

  return (
    <Container maxWidth="sm" sx={{ py: 4 }}>
      <Stack spacing={3}>
        <Typography component="h1" variant="h5" sx={{ fontWeight: 600 }}>
          Workouts
        </Typography>
        <Typography color="text.secondary">
          Your workouts will appear here.
        </Typography>
      </Stack>
    </Container>
  );
}
