'use client';

import { Card, CardContent, Container, Stack, Typography } from '@mui/material';
import { BackupRestorePanel } from '../../components/BackupRestorePanel';
import { InstallGuidance } from '../../components/InstallGuidance';
import { RequireStarted } from '../../components/screen/RequireStarted';
import { useIsStandalone } from '../../lib/pwa/standalone';

function SettingsContent() {
  const isStandalone = useIsStandalone();

  return (
    <Container maxWidth="sm" sx={{ py: 4 }}>
      <Stack spacing={3}>
        <Typography component="h1" variant="h5" sx={{ fontWeight: 600 }}>
          Settings
        </Typography>

        <BackupRestorePanel />

        {!isStandalone && (
          <Card variant="outlined">
            <CardContent>
              <Stack spacing={1.5}>
                <Typography variant="subtitle1">Install app</Typography>
                <InstallGuidance />
              </Stack>
            </CardContent>
          </Card>
        )}
      </Stack>
    </Container>
  );
}

export default function SettingsPage() {
  return (
    <RequireStarted>
      <SettingsContent />
    </RequireStarted>
  );
}
