'use client';

import { BackLink } from '../../components/screen/BackLink';
import { PageShell } from '../../components/screen/PageShell';
import { RequireStarted } from '../../components/screen/RequireStarted';
import { ActiveWorkout } from '../../components/session/ActiveWorkout';

export default function ActivePage() {
  return (
    <RequireStarted>
      <ActiveWorkout
        renderPage={(page) => (
          <PageShell
            leading={<BackLink href="/home" label="Back to workouts" />}
            title={page.title}
            actions={page.actions}
            overlays={page.overlays}
          >
            {page.content}
          </PageShell>
        )}
      />
    </RequireStarted>
  );
}
