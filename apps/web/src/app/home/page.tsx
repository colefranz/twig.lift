'use client';

import { Button } from '@mui/material';
import Link from 'next/link';
import { PageShell } from '../../components/screen/PageShell';
import { RequireUser } from '../../components/screen/RequireUser';
import { WorkoutHome } from '../../components/workouts/WorkoutHome';

export default function HomePage() {
  return (
    <RequireUser>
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
    </RequireUser>
  );
}
