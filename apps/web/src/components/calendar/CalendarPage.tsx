'use client';

import {
  Alert,
  Box,
  Button,
  Card,
  Container,
  IconButton,
  Stack,
  Typography,
} from '@mui/material';
import { useMemo, useState } from 'react';
import {
  buildMonthGrid,
  dayKeyFromDate,
  formatMonthLabel,
  groupSessionsByDay,
  shiftMonth,
  type MonthCursor,
} from '../../core/gym';
import { useCompletedSessions } from '../../hooks/useGymQueries';
import { useStorageState } from '../../lib/storage/storage-context';
import { ChevronLeftIcon, ChevronRightIcon } from '../AppIcons';
import { ScreenToolbar } from '../ScreenToolbar';
import { CalendarMonthGrid } from './CalendarMonthGrid';
import { SessionPickerDialog } from './SessionPickerDialog';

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

export function CalendarPage() {
  const storageState = useStorageState();
  const sessionsQuery = useCompletedSessions();
  const [today] = useState(() => new Date());
  const todayKey = dayKeyFromDate(today);
  const [cursor, setCursor] = useState<MonthCursor>(() => ({
    year: today.getFullYear(),
    monthIndex: today.getMonth(),
  }));
  const [pickerDayKey, setPickerDayKey] = useState<string | null>(null);
  const sessionsByDay = useMemo(
    () => groupSessionsByDay(sessionsQuery.data ?? []),
    [sessionsQuery.data],
  );
  const grid = useMemo(
    () => buildMonthGrid(cursor.year, cursor.monthIndex),
    [cursor],
  );

  const loading =
    storageState.status === 'loading' ||
    (storageState.status === 'ready' &&
      sessionsQuery.isPending &&
      !sessionsQuery.isError);
  const pickerOpen = pickerDayKey !== null && sessionsByDay.has(pickerDayKey);

  const showPreviousMonth = () => {
    setCursor(shiftMonth(cursor, -1));
  };

  const showNextMonth = () => {
    setCursor(shiftMonth(cursor, 1));
  };

  const handleSelectDay = (dayKey: string) => {
    setPickerDayKey(dayKey);
  };

  const closePicker = () => {
    setPickerDayKey(null);
  };

  return (
    <>
      <ScreenToolbar
        leading={
          <IconButton
            aria-label="Previous month"
            onClick={showPreviousMonth}
            sx={{ minWidth: 44, minHeight: 44 }}
          >
            <ChevronLeftIcon fontSize="small" />
          </IconButton>
        }
        title={formatMonthLabel(cursor.year, cursor.monthIndex)}
        actions={
          <IconButton
            aria-label="Next month"
            onClick={showNextMonth}
            sx={{ minWidth: 44, minHeight: 44 }}
          >
            <ChevronRightIcon fontSize="small" />
          </IconButton>
        }
      />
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
          <Stack spacing={2}>
            <CalendarMonthGrid
              cursor={cursor}
              grid={grid}
              sessionsByDay={sessionsByDay}
              todayKey={todayKey}
              activeDayKey={pickerDayKey}
              onSelectDay={handleSelectDay}
            />
            {!sessionsQuery.data?.length ? <EmptyState /> : null}
          </Stack>
        ) : null}
      </Container>
      {pickerOpen && pickerDayKey !== null ? (
        <SessionPickerDialog
          dayKey={pickerDayKey}
          sessions={sessionsByDay.get(pickerDayKey) ?? []}
          onClose={closePicker}
        />
      ) : null}
    </>
  );
}
