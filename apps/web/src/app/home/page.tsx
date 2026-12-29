'use client';

import { Button } from '@mui/material';
import Link from 'next/link';
import { PageShell } from '../../components/screen/PageShell';
import { RequireStarted } from '../../components/screen/RequireStarted';
import { WorkoutHome } from '../../components/workouts/WorkoutHome';

export default function HomePage() {
  return (
    <RequireStarted>
      <WorkoutHome
        renderPage={(page) => (
          <PageShell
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
            overlays={page.overlays}
          >
            {page.content}
          </PageShell>
        )}
      />
    </RequireStarted>
  );
}
