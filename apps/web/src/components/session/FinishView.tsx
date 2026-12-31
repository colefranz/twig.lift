'use client';

import { Box, Button, Stack, Typography } from '@mui/material';
import { motion, useReducedMotion } from 'motion/react';
import Link from 'next/link';
import { useCompletedSessions, useExercises } from '../../hooks/useGymQueries';
import { useStorageState } from '../../lib/storage/storage-context';
import { SAFE_AREA_BOTTOM, SAFE_AREA_TOP } from '../../lib/safe-area';
import { ErrorPanel } from '../screen/ErrorPanel';
import { LoadingState } from '../screen/LoadingState';
import { WorkoutRecap } from '../workouts/WorkoutRecap';
import { LifterLoop } from './LifterLoop';

const frameSx = {
  minHeight: '100dvh',
  display: 'flex',
  flexDirection: 'column',
  backgroundColor: 'background.default',
  pt: `calc(24px + ${SAFE_AREA_TOP})`,
  pb: `calc(16px + ${SAFE_AREA_BOTTOM})`,
  px: 2.5,
} as const;

const contentSx = {
  width: '100%',
  maxWidth: 460,
  mx: 'auto',
  flexGrow: 1,
  display: 'flex',
  flexDirection: 'column',
} as const;

export interface FinishViewProps {
  readonly sessionId: string;
}

export function FinishView({ sessionId }: FinishViewProps) {
  const reduceMotion = useReducedMotion();
  const storageState = useStorageState();
  const sessionsQuery = useCompletedSessions();
  const exercisesQuery = useExercises();

  if (storageState.status === 'loading') {
    return (
      <Box sx={frameSx}>
        <Box sx={contentSx}>
          <LoadingState label="Loading finished workout" />
        </Box>
      </Box>
    );
  }

  if (storageState.status === 'error') {
    return (
      <Box sx={frameSx}>
        <Box sx={{ ...contentSx, pt: 4 }}>
          <ErrorPanel
            message={storageState.message}
            onRetry={storageState.retry}
            back={{ href: '/home', label: 'Back to workouts' }}
          />
        </Box>
      </Box>
    );
  }

  if (sessionsQuery.isPending || exercisesQuery.isPending) {
    return (
      <Box sx={frameSx}>
        <Box sx={contentSx}>
          <LoadingState label="Loading finished workout" />
        </Box>
      </Box>
    );
  }

  if (sessionsQuery.isError || exercisesQuery.isError) {
    return (
      <Box sx={frameSx}>
        <Box sx={{ ...contentSx, pt: 4 }}>
          <ErrorPanel
            message="The finished workout could not be loaded."
            onRetry={() => {
              void sessionsQuery.refetch();
              void exercisesQuery.refetch();
            }}
            back={{ href: '/home', label: 'Back to workouts' }}
          />
        </Box>
      </Box>
    );
  }

  const sessions = sessionsQuery.data ?? [];
  const session =
    sessions.find((candidate) => candidate.id === sessionId) ?? null;
  if (!session) {
    return (
      <Box sx={frameSx}>
        <Box sx={{ ...contentSx, pt: 4 }}>
          <ErrorPanel
            severity="warning"
            message="Workout not found."
            back={{ href: '/home', label: 'Back to workouts' }}
          />
        </Box>
      </Box>
    );
  }

  return (
    <Box sx={frameSx}>
      <Box sx={contentSx}>
        <Stack
          sx={{
            alignItems: 'center',
            textAlign: 'center',
            mb: 3,
          }}
        >
          <motion.div
            initial={reduceMotion ? false : { opacity: 0, scale: 0.85 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={
              reduceMotion
                ? { duration: 0 }
                : { type: 'spring', stiffness: 240, damping: 20 }
            }
          >
            <LifterLoop />
          </motion.div>
          <motion.div
            initial={reduceMotion ? false : { opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={
              reduceMotion ? { duration: 0 } : { delay: 0.3, duration: 0.45 }
            }
          >
            <Typography variant="overline" color="primary.light">
              Workout complete
            </Typography>
            <Typography component="h1" variant="h4">
              You did it!
            </Typography>
            <Typography color="text.secondary" sx={{ mt: 0.5 }}>
              {session.name}
            </Typography>
          </motion.div>
        </Stack>

        <motion.div
          initial={reduceMotion ? false : { opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          transition={
            reduceMotion ? { duration: 0 } : { delay: 0.5, duration: 0.45 }
          }
        >
          <WorkoutRecap
            session={session}
            history={sessions}
            exercises={exercisesQuery.data ?? []}
          />
        </motion.div>

        <motion.div
          initial={reduceMotion ? false : { opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={
            reduceMotion ? { duration: 0 } : { delay: 0.72, duration: 0.4 }
          }
          style={{ marginTop: 'auto', paddingTop: '28px' }}
        >
          <Stack spacing={1.25}>
            <Button
              component={Link}
              href="/home"
              variant="contained"
              size="large"
              fullWidth
            >
              Done
            </Button>
            <Button
              component={Link}
              href={`/calendar/session?id=${encodeURIComponent(session.id)}`}
              variant="outlined"
              color="secondary"
              size="large"
              fullWidth
            >
              View workout
            </Button>
          </Stack>
        </motion.div>
      </Box>
    </Box>
  );
}
