'use client';

import type { WorkoutSession, WorkoutTemplate } from '@branz/contracts';
import {
  Alert,
  Box,
  Button,
  Card,
  CardContent,
  Snackbar,
  Stack,
  Typography,
} from '@mui/material';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useMemo, useState } from 'react';
import {
  ActiveSessionExistsError,
  GymNotFoundError,
} from '../../core/gym/errors';
import {
  buildWeeklyActivity,
  suggestNextTemplate,
  summarizeTemplateHistory,
} from '../../core/gym';
import {
  useSoftDeleteTemplate,
  useStartSession,
} from '../../hooks/useGymCommands';
import {
  useActiveSession,
  useCompletedSessions,
  useExercises,
  useWorkoutTemplates,
} from '../../hooks/useGymQueries';
import { useSessionCommandQueue } from '../../hooks/useSessionCommandQueue';
import { useShareWorkout } from '../../hooks/useShareWorkout';
import { formatRelativeTime } from '../../lib/relative-time';
import { SAFE_AREA_BOTTOM } from '../../lib/safe-area';
import { useStorageState } from '../../lib/storage/storage-context';
import { ErrorPanel } from '../screen/ErrorPanel';
import { LoadingState } from '../screen/LoadingState';
import type { RenderPage } from '../screen/page-model';
import { CancelWorkoutDialog } from '../session/CancelWorkoutDialog';
import { WeeklyActivityStrip } from '../WeeklyActivityStrip';
import { DeleteWorkoutDialog } from './DeleteWorkoutDialog';
import { StartConflictDialog } from './StartConflictDialog';
import { WorkoutCard } from './WorkoutCard';

type TemplateState = WorkoutTemplate | null;

const EMPTY_TEMPLATES: readonly WorkoutTemplate[] = [];
const EMPTY_SESSIONS: readonly WorkoutSession[] = [];

interface ResumeBannerProps {
  readonly session: WorkoutSession;
  readonly onCancel: () => void;
}

function ResumeBanner({ session, onCancel }: ResumeBannerProps) {
  return (
    <Box component="section" aria-label="Active workout">
      <Card variant="outlined" sx={{ borderColor: 'primary.light' }}>
        <CardContent>
          <Stack direction="row" sx={{ alignItems: 'end', gap: 2 }}>
            <Box sx={{ flexGrow: 1, minWidth: 0 }}>
              <Typography variant="overline" color="primary.light">
                In progress
              </Typography>
              <Typography component="h2" variant="subtitle1">
                {session.name}
              </Typography>
              <Typography variant="body2" color="text.secondary">
                Started {formatRelativeTime(session.startedAt, new Date())}
              </Typography>
            </Box>
            <Stack direction="row" sx={{ gap: 1, flexShrink: 0 }}>
              <Button
                component={Link}
                href="/active"
                variant="contained"
                size="small"
              >
                Resume
              </Button>
              <Button
                variant="outlined"
                color="error"
                size="small"
                onClick={onCancel}
              >
                Cancel
              </Button>
            </Stack>
          </Stack>
        </CardContent>
      </Card>
    </Box>
  );
}

function EmptyState() {
  return (
    <Card variant="outlined">
      <CardContent>
        <Stack spacing={1.5}>
          <Typography component="h2" variant="subtitle1">
            No workouts yet.
          </Typography>
          <Typography color="text.secondary">
            Create your first workout to get started.
          </Typography>
          <Box>
            <Button
              component={Link}
              href="/create"
              variant="contained"
              size="small"
            >
              Create workout
            </Button>
          </Box>
        </Stack>
      </CardContent>
    </Card>
  );
}

export interface WorkoutHomeProps {
  readonly renderPage: RenderPage;
}

export function WorkoutHome({ renderPage }: WorkoutHomeProps) {
  const router = useRouter();
  const storageState = useStorageState();
  const activeQuery = useActiveSession();
  const templatesQuery = useWorkoutTemplates();
  const exercisesQuery = useExercises();
  const completedSessionsQuery = useCompletedSessions();
  const startSession = useStartSession();
  const softDeleteTemplate = useSoftDeleteTemplate();
  const sessionQueue = useSessionCommandQueue();
  const templates = templatesQuery.data ?? EMPTY_TEMPLATES;
  const completedSessions = completedSessionsQuery.data ?? EMPTY_SESSIONS;
  const shareWorkout = useShareWorkout(templates, exercisesQuery.data);
  const [startTarget, setStartTarget] = useState<TemplateState>(null);
  const [conflictError, setConflictError] = useState<string | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<TemplateState>(null);
  const [cancelOpen, setCancelOpen] = useState(false);
  const [cancelPending, setCancelPending] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);

  const activeSession = activeQuery.data ?? null;
  const now = new Date();
  const templateSummaries = useMemo(
    () => summarizeTemplateHistory(templates, completedSessions),
    [templates, completedSessions],
  );
  const exerciseNamesById = useMemo(
    () =>
      new Map(
        (exercisesQuery.data ?? []).map(
          (exercise) => [exercise.id, exercise.name] as const,
        ),
      ),
    [exercisesQuery.data],
  );
  const weeklyActivity = buildWeeklyActivity(completedSessions, now);
  const suggestedTemplateId = activeSession
    ? null
    : suggestNextTemplate(templates, templateSummaries);
  const isQueryPending =
    activeQuery.isPending ||
    templatesQuery.isPending ||
    completedSessionsQuery.isPending;
  const isQueryError =
    activeQuery.isError ||
    templatesQuery.isError ||
    exercisesQuery.isError ||
    completedSessionsQuery.isError;

  const openConflict = (template: WorkoutTemplate) => {
    setConflictError(null);
    setStartTarget(template);
  };

  const closeConflict = () => {
    setConflictError(null);
    setStartTarget(null);
  };

  const handleStart = (template: WorkoutTemplate) => {
    setActionError(null);
    if (activeSession) {
      openConflict(template);
      return;
    }
    startSession.mutate(
      { templateId: template.id },
      {
        onSuccess: () => {
          router.push('/active');
        },
        onError: (error) => {
          if (error instanceof ActiveSessionExistsError) {
            void activeQuery.refetch();
            openConflict(template);
            return;
          }
          setActionError('Could not start this workout.');
        },
      },
    );
  };

  const handleResume = () => {
    closeConflict();
    router.push('/active');
  };

  const handleDiscardAndStart = () => {
    if (!startTarget) {
      return;
    }
    setConflictError(null);
    startSession.mutate(
      { templateId: startTarget.id, replaceActive: true },
      {
        onSuccess: () => {
          closeConflict();
          router.push('/active');
        },
        onError: () => {
          setConflictError('Could not start this workout.');
        },
      },
    );
  };

  const handleRequestCancel = () => {
    setActionError(null);
    setCancelOpen(true);
  };

  const handleCloseCancel = () => {
    if (cancelPending) {
      return;
    }
    setCancelOpen(false);
  };

  const handleConfirmCancel = () => {
    if (cancelPending) {
      return;
    }
    setCancelPending(true);
    setActionError(null);
    sessionQueue
      .cancel()
      .then(() => {
        setCancelOpen(false);
      })
      .catch((error: unknown) => {
        setCancelOpen(false);
        setActionError(
          error instanceof GymNotFoundError
            ? 'This workout is no longer active.'
            : 'Could not cancel this workout.',
        );
      })
      .finally(() => {
        setCancelPending(false);
      });
  };

  const handleRequestDelete = (template: WorkoutTemplate) => {
    setActionError(null);
    setDeleteTarget(template);
  };

  const handleShare = (template: WorkoutTemplate) => {
    setActionError(null);
    shareWorkout.share(template);
  };

  const handleCancelDelete = () => {
    setDeleteTarget(null);
  };

  const handleConfirmDelete = () => {
    if (!deleteTarget) {
      return;
    }
    setActionError(null);
    softDeleteTemplate.mutate(deleteTarget.id, {
      onSuccess: () => {
        setDeleteTarget(null);
      },
      onError: () => {
        setDeleteTarget(null);
        setActionError('Could not delete this workout.');
      },
    });
  };

  return renderPage({
    content: (
      <>
        {storageState.status === 'loading' ? (
          <LoadingState label="Loading workouts" />
        ) : null}
        {storageState.status === 'error' ? (
          <ErrorPanel
            message={storageState.message}
            onRetry={() => {
              window.location.reload();
            }}
            back={{ href: '/home', label: 'Back to home' }}
          />
        ) : null}
        {storageState.status === 'ready' ? (
          <Stack spacing={3}>
            {isQueryPending ? <LoadingState label="Loading workouts" /> : null}
            {isQueryError ? (
              <ErrorPanel
                message="Workouts could not be loaded."
                onRetry={() => {
                  void activeQuery.refetch();
                  void templatesQuery.refetch();
                  void exercisesQuery.refetch();
                  void completedSessionsQuery.refetch();
                }}
                back={{ href: '/home', label: 'Back to home' }}
              />
            ) : null}
            {!isQueryPending && !isQueryError ? (
              <>
                {actionError ? (
                  <Alert severity="error">{actionError}</Alert>
                ) : null}
                {completedSessions.length > 0 ? (
                  <WeeklyActivityStrip activity={weeklyActivity} />
                ) : null}
                {templates.length === 0 ? (
                  <EmptyState />
                ) : (
                  <Stack spacing={2}>
                    {templates.map((template) => (
                      <WorkoutCard
                        key={template.id}
                        template={template}
                        summary={templateSummaries.get(template.id)}
                        exerciseNames={template.exerciseIds
                          .map((id) => exerciseNamesById.get(id))
                          .filter((name): name is string => name !== undefined)}
                        suggested={template.id === suggestedTemplateId}
                        now={now}
                        startDisabled={startSession.isPending}
                        shareDisabled={
                          !shareWorkout.canShare(template.id) ||
                          shareWorkout.isSharing
                        }
                        onStart={handleStart}
                        onShare={handleShare}
                        onDelete={handleRequestDelete}
                      />
                    ))}
                  </Stack>
                )}
                {activeSession ? (
                  <ResumeBanner
                    session={activeSession}
                    onCancel={handleRequestCancel}
                  />
                ) : null}
              </>
            ) : null}
          </Stack>
        ) : null}
      </>
    ),
    overlays: (
      <>
        <StartConflictDialog
          open={startTarget !== null}
          session={activeSession}
          error={conflictError}
          pending={startSession.isPending}
          onClose={closeConflict}
          onResume={handleResume}
          onDiscard={handleDiscardAndStart}
        />
        <CancelWorkoutDialog
          open={cancelOpen}
          pending={cancelPending}
          onClose={handleCloseCancel}
          onConfirm={handleConfirmCancel}
        />
        <DeleteWorkoutDialog
          template={deleteTarget}
          pending={softDeleteTemplate.isPending}
          onCancel={handleCancelDelete}
          onConfirm={handleConfirmDelete}
        />
        {shareWorkout.notice ? (
          <Snackbar
            key={shareWorkout.notice.id}
            open
            autoHideDuration={6000}
            anchorOrigin={{ vertical: 'bottom', horizontal: 'center' }}
            sx={{ bottom: { xs: `calc(72px + ${SAFE_AREA_BOTTOM})`, md: 24 } }}
            onClose={(_, reason) => {
              if (reason === 'clickaway') {
                return;
              }
              shareWorkout.dismissNotice();
            }}
          >
            <Alert
              severity={shareWorkout.notice.severity}
              onClose={shareWorkout.dismissNotice}
            >
              {shareWorkout.notice.message}
            </Alert>
          </Snackbar>
        ) : null}
      </>
    ),
  });
}
