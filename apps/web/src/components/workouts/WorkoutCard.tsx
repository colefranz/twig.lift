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
import { alpha } from '@mui/material/styles';
import Link from 'next/link';
import { useId, useState } from 'react';
import type { TemplateHistorySummary } from '../../core/gym';
import { formatExerciseCount } from '../../lib/format-exercise-count';
import {
  formatExercisePreview,
  formatLastDone,
} from '../../lib/template-summary-format';
import { MoreIcon } from '../AppIcons';
import { WorkoutColorDot } from '../WorkoutColorDot';

interface MetaItem {
  readonly key: string;
  readonly text: string;
  readonly highlight?: boolean;
}

export interface WorkoutCardProps {
  readonly template: WorkoutTemplate;
  readonly summary?: TemplateHistorySummary;
  readonly exerciseNames?: readonly string[];
  readonly suggested?: boolean;
  readonly now: Date;
  readonly startDisabled?: boolean;
  readonly shareDisabled?: boolean;
  readonly onStart: (template: WorkoutTemplate) => void;
  readonly onShare: (template: WorkoutTemplate) => void;
  readonly onDelete: (template: WorkoutTemplate) => void;
}

export function WorkoutCard({
  template,
  summary,
  exerciseNames = [],
  suggested = false,
  now,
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

  const metaItems: MetaItem[] = [];
  if (summary) {
    metaItems.push({
      key: 'last',
      text: formatLastDone(summary.lastCompletedAt, now),
      highlight: suggested,
    });
  }
  metaItems.push({
    key: 'exercises',
    text: formatExerciseCount(template.exerciseIds.length),
  });

  const fullPreview = exerciseNames.join(', ');

  return (
    <Box component="article" aria-label={template.name}>
      <Card
        variant="outlined"
        sx={
          suggested
            ? {
                borderColor: (theme) => alpha(theme.palette.primary.main, 0.55),
              }
            : undefined
        }
      >
        <CardContent>
          <Stack spacing={1}>
            <Stack
              direction="row"
              sx={{
                alignItems: 'flex-start',
                gap: 2,
              }}
            >
              <Box sx={{ flex: 1, minWidth: 0 }}>
                <Stack
                  direction="row"
                  spacing={1}
                  useFlexGap
                  sx={{
                    alignItems: 'center',
                    flexWrap: 'wrap',
                    minWidth: 0,
                  }}
                >
                  <WorkoutColorDot color={template.color} />
                  <Typography component="h2" variant="subtitle1">
                    {template.name}
                  </Typography>
                  {suggested ? (
                    <Box
                      component="span"
                      sx={{
                        px: 1,
                        py: 0.125,
                        borderRadius: 999,
                        border: 1,
                        borderColor: (theme) =>
                          alpha(theme.palette.primary.main, 0.55),
                        backgroundColor: (theme) =>
                          alpha(theme.palette.primary.main, 0.12),
                        color: 'primary.light',
                        fontSize: '0.72rem',
                        fontWeight: 600,
                        lineHeight: 1.5,
                        flexShrink: 0,
                      }}
                    >
                      Suggested
                    </Box>
                  ) : null}
                </Stack>
                <Typography
                  variant="body2"
                  color="text.secondary"
                  component="div"
                  sx={{
                    mt: 0.25,
                    display: 'flex',
                    flexWrap: 'wrap',
                    alignItems: 'center',
                    columnGap: 0.75,
                    rowGap: 0.25,
                  }}
                >
                  {metaItems.map((item, index) => (
                    <Box
                      component="span"
                      key={item.key}
                      sx={{
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: 0.75,
                        color: item.highlight ? 'primary.light' : undefined,
                      }}
                    >
                      {index > 0 ? (
                        <Box
                          component="span"
                          aria-hidden="true"
                          sx={{ color: 'text.secondary' }}
                        >
                          •
                        </Box>
                      ) : null}
                      {item.text}
                    </Box>
                  ))}
                </Typography>
              </Box>
              <Stack
                direction="row"
                sx={{ alignItems: 'center', gap: 0.5, flexShrink: 0 }}
              >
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
            <Typography
              variant="body2"
              color="text.secondary"
              noWrap
              title={
                exerciseNames.length > 3 && fullPreview.length > 0
                  ? fullPreview
                  : undefined
              }
            >
              {formatExercisePreview(exerciseNames)}
            </Typography>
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
