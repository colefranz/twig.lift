'use client';

import { Container } from '@mui/material';
import type { ReactNode } from 'react';
import { ScreenToolbar } from '../ScreenToolbar';
import type { PageChrome } from './page-model';

export interface PageShellProps extends PageChrome {
  readonly overlays?: ReactNode;
  readonly children: ReactNode;
}

export function PageShell({
  leading,
  title,
  actions,
  overlays,
  children,
}: PageShellProps) {
  return (
    <>
      <ScreenToolbar leading={leading} title={title} actions={actions} />
      <Container maxWidth="sm" sx={{ py: 3 }}>
        {children}
      </Container>
      {overlays}
    </>
  );
}
