'use client';

import { useState } from 'react';

export interface ExpandedExerciseIds {
  readonly expandedIds: ReadonlySet<string>;
  readonly toggle: (id: string) => void;
  readonly expand: (id: string) => void;
}

export function useExpandedExerciseIds(
  initialIds: readonly string[],
): ExpandedExerciseIds {
  const [expandedIds, setExpandedIds] = useState<ReadonlySet<string>>(
    () => new Set(initialIds),
  );

  const toggle = (id: string) => {
    setExpandedIds((previous) => {
      const next = new Set(previous);
      if (next.has(id)) {
        next.delete(id);
      } else {
        next.add(id);
      }
      return next;
    });
  };

  const expand = (id: string) => {
    setExpandedIds((previous) => new Set(previous).add(id));
  };

  return { expandedIds, toggle, expand };
}
