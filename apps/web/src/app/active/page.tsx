'use client';

import { BackLink } from '../../components/screen/BackLink';
import { PageShell } from '../../components/screen/PageShell';
import { RequireUser } from '../../components/screen/RequireUser';
import { ActiveWorkout } from '../../components/session/ActiveWorkout';

export default function ActivePage() {
  return (
    <RequireUser>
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
    </RequireUser>
  );
}
