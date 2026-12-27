import type { SessionSet } from '@branz/contracts';
import { describe, expect, it } from 'vitest';
import { SET_PREFILL_CAPABILITIES, suggestedWeightForSet } from './set-prefill';

function set(
  id: string,
  weight: number | null,
  parentSetId: string | null = null,
  reps: number | null = null,
): SessionSet {
  return { id, weight, reps, duration: null, parentSetId };
}

describe('SET_PREFILL_CAPABILITIES', () => {
  it('enables weight prefill only for weight_reps', () => {
    expect(SET_PREFILL_CAPABILITIES.weight_reps.prefillWeight).toBe(true);
    expect(SET_PREFILL_CAPABILITIES.reps_only.prefillWeight).toBe(false);
    expect(SET_PREFILL_CAPABILITIES.time.prefillWeight).toBe(false);
  });
});

describe('suggestedWeightForSet', () => {
  it('uses the most recent preceding working set weight', () => {
    const sets = [set('w1', 135), set('w2', 120), set('w3', null)];

    expect(
      suggestedWeightForSet({
        trackingType: 'weight_reps',
        sets,
        targetSetId: 'w3',
        lastPerformanceSets: [set('h1', 90)],
      }),
    ).toBe(120);
  });

  it('ignores drops when finding the preceding working set', () => {
    const sets = [set('w1', 135), set('drop', 95, 'w1'), set('w2', null)];

    expect(
      suggestedWeightForSet({
        trackingType: 'weight_reps',
        sets,
        targetSetId: 'w2',
        lastPerformanceSets: [set('h1', 90)],
      }),
    ).toBe(135);
  });

  it('skips unfilled preceding working sets', () => {
    const sets = [set('w1', 135), set('w2', null), set('w3', null)];

    expect(
      suggestedWeightForSet({
        trackingType: 'weight_reps',
        sets,
        targetSetId: 'w3',
        lastPerformanceSets: [set('h1', 90)],
      }),
    ).toBe(135);
  });

  it('returns null when the preceding working set is bodyweight', () => {
    const sets = [
      set('w1', 135, null, 8),
      set('w2', null, null, 8),
      set('w3', null),
    ];

    expect(
      suggestedWeightForSet({
        trackingType: 'weight_reps',
        sets,
        targetSetId: 'w3',
        lastPerformanceSets: [set('h1', 90)],
      }),
    ).toBeNull();
  });

  it('returns null for a drop or filled target set', () => {
    const sets = [
      set('w1', 135),
      set('drop', null, 'w1'),
      set('w2', 100, null, 8),
    ];

    expect(
      suggestedWeightForSet({
        trackingType: 'weight_reps',
        sets,
        targetSetId: 'drop',
        lastPerformanceSets: [set('h1', 90)],
      }),
    ).toBeNull();
    expect(
      suggestedWeightForSet({
        trackingType: 'weight_reps',
        sets,
        targetSetId: 'w2',
        lastPerformanceSets: [set('h1', 90)],
      }),
    ).toBeNull();
  });

  it('falls back to last performance for the first working set', () => {
    const sets = [set('w1', null)];

    expect(
      suggestedWeightForSet({
        trackingType: 'weight_reps',
        sets,
        targetSetId: 'w1',
        lastPerformanceSets: [
          set('h1', 130),
          set('drop', 40, 'h1'),
          set('h2', 110),
        ],
      }),
    ).toBe(110);
  });

  it('returns null when the last performance working set has no weight', () => {
    const sets = [set('w1', null)];

    expect(
      suggestedWeightForSet({
        trackingType: 'weight_reps',
        sets,
        targetSetId: 'w1',
        lastPerformanceSets: [set('h1', 130), set('h2', null)],
      }),
    ).toBeNull();
  });

  it('returns null for reps_only and time tracking types', () => {
    const sets = [set('w1', null)];

    expect(
      suggestedWeightForSet({
        trackingType: 'reps_only',
        sets,
        targetSetId: 'w1',
        lastPerformanceSets: [set('h1', 130)],
      }),
    ).toBeNull();
    expect(
      suggestedWeightForSet({
        trackingType: 'time',
        sets,
        targetSetId: 'w1',
        lastPerformanceSets: [set('h1', 130)],
      }),
    ).toBeNull();
  });

  it('defaults a missing tracking type to weight_reps', () => {
    expect(
      suggestedWeightForSet({
        sets: [set('w1', null)],
        targetSetId: 'w1',
        lastPerformanceSets: [set('h1', 90)],
      }),
    ).toBe(90);
  });

  it('returns null when there is no history or preceding weight', () => {
    expect(
      suggestedWeightForSet({
        trackingType: 'weight_reps',
        sets: [set('w1', null)],
        targetSetId: 'w1',
        lastPerformanceSets: null,
      }),
    ).toBeNull();
  });
});
