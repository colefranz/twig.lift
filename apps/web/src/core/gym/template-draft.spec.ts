import { RECORD_NAME_MAX_LENGTH } from '@branz/contracts';
import { describe, expect, it } from 'vitest';
import {
  addExercise,
  canSaveDraft,
  draftFromTemplate,
  duplicateTemplateName,
  emptyDraft,
  hasExercise,
  isValidWorkoutName,
  moveExercise,
  removeExercise,
  workoutNameError,
} from './template-draft';

describe('workout drafts', () => {
  it('creates empty drafts and copies templates', () => {
    expect(emptyDraft('amber')).toEqual({
      name: '',
      color: 'amber',
      exerciseIds: [],
    });
    const source = {
      name: 'Push Day',
      color: 'teal' as const,
      exerciseIds: ['ex-a', 'ex-b'],
    };
    const draft = draftFromTemplate(source);
    expect(draft).toEqual({
      name: 'Push Day',
      color: 'teal',
      exerciseIds: ['ex-a', 'ex-b'],
    });
    expect(draft.exerciseIds).not.toBe(source.exerciseIds);
  });

  it('validates names and save readiness', () => {
    expect(isValidWorkoutName('  Push Day  ')).toBe(true);
    expect(isValidWorkoutName('   ')).toBe(false);
    expect(isValidWorkoutName('A'.repeat(RECORD_NAME_MAX_LENGTH))).toBe(true);
    expect(isValidWorkoutName('A'.repeat(RECORD_NAME_MAX_LENGTH + 1))).toBe(
      false,
    );
    expect(workoutNameError('   ')).toBe('Name is required.');
    expect(workoutNameError('A'.repeat(RECORD_NAME_MAX_LENGTH + 1))).toBe(
      `Name must be ${RECORD_NAME_MAX_LENGTH} characters or fewer.`,
    );
    expect(workoutNameError('  Push Day  ')).toBeNull();
    expect(
      canSaveDraft({ name: 'Push Day', color: 'rose', exerciseIds: [] }),
    ).toBe(false);
    expect(
      canSaveDraft({ name: '   ', color: 'rose', exerciseIds: ['ex-a'] }),
    ).toBe(false);
    const ready = {
      name: 'Push Day',
      color: 'rose' as const,
      exerciseIds: ['ex-a'],
    };
    expect(canSaveDraft(ready)).toBe(true);
  });

  it('adds and removes exercises in order without duplicates or blanks', () => {
    let draft = emptyDraft('rose');
    draft = addExercise(draft, 'ex-a');
    draft = addExercise(draft, 'ex-b');
    expect(draft.exerciseIds).toEqual(['ex-a', 'ex-b']);
    expect(addExercise(draft, 'ex-a')).toBe(draft);
    expect(addExercise(draft, '   ')).toBe(draft);
    expect(hasExercise(draft, 'ex-b')).toBe(true);
    expect(hasExercise(draft, 'ex-c')).toBe(false);

    const removed = removeExercise(draft, 'ex-a');
    expect(removed.exerciseIds).toEqual(['ex-b']);
    expect(removeExercise(removed, 'ex-c')).toBe(removed);
  });

  it('reorders exercises without mutating the draft', () => {
    const draft = {
      name: 'Push Day',
      color: 'rose' as const,
      exerciseIds: ['ex-a', 'ex-b', 'ex-c'],
    };
    expect(moveExercise(draft, 'ex-c', 0).exerciseIds).toEqual([
      'ex-c',
      'ex-a',
      'ex-b',
    ]);
    expect(moveExercise(draft, 'ex-a', 2).exerciseIds).toEqual([
      'ex-b',
      'ex-c',
      'ex-a',
    ]);
    expect(draft.exerciseIds).toEqual(['ex-a', 'ex-b', 'ex-c']);
    expect(moveExercise(draft, 'ex-b', 1)).toBe(draft);
    expect(moveExercise(draft, 'ex-b', 3)).toBe(draft);
    expect(moveExercise(draft, 'missing', 0)).toBe(draft);
  });

  it('builds duplicate names capped at the maximum length', () => {
    expect(duplicateTemplateName('Push Day')).toBe('Push Day (Copy)');

    const baseLength = RECORD_NAME_MAX_LENGTH - ' (Copy)'.length;
    const capped = duplicateTemplateName('A'.repeat(RECORD_NAME_MAX_LENGTH));
    expect(capped).toBe(`${'A'.repeat(baseLength)} (Copy)`);
    expect(capped.length).toBe(RECORD_NAME_MAX_LENGTH);

    const spacedBase = `${'B'.repeat(baseLength - 1)} C`;
    const spaced = duplicateTemplateName(spacedBase);
    expect(spaced).toBe(`${'B'.repeat(baseLength - 1)} (Copy)`);
    expect(spaced.length).toBeLessThan(RECORD_NAME_MAX_LENGTH);
  });
});
