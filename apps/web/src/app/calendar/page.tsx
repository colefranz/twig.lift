'use client';

import { CalendarPage } from '../../components/calendar/CalendarPage';
import { PageShell } from '../../components/screen/PageShell';
import { RequireUser } from '../../components/screen/RequireUser';

export default function CalendarRoutePage() {
  return (
    <RequireUser>
      <CalendarPage
        renderPage={(page) => (
          <PageShell
            leading={page.leading}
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
