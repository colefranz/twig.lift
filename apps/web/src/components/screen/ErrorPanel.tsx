'use client';

import { Alert, Button, Stack, Typography } from '@mui/material';
import Link from 'next/link';

export interface ErrorPanelBackLink {
  readonly href: string;
  readonly label: string;
}

export interface ErrorPanelProps {
  readonly message: string;
  readonly description?: string;
  readonly severity?: 'error' | 'warning';
  readonly onRetry?: () => void;
  readonly back?: ErrorPanelBackLink;
}

export function ErrorPanel({
  message,
  description,
  severity = 'error',
  onRetry,
  back,
}: ErrorPanelProps) {
  return (
    <Stack spacing={2}>
      <Alert severity={severity}>{message}</Alert>
      {description ? (
        <Typography color="text.secondary">{description}</Typography>
      ) : null}
      {onRetry || back ? (
        <Stack direction="row" sx={{ gap: 1 }}>
          {onRetry ? (
            <Button
              variant="contained"
              color="primary"
              size="small"
              onClick={onRetry}
            >
              Try again
            </Button>
          ) : null}
          {back ? (
            <Button
              component={Link}
              href={back.href}
              variant="outlined"
              color="secondary"
              size="small"
            >
              {back.label}
            </Button>
          ) : null}
        </Stack>
      ) : null}
    </Stack>
  );
}
