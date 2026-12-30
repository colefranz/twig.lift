'use client';

import { Card, IconButton, Stack, Typography } from '@mui/material';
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
import { ErrorPanel } from '../screen/ErrorPanel';
import { LoadingState } from '../screen/LoadingState';
import type { RenderPage } from '../screen/page-model';
import { CalendarMonthGrid } from './CalendarMonthGrid';
import { SessionPickerDialog } from './SessionPickerDialog';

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

export interface CalendarPageProps {
  readonly renderPage: RenderPage;
}

export function CalendarPage({ renderPage }: CalendarPageProps) {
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

  return renderPage({
    content: (
      <Stack spacing={2}>
        <Stack
          direction="row"
          sx={{
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: 1,
          }}
        >
          <IconButton
            aria-label="Previous month"
            color="secondary"
            onClick={showPreviousMonth}
            sx={{ minWidth: 44, minHeight: 44 }}
          >
            <ChevronLeftIcon fontSize="small" />
          </IconButton>
          <Typography component="h2" variant="h6" sx={{ fontWeight: 600 }}>
            {formatMonthLabel(cursor.year, cursor.monthIndex)}
          </Typography>
          <IconButton
            aria-label="Next month"
            color="secondary"
            onClick={showNextMonth}
            sx={{ minWidth: 44, minHeight: 44 }}
          >
            <ChevronRightIcon fontSize="small" />
          </IconButton>
        </Stack>
        {storageState.status === 'error' ? (
          <ErrorPanel
            message={storageState.message}
            onRetry={storageState.retry}
          />
        ) : null}
        {loading ? <LoadingState label="Loading completed workouts" /> : null}
        {storageState.status === 'ready' && sessionsQuery.isError ? (
          <ErrorPanel
            message="Completed workouts could not be loaded."
            onRetry={() => {
              void sessionsQuery.refetch();
            }}
          />
        ) : null}
        {storageState.status === 'ready' &&
        !loading &&
        !sessionsQuery.isError ? (
          <>
            <CalendarMonthGrid
              cursor={cursor}
              grid={grid}
              sessionsByDay={sessionsByDay}
              todayKey={todayKey}
              activeDayKey={pickerDayKey}
              onSelectDay={handleSelectDay}
            />
            {!sessionsQuery.data?.length ? <EmptyState /> : null}
          </>
        ) : null}
      </Stack>
    ),
    overlays:
      pickerOpen && pickerDayKey !== null ? (
        <SessionPickerDialog
          dayKey={pickerDayKey}
          sessions={sessionsByDay.get(pickerDayKey) ?? []}
          onClose={closePicker}
        />
      ) : null,
  });
}
