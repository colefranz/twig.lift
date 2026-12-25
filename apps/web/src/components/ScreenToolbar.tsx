'use client';

import { Box, Stack, Typography } from '@mui/material';
import type { ReactNode } from 'react';
import { APP_HEADER_TOP } from '../lib/app-header';

export interface ScreenToolbarProps {
  readonly leading?: ReactNode;
  readonly title?: string;
  readonly actions?: ReactNode;
}

export function ScreenToolbar({ leading, title, actions }: ScreenToolbarProps) {
  return (
    <Box
      sx={{
        position: 'sticky',
        top: APP_HEADER_TOP,
        zIndex: (theme) => theme.zIndex.appBar - 1,
        backgroundColor: 'background.default',
        borderBottom: 1,
        borderColor: 'divider',
      }}
    >
      <Stack
        direction="row"
        sx={{
          maxWidth: 600,
          mx: 'auto',
          px: 2,
          minHeight: 56,
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: 2,
        }}
      >
        <Stack
          direction="row"
          sx={{ alignItems: 'center', minWidth: 0, gap: 1.5 }}
        >
          {leading}
          {title ? (
            <Typography component="h1" variant="h5" sx={{ fontWeight: 600 }}>
              {title}
            </Typography>
          ) : null}
        </Stack>
        {actions ? (
          <Stack direction="row" sx={{ alignItems: 'center', gap: 1 }}>
            {actions}
          </Stack>
        ) : null}
      </Stack>
    </Box>
  );
}
