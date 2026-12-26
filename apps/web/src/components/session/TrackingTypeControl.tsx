'use client';

import type { TrackingType } from '@branz/contracts';
import { Button, IconButton, Menu, MenuItem } from '@mui/material';
import { useId, useState, type MouseEvent } from 'react';
import { MoreIcon } from '../AppIcons';

const TRACKING_TYPE_OPTIONS: readonly {
  readonly value: TrackingType;
  readonly label: string;
}[] = [
  { value: 'weight_reps', label: 'Weight & reps' },
  { value: 'reps_only', label: 'Reps only' },
  { value: 'time', label: 'Time' },
];

export interface TrackingTypeControlProps {
  readonly exerciseName: string;
  readonly value: TrackingType;
  readonly disabled: boolean;
  readonly trigger?: 'text' | 'icon';
  readonly onChange: (trackingType: TrackingType) => void;
}

export function TrackingTypeControl({
  exerciseName,
  value,
  disabled,
  trigger = 'text',
  onChange,
}: TrackingTypeControlProps) {
  const [anchorEl, setAnchorEl] = useState<HTMLElement | null>(null);
  const menuId = useId();
  const open = anchorEl !== null;
  const current =
    TRACKING_TYPE_OPTIONS.find((option) => option.value === value) ??
    TRACKING_TYPE_OPTIONS[0]!;
  const triggerProps = {
    'aria-label': `Tracking type for ${exerciseName}`,
    'aria-haspopup': 'menu' as const,
    'aria-controls': open ? menuId : undefined,
    'aria-expanded': open,
    disabled,
    onClick: (event: MouseEvent<HTMLElement>) =>
      setAnchorEl(event.currentTarget),
  };

  return (
    <>
      {trigger === 'icon' ? (
        <IconButton
          type="button"
          size="small"
          color="inherit"
          {...triggerProps}
          sx={{ minWidth: 44, minHeight: 44, color: 'text.secondary' }}
        >
          <MoreIcon fontSize="small" />
        </IconButton>
      ) : (
        <Button
          type="button"
          size="small"
          color="inherit"
          variant="text"
          {...triggerProps}
          endIcon={<span aria-hidden>▾</span>}
          sx={{
            minHeight: 32,
            px: 1,
            py: 0.25,
            whiteSpace: 'nowrap',
            fontSize: '0.78rem',
            color: 'text.secondary',
          }}
        >
          {current.label}
        </Button>
      )}
      <Menu
        id={menuId}
        anchorEl={anchorEl}
        open={open}
        onClose={() => setAnchorEl(null)}
      >
        {TRACKING_TYPE_OPTIONS.map((option) => (
          <MenuItem
            key={option.value}
            selected={option.value === value}
            onClick={() => {
              setAnchorEl(null);
              if (option.value !== value) {
                onChange(option.value);
              }
            }}
          >
            {option.label}
          </MenuItem>
        ))}
      </Menu>
    </>
  );
}
