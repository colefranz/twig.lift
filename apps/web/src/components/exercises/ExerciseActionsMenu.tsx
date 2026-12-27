'use client';

import { Divider, IconButton, Menu, MenuItem } from '@mui/material';
import { useId, useState, type MouseEvent } from 'react';
import { MoreIcon } from '../AppIcons';

interface MoveOption {
  readonly label: string;
  readonly toIndex: (index: number, count: number) => number;
  readonly disabled: (index: number, count: number) => boolean;
}

const MOVE_OPTIONS: readonly MoveOption[] = [
  {
    label: 'Move up',
    toIndex: (index) => index - 1,
    disabled: (index) => index === 0,
  },
  {
    label: 'Move down',
    toIndex: (index) => index + 1,
    disabled: (index, count) => index === count - 1,
  },
  {
    label: 'Move to top',
    toIndex: () => 0,
    disabled: (index) => index === 0,
  },
  {
    label: 'Move to bottom',
    toIndex: (_index, count) => count - 1,
    disabled: (index, count) => index === count - 1,
  },
];

export interface ExerciseActionsMenuProps {
  readonly exerciseName: string;
  readonly index: number;
  readonly count: number;
  readonly disabled?: boolean;
  readonly onMove?: (toIndex: number) => void;
  readonly onRemove?: () => void;
}

export function ExerciseActionsMenu({
  exerciseName,
  index,
  count,
  disabled = false,
  onMove,
  onRemove,
}: ExerciseActionsMenuProps) {
  const [anchorEl, setAnchorEl] = useState<HTMLElement | null>(null);
  const menuId = useId();
  const open = anchorEl !== null;
  const triggerDisabled = disabled || (!onMove && !onRemove);

  return (
    <>
      <IconButton
        type="button"
        size="small"
        aria-label={`Actions for ${exerciseName}`}
        aria-haspopup="menu"
        aria-controls={open ? menuId : undefined}
        aria-expanded={open}
        disabled={triggerDisabled}
        onClick={(event: MouseEvent<HTMLElement>) =>
          setAnchorEl(event.currentTarget)
        }
        sx={{ minWidth: 44, minHeight: 44 }}
      >
        <MoreIcon fontSize="small" />
      </IconButton>
      <Menu
        id={menuId}
        anchorEl={anchorEl}
        open={open}
        onClose={() => setAnchorEl(null)}
      >
        {onMove
          ? MOVE_OPTIONS.map((option) => (
              <MenuItem
                key={option.label}
                disabled={option.disabled(index, count)}
                onClick={() => {
                  setAnchorEl(null);
                  onMove(option.toIndex(index, count));
                }}
              >
                {option.label}
              </MenuItem>
            ))
          : null}
        {onMove && onRemove ? <Divider /> : null}
        {onRemove ? (
          <MenuItem
            onClick={() => {
              setAnchorEl(null);
              onRemove();
            }}
          >
            Remove
          </MenuItem>
        ) : null}
      </Menu>
    </>
  );
}
