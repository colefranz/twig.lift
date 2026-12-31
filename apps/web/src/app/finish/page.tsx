'use client';

import { useSearchParams } from 'next/navigation';
import { Suspense } from 'react';
import { AppLoadingOverlay } from '../../components/AppLoadingOverlay';
import { RequireStarted } from '../../components/screen/RequireStarted';
import { FinishView } from '../../components/session/FinishView';

function FinishContent() {
  const searchParams = useSearchParams();
  const id = searchParams.get('id') ?? '';
  return <FinishView sessionId={id} />;
}

export default function FinishPage() {
  return (
    <RequireStarted>
      <Suspense fallback={<AppLoadingOverlay />}>
        <FinishContent />
      </Suspense>
    </RequireStarted>
  );
}
