'use client';

import { Box } from '@mui/material';
import { withBasePath } from '../lib/base-path';

interface BrandMarkProps {
  readonly size?: number;
  readonly alt?: string;
}

export function BrandMark({ size = 96, alt = 'twig.lift' }: BrandMarkProps) {
  return (
    <Box
      component="img"
      src={withBasePath('/icons/icon.svg')}
      alt={alt}
      width={size}
      height={size}
      draggable={false}
      sx={{
        display: 'block',
        width: size,
        height: size,
        borderRadius: `${Math.round(size * 0.22)}px`,
        border: 1,
        borderColor: 'divider',
        boxShadow: 2,
      }}
    />
  );
}
