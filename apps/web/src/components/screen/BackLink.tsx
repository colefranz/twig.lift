'use client';

import { IconButton } from '@mui/material';
import Link from 'next/link';
import { ArrowBackIcon } from '../AppIcons';

export interface BackLinkProps {
  readonly href: string;
  readonly label: string;
}

export function BackLink({ href, label }: BackLinkProps) {
  return (
    <IconButton
      component={Link}
      href={href}
      aria-label={label}
      size="small"
      color="secondary"
      sx={{ minWidth: 44, minHeight: 44 }}
    >
      <ArrowBackIcon fontSize="small" />
    </IconButton>
  );
}
