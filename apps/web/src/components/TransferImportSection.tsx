'use client';

import { Button, Stack, TextField } from '@mui/material';
import { useState } from 'react';

export interface TransferImportSectionProps {
  readonly busy: boolean;
  readonly isCopying: boolean;
  readonly onCopy: () => void;
  readonly onRestoreCode: (code: string) => void;
  readonly onPaste: () => void;
}

export function TransferImportSection({
  busy,
  isCopying,
  onCopy,
  onRestoreCode,
  onPaste,
}: TransferImportSectionProps) {
  const [code, setCode] = useState('');
  const canRestoreCode = !busy && code.trim().length > 0;

  function handleRestoreCode() {
    if (!canRestoreCode) {
      return;
    }
    onRestoreCode(code);
  }

  return (
    <Stack spacing={2}>
      <Button
        variant="outlined"
        color="secondary"
        onClick={onCopy}
        disabled={busy}
      >
        {isCopying ? 'Copying…' : 'Copy transfer code'}
      </Button>
      <TextField
        label="Transfer code"
        value={code}
        onChange={(event) => setCode(event.target.value)}
        multiline
        minRows={3}
        fullWidth
        size="small"
        disabled={busy}
      />
      <Stack direction={{ xs: 'column', sm: 'row' }} spacing={1}>
        <Button
          variant="contained"
          onClick={handleRestoreCode}
          disabled={!canRestoreCode}
        >
          Restore code
        </Button>
        <Button
          variant="outlined"
          color="secondary"
          onClick={onPaste}
          disabled={busy}
        >
          Paste from clipboard
        </Button>
      </Stack>
    </Stack>
  );
}
