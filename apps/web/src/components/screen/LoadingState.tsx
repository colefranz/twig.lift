'use client';

import { Box, Typography } from '@mui/material';

export interface LoadingStateProps {
  readonly label: string;
}

export function LoadingState({ label }: LoadingStateProps) {
  return (
    <Box
      role="status"
      aria-busy
      aria-label={label}
      sx={{ display: 'flex', justifyContent: 'center', py: 6 }}
    >
      <Typography color="text.secondary">Loading…</Typography>
    </Box>
  );
}
