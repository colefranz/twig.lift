'use client';

import {
  Button,
  Card,
  CardContent,
  Container,
  Stack,
  Typography,
} from '@mui/material';
import { useRouter } from 'next/navigation';
import { pendingSharedWorkoutPath } from '../core/share';
import { startApp } from '../lib/started';
import { BrandMark } from './BrandMark';

const FEATURES = [
  {
    title: 'Stored on this device',
    description:
      'Your data lives in this browser and stays under your control.',
  },
  {
    title: 'Back up your way',
    description: 'Export a backup file or move data with a transfer code.',
  },
  {
    title: 'Works offline',
    description:
      'An installable, open-source PWA that keeps working without a connection.',
  },
] as const;

export function PublicLanding() {
  const router = useRouter();

  const handleStart = () => {
    startApp();
    router.push(pendingSharedWorkoutPath() ?? '/home');
  };

  return (
    <Container maxWidth="sm" sx={{ py: 6 }}>
      <Stack spacing={3} sx={{ alignItems: 'center', textAlign: 'center' }}>
        <BrandMark size={96} />
        <Typography component="h1" variant="h5" sx={{ fontWeight: 600 }}>
          Welcome to twig.lift
        </Typography>
        <Typography color="text.secondary">
          A local-first, browser-only lifting tracker that keeps your data on
          your own device.
        </Typography>
        <Button
          onClick={handleStart}
          variant="contained"
          size="large"
          fullWidth
        >
          Get started
        </Button>
      </Stack>
      <Stack spacing={2} sx={{ mt: 4 }}>
        {FEATURES.map((feature) => (
          <Card key={feature.title} variant="outlined">
            <CardContent>
              <Typography component="h2" variant="subtitle1">
                {feature.title}
              </Typography>
              <Typography variant="body2" color="text.secondary">
                {feature.description}
              </Typography>
            </CardContent>
          </Card>
        ))}
      </Stack>
    </Container>
  );
}
