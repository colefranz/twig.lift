'use client';

import { CalendarPage } from '../../components/calendar/CalendarPage';
import { PageShell } from '../../components/screen/PageShell';
import { RequireStarted } from '../../components/screen/RequireStarted';

export default function CalendarRoutePage() {
  return (
    <RequireStarted>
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
    </RequireStarted>
  );
}
