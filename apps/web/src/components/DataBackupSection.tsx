'use client';

import { Button, Stack } from '@mui/material';
import { useRef, type ChangeEvent } from 'react';

export interface DataBackupSectionProps {
  readonly busy: boolean;
  readonly isExporting: boolean;
  readonly onExport: () => void;
  readonly onImportFile: (file: File) => void;
}

export function DataBackupSection({
  busy,
  isExporting,
  onExport,
  onImportFile,
}: DataBackupSectionProps) {
  const fileInputRef = useRef<HTMLInputElement>(null);

  function handleFileChange(event: ChangeEvent<HTMLInputElement>) {
    const input = event.currentTarget;
    const file = input.files?.[0] ?? null;
    input.value = '';
    if (!file || busy) {
      return;
    }
    onImportFile(file);
  }

  return (
    <Stack spacing={2}>
      <Stack direction={{ xs: 'column', sm: 'row' }} spacing={1}>
        <Button variant="contained" onClick={onExport} disabled={busy}>
          {isExporting ? 'Exporting…' : 'Export backup'}
        </Button>
        <Button
          variant="outlined"
          color="secondary"
          onClick={() => fileInputRef.current?.click()}
          disabled={busy}
        >
          Import backup
        </Button>
      </Stack>
      <input
        ref={fileInputRef}
        type="file"
        accept=".json,application/json"
        aria-label="Import backup file"
        hidden
        disabled={busy}
        onChange={(event) => {
          handleFileChange(event);
        }}
      />
    </Stack>
  );
}
