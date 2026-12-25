import type { SessionSet } from '@branz/contracts';
import { describe, expect, it } from 'vitest';
import {
  countLoggedWorkingSets,
  describeSessionSets,
  formatLastPerformance,
  formatPerformanceSet,
} from './session-format';

function set(
  id: string,
  weight: number | null,
  reps: number | null,
  parentSetId: string | null = null,
): SessionSet {
  return { id, weight, reps, parentSetId };
}

function fixture(): SessionSet[] {
  return [
    set('w1', 135, 8),
    set('d1', 105, 5, 'w1'),
    set('d2', null, null, 'w1'),
    set('w2', 100, 5),
    set('d3', 80, 5, 'w2'),
    set('placeholder', null, null),
  ];
}

describe('describeSessionSets', () => {
  it('numbers working sets and links drops to their parent', () => {
    const descriptions = describeSessionSets(fixture());

    expect(descriptions[0]).toMatchObject({
      kind: 'working',
      setNumber: 1,
      parentSetNumber: null,
      dropNumber: null,
      isTrailingPlaceholder: false,
      filled: true,
      canDelete: true,
      canAddDrop: true,
    });
    expect(descriptions[1]).toMatchObject({
      kind: 'drop',
      setNumber: null,
      parentSetNumber: 1,
      dropNumber: 1,
      isTrailingPlaceholder: false,
      filled: true,
      canDelete: true,
      canAddDrop: false,
    });
    expect(descriptions[2]).toMatchObject({
      kind: 'drop',
      parentSetNumber: 1,
      dropNumber: 2,
      filled: false,
      canDelete: true,
      canAddDrop: false,
    });
    expect(descriptions[3]).toMatchObject({
      kind: 'working',
      setNumber: 2,
      parentSetNumber: null,
      filled: true,
      canDelete: true,
      canAddDrop: true,
    });
    expect(descriptions[4]).toMatchObject({
      kind: 'drop',
      parentSetNumber: 2,
      dropNumber: 1,
    });
    expect(descriptions[5]).toMatchObject({
      kind: 'working',
      setNumber: 3,
      isTrailingPlaceholder: true,
      filled: false,
      canDelete: false,
      canAddDrop: false,
    });
  });

  it('treats a lone empty or partial working set as the trailing placeholder', () => {
    const [empty] = describeSessionSets([set('only', null, null)]);
    const [partial] = describeSessionSets([set('only', 100, null)]);

    expect(empty).toMatchObject({
      kind: 'working',
      setNumber: 1,
      isTrailingPlaceholder: true,
      canDelete: false,
      canAddDrop: false,
    });
    expect(partial).toMatchObject({
      kind: 'working',
      setNumber: 1,
      isTrailingPlaceholder: true,
      filled: true,
      canDelete: false,
      canAddDrop: false,
    });
  });
});

describe('countLoggedWorkingSets', () => {
  it('counts filled working sets only', () => {
    expect(countLoggedWorkingSets(fixture())).toBe(2);
    expect(countLoggedWorkingSets([set('only', null, null)])).toBe(0);
  });
});

describe('formatPerformanceSet', () => {
  it('formats loaded, weight-only, bodyweight, and empty performances', () => {
    expect(formatPerformanceSet({ weight: 135, reps: 8 })).toBe('135×8');
    expect(formatPerformanceSet({ weight: 0, reps: 0 })).toBe('0×0');
    expect(formatPerformanceSet({ weight: 135, reps: null })).toBe('135×—');
    expect(formatPerformanceSet({ weight: null, reps: 12 })).toBe('BW×12');
    expect(formatPerformanceSet({ weight: null, reps: null })).toBe('—');
  });
});

describe('formatLastPerformance', () => {
  it('joins performances and returns null when absent', () => {
    expect(
      formatLastPerformance([
        { weight: 135, reps: 8 },
        { weight: 100, reps: 5 },
      ]),
    ).toBe('135×8, 100×5');
    expect(formatLastPerformance([])).toBeNull();
    expect(formatLastPerformance(null)).toBeNull();
    expect(formatLastPerformance(undefined)).toBeNull();
  });
});
