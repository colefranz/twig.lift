'use client';

import type { WorkoutSession, WorkoutTemplate } from '@branz/contracts';
import {
  Alert,
  Box,
  Button,
  Card,
  CardContent,
  Container,
  Dialog,
  DialogActions,
  DialogContent,
  DialogContentText,
  DialogTitle,
  Stack,
  Typography,
} from '@mui/material';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useId, useState } from 'react';
import {
  ActiveSessionExistsError,
  GymNotFoundError,
} from '../../core/gym/errors';
import {
  useSoftDeleteTemplate,
  useStartSession,
} from '../../hooks/useGymCommands';
import {
  useActiveSession,
  useWorkoutTemplates,
} from '../../hooks/useGymQueries';
import { useSessionCommandQueue } from '../../hooks/useSessionCommandQueue';
import { formatRelativeTime } from '../../lib/relative-time';
import { useStorageState } from '../../lib/storage/storage-context';
import { ScreenToolbar } from '../ScreenToolbar';
import { CancelWorkoutDialog } from '../session/CancelWorkoutDialog';
import { WorkoutCard } from './WorkoutCard';

type TemplateState = WorkoutTemplate | null;

function LoadingState() {
  return (
    <Box
      role="status"
      aria-busy
      aria-label="Loading workouts"
      sx={{ display: 'flex', justifyContent: 'center', py: 6 }}
    >
      <Typography color="text.secondary">Loading…</Typography>
    </Box>
  );
}

interface RecoverableErrorProps {
  readonly message: string;
  readonly onRetry?: () => void;
}

function RecoverableError({ message, onRetry }: RecoverableErrorProps) {
  return (
    <Stack spacing={2}>
      <Alert severity="error">{message}</Alert>
      <Stack direction="row" sx={{ gap: 1 }}>
        {onRetry ? (
          <Button variant="outlined" size="small" onClick={onRetry}>
            Try again
          </Button>
        ) : null}
        <Button component={Link} href="/home" variant="outlined" size="small">
          Back to home
        </Button>
      </Stack>
    </Stack>
  );
}

interface ResumeBannerProps {
  readonly session: WorkoutSession;
  readonly onCancel: () => void;
}

function ResumeBanner({ session, onCancel }: ResumeBannerProps) {
  return (
    <Box component="section" aria-label="Active workout">
      <Card variant="outlined" sx={{ borderColor: 'primary.main' }}>
        <CardContent>
          <Stack direction="row" sx={{ alignItems: 'end', gap: 2 }}>
            <Box sx={{ flexGrow: 1, minWidth: 0 }}>
              <Typography variant="overline" color="primary">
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

function conflictMessage(session: WorkoutSession | null): string {
  if (session) {
    return `${session.name} is already in progress. Starting a new workout replaces the active session.`;
  }
  return 'Another workout is already in progress. Starting a new workout replaces the active session.';
}

function deleteMessage(template: WorkoutTemplate | null): string {
  if (!template) {
    return '';
  }
  return `Delete ${template.name}? Sessions already logged are not affected.`;
}

export function WorkoutHome() {
  const router = useRouter();
  const storageState = useStorageState();
  const activeQuery = useActiveSession();
  const templatesQuery = useWorkoutTemplates();
  const startSession = useStartSession();
  const softDeleteTemplate = useSoftDeleteTemplate();
  const sessionQueue = useSessionCommandQueue();
  const conflictTitleId = useId();
  const deleteTitleId = useId();
  const [startTarget, setStartTarget] = useState<TemplateState>(null);
  const [conflictOpen, setConflictOpen] = useState(false);
  const [conflictError, setConflictError] = useState<string | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<TemplateState>(null);
  const [cancelOpen, setCancelOpen] = useState(false);
  const [cancelPending, setCancelPending] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);

  const activeSession = activeQuery.data ?? null;
  const templates = templatesQuery.data ?? [];
  const isQueryPending = activeQuery.isPending || templatesQuery.isPending;
  const isQueryError = activeQuery.isError || templatesQuery.isError;

  const openConflict = (template: WorkoutTemplate) => {
    setConflictError(null);
    setStartTarget(template);
    setConflictOpen(true);
  };

  const closeConflict = () => {
    setConflictOpen(false);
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

  return (
    <>
      <ScreenToolbar
        title="Workouts"
        actions={
          <Button
            component={Link}
            href="/create"
            variant="contained"
            size="small"
          >
            + New
          </Button>
        }
      />
      <Container maxWidth="sm" sx={{ py: 3 }}>
        {storageState.status === 'loading' ? <LoadingState /> : null}
        {storageState.status === 'error' ? (
          <RecoverableError
            message={storageState.message}
            onRetry={() => {
              window.location.reload();
            }}
          />
        ) : null}
        {storageState.status === 'ready' ? (
          <Stack spacing={3}>
            {isQueryPending ? <LoadingState /> : null}
            {isQueryError ? (
              <RecoverableError
                message="Workouts could not be loaded."
                onRetry={() => {
                  void activeQuery.refetch();
                  void templatesQuery.refetch();
                }}
              />
            ) : null}
            {!isQueryPending && !isQueryError ? (
              <>
                {activeSession ? (
                  <ResumeBanner
                    session={activeSession}
                    onCancel={handleRequestCancel}
                  />
                ) : null}
                {actionError ? (
                  <Alert severity="error">{actionError}</Alert>
                ) : null}
                {templates.length === 0 ? (
                  <EmptyState />
                ) : (
                  <Stack spacing={2}>
                    {templates.map((template) => (
                      <WorkoutCard
                        key={template.id}
                        template={template}
                        startDisabled={startSession.isPending}
                        onStart={handleStart}
                        onDelete={handleRequestDelete}
                      />
                    ))}
                  </Stack>
                )}
              </>
            ) : null}
          </Stack>
        ) : null}
      </Container>
      <Dialog
        open={conflictOpen && startTarget !== null}
        onClose={closeConflict}
        aria-labelledby={conflictTitleId}
        maxWidth="xs"
        fullWidth
      >
        <DialogTitle id={conflictTitleId}>
          Workout already in progress
        </DialogTitle>
        <DialogContent>
          <Stack spacing={1.5}>
            <DialogContentText>
              {conflictMessage(activeSession)}
            </DialogContentText>
            {conflictError ? (
              <Alert severity="error">{conflictError}</Alert>
            ) : null}
          </Stack>
        </DialogContent>
        <DialogActions>
          <Button onClick={closeConflict}>Cancel</Button>
          <Button onClick={handleResume}>Resume</Button>
          <Button
            variant="contained"
            onClick={handleDiscardAndStart}
            disabled={startSession.isPending}
          >
            Discard and start
          </Button>
        </DialogActions>
      </Dialog>
      <CancelWorkoutDialog
        open={cancelOpen}
        pending={cancelPending}
        onClose={handleCloseCancel}
        onConfirm={handleConfirmCancel}
      />
      <Dialog
        open={deleteTarget !== null}
        onClose={handleCancelDelete}
        aria-labelledby={deleteTitleId}
        maxWidth="xs"
        fullWidth
      >
        <DialogTitle id={deleteTitleId}>Delete workout?</DialogTitle>
        <DialogContent>
          <DialogContentText>{deleteMessage(deleteTarget)}</DialogContentText>
        </DialogContent>
        <DialogActions>
          <Button onClick={handleCancelDelete}>Cancel</Button>
          <Button
            color="error"
            variant="contained"
            onClick={handleConfirmDelete}
            disabled={softDeleteTemplate.isPending}
          >
            Delete
          </Button>
        </DialogActions>
      </Dialog>
    </>
  );
}
