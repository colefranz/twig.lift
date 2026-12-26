'use client';

import {
  Alert,
  Box,
  Button,
  ButtonBase,
  Card,
  Container,
  Stack,
  Typography,
} from '@mui/material';
import Link from 'next/link';
import { formatSessionDate } from '../../lib/format-date';
import { useStorageState } from '../../lib/storage/storage-context';
import { useCompletedSessions } from '../../hooks/useGymQueries';
import { ScreenToolbar } from '../ScreenToolbar';

function LoadingState() {
  return (
    <Box
      role="status"
      aria-busy
      aria-label="Loading completed workouts"
      sx={{ display: 'flex', justifyContent: 'center', py: 6 }}
    >
      <Typography color="text.secondary">Loading…</Typography>
    </Box>
  );
}

function EmptyState() {
  return (
    <Card variant="outlined">
      <Stack spacing={1} sx={{ p: 2 }}>
        <Typography component="h2" variant="subtitle1">
          No completed workouts yet.
        </Typography>
        <Typography color="text.secondary">
          Finish a workout and it will appear here.
        </Typography>
      </Stack>
    </Card>
  );
}

function exerciseCountLabel(count: number): string {
  return `${count} ${count === 1 ? 'exercise' : 'exercises'}`;
}

export function CalendarPage() {
  const storageState = useStorageState();
  const sessionsQuery = useCompletedSessions();
  const sessions = sessionsQuery.data ?? [];

  const loading =
    storageState.status === 'loading' ||
    (storageState.status === 'ready' &&
      sessionsQuery.isPending &&
      !sessionsQuery.isError);

  return (
    <>
      <ScreenToolbar title="Calendar" />
      <Container maxWidth="sm" sx={{ py: 3 }}>
        {storageState.status === 'error' ? (
          <Stack spacing={2}>
            <Alert severity="error">{storageState.message}</Alert>
            <Box>
              <Button
                variant="outlined"
                size="small"
                onClick={storageState.retry}
              >
                Try again
              </Button>
            </Box>
          </Stack>
        ) : null}
        {loading ? <LoadingState /> : null}
        {storageState.status === 'ready' && sessionsQuery.isError ? (
          <Stack spacing={2}>
            <Alert severity="error">
              Completed workouts could not be loaded.
            </Alert>
            <Box>
              <Button
                variant="outlined"
                size="small"
                onClick={() => {
                  void sessionsQuery.refetch();
                }}
              >
                Try again
              </Button>
            </Box>
          </Stack>
        ) : null}
        {storageState.status === 'ready' &&
        !loading &&
        !sessionsQuery.isError ? (
          sessions.length === 0 ? (
            <EmptyState />
          ) : (
            <Stack
              component="ul"
              spacing={1.5}
              sx={{ listStyle: 'none', m: 0, p: 0 }}
            >
              {sessions.map((session) => (
                <Box component="li" key={session.id}>
                  <Card variant="outlined">
                    <ButtonBase
                      component={Link}
                      href={`/calendar/session?id=${encodeURIComponent(session.id)}`}
                      sx={{
                        display: 'flex',
                        width: '100%',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        gap: 2,
                        px: 2,
                        py: 1.5,
                        textAlign: 'left',
                      }}
                    >
                      <Box sx={{ minWidth: 0 }}>
                        <Typography
                          component="span"
                          variant="subtitle1"
                          sx={{ display: 'block' }}
                        >
                          {session.name}
                        </Typography>
                        <Typography
                          component="span"
                          variant="body2"
                          color="text.secondary"
                          sx={{ display: 'block' }}
                        >
                          {formatSessionDate(
                            session.completedAt ?? session.startedAt,
                          )}
                        </Typography>
                      </Box>
                      <Typography
                        component="span"
                        variant="body2"
                        color="text.secondary"
                        sx={{ flexShrink: 0 }}
                      >
                        {exerciseCountLabel(session.exercises.length)}
                      </Typography>
                    </ButtonBase>
                  </Card>
                </Box>
              ))}
            </Stack>
          )
        ) : null}
      </Container>
    </>
  );
}
