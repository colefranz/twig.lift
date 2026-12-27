'use client';

import { BackLink } from '../../components/screen/BackLink';
import { PageShell } from '../../components/screen/PageShell';
import { RequireUser } from '../../components/screen/RequireUser';
import { WorkoutBuilder } from '../../components/workouts/WorkoutBuilder';

export default function CreatePage() {
  return (
    <RequireUser>
      <WorkoutBuilder
        renderPage={(page) => (
          <PageShell
            leading={<BackLink href="/home" label="Back to workouts" />}
            actions={page.actions}
            overlays={page.overlays}
          >
            {page.content}
          </PageShell>
        )}
      />
    </RequireUser>
  );
}
