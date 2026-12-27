'use client';

import type { ExerciseRecord, WorkoutTemplate } from '@branz/contracts';
import { useCallback, useEffect, useRef, useState } from 'react';
import { AppError } from '../core/app-error';
import {
  SHARE_LINK_COPY_ERROR,
  SHARE_LINK_NOT_READY_ERROR,
  SHARE_LINK_SUCCESS_NOTICE,
  SHARE_LINK_WRITE_ERROR,
  prepareSharedWorkoutLinks,
  type PreparedShareLink,
} from '../core/share';
import {
  CLIPBOARD_UNAVAILABLE_ERROR,
  createClipboardWriter,
} from '../core/transports';

export interface ShareNotice {
  readonly id: number;
  readonly severity: 'success' | 'error';
  readonly message: string;
}

export interface UseShareWorkoutResult {
  readonly isSharing: boolean;
  readonly notice: ShareNotice | null;
  readonly canShare: (templateId: string) => boolean;
  readonly share: (template: WorkoutTemplate) => void;
  readonly dismissNotice: () => void;
  readonly clearNotice: () => void;
}

interface PreparedLinks {
  readonly templates: readonly WorkoutTemplate[];
  readonly exercises: readonly ExerciseRecord[];
  readonly links: ReadonlyMap<string, PreparedShareLink>;
}

const shareClipboard = createClipboardWriter({
  unavailable: CLIPBOARD_UNAVAILABLE_ERROR,
  writeError: SHARE_LINK_WRITE_ERROR,
});

export function useShareWorkout(
  templates: readonly WorkoutTemplate[],
  exercises: readonly ExerciseRecord[] | undefined,
): UseShareWorkoutResult {
  const [prepared, setPrepared] = useState<PreparedLinks | null>(null);
  const [isSharing, setIsSharing] = useState(false);
  const [notice, setNotice] = useState<ShareNotice | null>(null);
  const noticeEpoch = useRef(0);
  const noticeSequence = useRef(0);
  const sharing = useRef(false);

  useEffect(() => {
    if (!exercises || templates.length === 0) {
      return;
    }
    let cancelled = false;
    void prepareSharedWorkoutLinks(
      templates,
      exercises,
      window.location.origin,
    ).then((links) => {
      if (cancelled) {
        return;
      }
      setPrepared({ templates, exercises, links });
    });
    return () => {
      cancelled = true;
    };
  }, [templates, exercises]);

  useEffect(
    () => () => {
      noticeEpoch.current += 1;
    },
    [],
  );

  const activeLinks =
    prepared &&
    prepared.templates === templates &&
    prepared.exercises === exercises
      ? prepared.links
      : null;

  const createNotice = useCallback(
    (severity: ShareNotice['severity'], message: string): ShareNotice => {
      noticeSequence.current += 1;
      return { id: noticeSequence.current, severity, message };
    },
    [],
  );

  const dismissNotice = useCallback(() => {
    setNotice(null);
  }, []);

  const clearNotice = useCallback(() => {
    noticeEpoch.current += 1;
    setNotice(null);
  }, []);

  const canShare = useCallback(
    (templateId: string) => activeLinks?.has(templateId) ?? false,
    [activeLinks],
  );

  const share = useCallback(
    (template: WorkoutTemplate) => {
      if (sharing.current) {
        return;
      }
      const entry = activeLinks?.get(template.id);
      if (!entry) {
        setNotice(createNotice('error', SHARE_LINK_NOT_READY_ERROR));
        return;
      }
      if (entry.status === 'error') {
        setNotice(createNotice('error', entry.message));
        return;
      }
      sharing.current = true;
      setIsSharing(true);
      setNotice(null);
      const currentEpoch = noticeEpoch.current;
      void shareClipboard
        .writeText(entry.url)
        .then(() => {
          if (noticeEpoch.current !== currentEpoch) {
            return;
          }
          setNotice(createNotice('success', SHARE_LINK_SUCCESS_NOTICE));
        })
        .catch((error: unknown) => {
          if (noticeEpoch.current !== currentEpoch) {
            return;
          }
          setNotice(
            createNotice(
              'error',
              error instanceof AppError ? error.message : SHARE_LINK_COPY_ERROR,
            ),
          );
        })
        .finally(() => {
          sharing.current = false;
          setIsSharing(false);
        });
    },
    [activeLinks, createNotice],
  );

  return {
    isSharing,
    notice,
    canShare,
    share,
    dismissNotice,
    clearNotice,
  };
}
