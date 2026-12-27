import type { StorageSnapshot } from '@branz/contracts';
import { createClipboardTransport as createPackageClipboardTransport } from '@branz/local-first/backup';
import { APP_ERROR_CODES, AppError } from '../app-error';
import { toAppError } from './errors';
import { EMPTY_TRANSFER_MESSAGE, snapshotTransferCodec } from './transfer-code';
import type { ClipboardText, SnapshotTransport } from './types';

export const CLIPBOARD_READ_ERROR =
  'Couldn’t read the clipboard. Allow clipboard access and try again.';

export const CLIPBOARD_WRITE_ERROR =
  'Couldn’t copy the transfer code. Allow clipboard access and try again.';

export const CLIPBOARD_UNAVAILABLE_ERROR =
  'Clipboard is not available in this browser.';

export interface ClipboardWriter {
  writeText(text: string): Promise<void>;
}

export interface ClipboardWriteMessages {
  readonly unavailable: string;
  readonly writeError: string;
}

export function createClipboardTransport(
  clipboard?: ClipboardText,
): SnapshotTransport {
  const delegate = createPackageClipboardTransport<StorageSnapshot>({
    codec: snapshotTransferCodec,
    clipboard,
    carriesSecrets: true,
    readError: CLIPBOARD_READ_ERROR,
    emptyError: EMPTY_TRANSFER_MESSAGE,
    unavailableError: CLIPBOARD_UNAVAILABLE_ERROR,
    writeError: CLIPBOARD_WRITE_ERROR,
  });

  return {
    carriesSecrets: delegate.carriesSecrets,
    async readRaw() {
      try {
        return await delegate.readRaw();
      } catch (error) {
        throw toAppError(
          error,
          CLIPBOARD_READ_ERROR,
          APP_ERROR_CODES.clipboardRead,
        );
      }
    },
    async writeRaw(snapshot) {
      try {
        await delegate.writeRaw(snapshot);
      } catch (error) {
        throw toAppError(
          error,
          CLIPBOARD_WRITE_ERROR,
          APP_ERROR_CODES.clipboardWrite,
        );
      }
    },
  };
}

export function createClipboardWriter(
  messages: ClipboardWriteMessages,
  clipboard?: ClipboardWriter,
): ClipboardWriter {
  return {
    writeText(text) {
      let target: ClipboardWriter;
      try {
        target = resolveClipboard(clipboard, messages.unavailable);
      } catch (error) {
        return Promise.reject(wrapWriteError(error, messages.writeError));
      }
      return invokeWrite(target, text, messages.writeError);
    },
  };
}

function invokeWrite(
  target: ClipboardWriter,
  text: string,
  writeErrorMessage: string,
): Promise<void> {
  try {
    return Promise.resolve(target.writeText(text)).catch((error: unknown) => {
      throw wrapWriteError(error, writeErrorMessage);
    });
  } catch (error) {
    return Promise.reject(wrapWriteError(error, writeErrorMessage));
  }
}

function wrapWriteError(error: unknown, message: string): AppError {
  return toAppError(error, message, APP_ERROR_CODES.clipboardWrite);
}

function resolveClipboard(
  clipboard: ClipboardWriter | undefined,
  unavailableMessage: string,
): ClipboardWriter {
  const resolved =
    clipboard ??
    (typeof navigator === 'undefined' ? undefined : navigator.clipboard);
  if (!resolved || typeof resolved.writeText !== 'function') {
    throw new AppError(
      unavailableMessage,
      APP_ERROR_CODES.clipboardUnavailable,
    );
  }
  return resolved;
}
