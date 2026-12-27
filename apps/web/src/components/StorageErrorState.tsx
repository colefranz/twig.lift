'use client';

import { Alert, Button, Container, Stack, Typography } from '@mui/material';
import Link from 'next/link';

export interface StorageErrorStateProps {
  readonly message: string;
  readonly onRetry: () => void;
}

export function StorageErrorState({
  message,
  onRetry,
}: StorageErrorStateProps) {
  return (
    <Container maxWidth="sm" sx={{ py: 4 }}>
      <Stack spacing={2}>
        <Typography component="h1" variant="h5" sx={{ fontWeight: 600 }}>
          Storage unavailable
        </Typography>
        <Alert severity="error">{message}</Alert>
        <Stack direction="row" spacing={1} useFlexGap sx={{ flexWrap: 'wrap' }}>
          <Button variant="contained" onClick={onRetry}>
            Retry
          </Button>
          <Button
            variant="outlined"
            color="primary"
            onClick={() => {
              window.location.reload();
            }}
          >
            Reload
          </Button>
          <Button
            component={Link}
            href="/home"
            variant="outlined"
            color="secondary"
          >
            Home
          </Button>
        </Stack>
      </Stack>
    </Container>
  );
}
