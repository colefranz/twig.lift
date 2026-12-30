'use client';

import type { WorkoutTemplate } from '@branz/contracts';
import {
  Box,
  Button,
  Card,
  CardContent,
  IconButton,
  Menu,
  MenuItem,
  Stack,
  Typography,
} from '@mui/material';
import Link from 'next/link';
import { useId, useState } from 'react';
import { formatExerciseCount } from '../../lib/format-exercise-count';
import { MoreIcon } from '../AppIcons';
import { WorkoutColorDot } from '../WorkoutColorDot';

export interface WorkoutCardProps {
  readonly template: WorkoutTemplate;
  readonly startDisabled?: boolean;
  readonly shareDisabled?: boolean;
  readonly onStart: (template: WorkoutTemplate) => void;
  readonly onShare: (template: WorkoutTemplate) => void;
  readonly onDelete: (template: WorkoutTemplate) => void;
}

export function WorkoutCard({
  template,
  startDisabled = false,
  shareDisabled = false,
  onStart,
  onShare,
  onDelete,
}: WorkoutCardProps) {
  const menuButtonId = useId();
  const menuId = useId();
  const [menuAnchor, setMenuAnchor] = useState<HTMLElement | null>(null);
  const menuOpen = menuAnchor !== null;
  const closeMenu = () => {
    setMenuAnchor(null);
  };

  return (
    <Box component="article" aria-label={template.name}>
      <Card variant="outlined">
        <CardContent>
          <Stack spacing={1.5}>
            <Stack
              direction="row"
              sx={{
                alignItems: 'center',
                gap: 2,
              }}
            >
              <Box sx={{ flex: 1, minWidth: 0 }}>
                <Stack
                  direction="row"
                  spacing={1}
                  sx={{ alignItems: 'center', minWidth: 0 }}
                >
                  <WorkoutColorDot color={template.color} />
                  <Typography component="h2" variant="subtitle1">
                    {template.name}
                  </Typography>
                </Stack>
                <Typography variant="body2" color="text.secondary">
                  {formatExerciseCount(template.exerciseIds.length)}
                </Typography>
              </Box>
              <Button
                variant="contained"
                size="small"
                disabled={startDisabled}
                onClick={() => onStart(template)}
              >
                Start
              </Button>
              <IconButton
                id={menuButtonId}
                aria-label={`Actions for ${template.name}`}
                aria-haspopup="menu"
                aria-controls={menuOpen ? menuId : undefined}
                aria-expanded={menuOpen ? 'true' : undefined}
                onClick={(event) => {
                  setMenuAnchor(event.currentTarget as HTMLElement);
                }}
              >
                <MoreIcon fontSize="small" />
              </IconButton>
            </Stack>
          </Stack>
        </CardContent>
      </Card>
      <Menu
        id={menuId}
        anchorEl={menuAnchor}
        open={menuOpen}
        onClose={closeMenu}
      >
        <MenuItem
          disabled={shareDisabled}
          onClick={() => {
            closeMenu();
            onShare(template);
          }}
        >
          Share
        </MenuItem>
        <MenuItem
          component={Link}
          href={`/edit?id=${encodeURIComponent(template.id)}`}
          onClick={closeMenu}
        >
          Edit
        </MenuItem>
        <MenuItem
          onClick={() => {
            closeMenu();
            onDelete(template);
          }}
        >
          Delete
        </MenuItem>
      </Menu>
    </Box>
  );
}
