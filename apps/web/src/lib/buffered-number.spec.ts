import { describe, expect, it } from 'vitest';
import {
  changeBufferedNumber,
  commitBufferedNumber,
  createBufferedNumberState,
  reconcileBufferedNumber,
  revertBufferedNumber,
} from './buffered-number';
import { parseRepsText } from './numeric-input';

describe('changeBufferedNumber', () => {
  it('commits valid changes immediately and ignores duplicates', () => {
    const initial = createBufferedNumberState(null);
    const step = changeBufferedNumber(initial, '8', parseRepsText);
    expect(step.commit).toBe(8);
    expect(step.state).toMatchObject({ draft: '8', lastRequested: 8 });

    const duplicate = changeBufferedNumber(step.state, '8', parseRepsText);
    expect(duplicate.commit).toBeUndefined();
    expect(duplicate.state).toEqual({ ...step.state, draft: '8' });

    expect(changeBufferedNumber(step.state, '', parseRepsText)).toEqual({
      state: { ...step.state, draft: '' },
    });
    expect(changeBufferedNumber(step.state, 'abc', parseRepsText)).toEqual({
      state: { ...step.state, draft: 'abc' },
    });
  });

  it('commits a final value equal to the stale acknowledged value after intermediate commits', () => {
    const initial = createBufferedNumberState(135);
    const one = changeBufferedNumber(initial, '1', parseRepsText);
    const thirteen = changeBufferedNumber(one.state, '13', parseRepsText);
    const final = changeBufferedNumber(thirteen.state, '135', parseRepsText);
    expect(one.commit).toBe(1);
    expect(thirteen.commit).toBe(13);
    expect(final.commit).toBe(135);
    expect(final.state).toMatchObject({
      draft: '135',
      acknowledged: 135,
      lastRequested: 135,
    });
  });
});

describe('commitBufferedNumber', () => {
  it('clears empty input to null on blur', () => {
    const cleared = commitBufferedNumber(
      { ...createBufferedNumberState(8), draft: '' },
      parseRepsText,
    );
    expect(cleared.commit).toBeNull();
    expect(cleared.state.draft).toBe('');
    expect(
      commitBufferedNumber(createBufferedNumberState(null), parseRepsText),
    ).toEqual({ state: createBufferedNumberState(null) });
  });

  it('reverts invalid drafts without committing', () => {
    const step = commitBufferedNumber(
      { ...createBufferedNumberState(8), draft: 'abc' },
      parseRepsText,
    );
    expect(step.commit).toBeUndefined();
    expect(step.state.draft).toBeNull();
  });

  it('commits a draft that differs from the last requested value on Enter or blur', () => {
    const typing = changeBufferedNumber(
      createBufferedNumberState(135),
      '13',
      parseRepsText,
    );
    const staleAcknowledged = { ...typing.state, draft: '135' };
    const step = commitBufferedNumber(staleAcknowledged, parseRepsText);
    expect(step.commit).toBe(135);
    expect(step.state).toMatchObject({
      draft: '135',
      acknowledged: 135,
      lastRequested: 135,
    });
  });

  it('dedupes values matching the last requested value', () => {
    const typing = changeBufferedNumber(
      createBufferedNumberState(135),
      '135',
      parseRepsText,
    );
    const step = commitBufferedNumber(typing.state, parseRepsText);
    expect(step.commit).toBeUndefined();
    expect(step.state.draft).toBeNull();
  });

  it('keeps the draft visible on Enter and blur while a commit is in flight', () => {
    const typing = changeBufferedNumber(
      createBufferedNumberState(8),
      '10',
      parseRepsText,
    );
    const enter = commitBufferedNumber(typing.state, parseRepsText);
    expect(enter.commit).toBeUndefined();
    expect(enter.state.draft).toBe('10');
    const blur = commitBufferedNumber(typing.state, parseRepsText);
    expect(blur.commit).toBeUndefined();
    expect(blur.state.draft).toBe('10');
  });

  it('keeps the typed value on Enter before the first acknowledgement', () => {
    const typing = changeBufferedNumber(
      createBufferedNumberState(null),
      '10',
      parseRepsText,
    );
    const enter = commitBufferedNumber(typing.state, parseRepsText);
    expect(enter.commit).toBeUndefined();
    expect(enter.state.draft).toBe('10');
  });

  it('resets the failed flag when clearing a retryable draft equal to the acknowledged value', () => {
    const retryable = {
      draft: '13',
      acknowledged: 13,
      lastRequested: 13,
      lastRequestFailed: true,
    };
    const cleared = commitBufferedNumber(retryable, parseRepsText);
    expect(cleared.commit).toBeUndefined();
    expect(cleared.state).toEqual({
      draft: null,
      acknowledged: 13,
      lastRequested: 13,
      lastRequestFailed: false,
    });
    expect(
      changeBufferedNumber(cleared.state, '13', parseRepsText).commit,
    ).toBeUndefined();
  });
});

describe('reconcileBufferedNumber', () => {
  it('clears the draft once the acknowledged value matches', () => {
    const typing = changeBufferedNumber(
      createBufferedNumberState(null),
      '8',
      parseRepsText,
    );
    expect(reconcileBufferedNumber(typing.state, 8, parseRepsText)).toEqual({
      draft: null,
      acknowledged: 8,
      lastRequested: 8,
      lastRequestFailed: false,
    });
  });

  it('keeps a pending draft until the request settles', () => {
    const typing = changeBufferedNumber(
      createBufferedNumberState(null),
      '10',
      parseRepsText,
    );
    const pending = reconcileBufferedNumber(
      typing.state,
      10,
      parseRepsText,
      true,
    );
    expect(pending).toEqual({
      draft: '10',
      acknowledged: 10,
      lastRequested: 10,
      lastRequestFailed: false,
    });
    expect(reconcileBufferedNumber(pending, 10, parseRepsText)).toEqual({
      draft: null,
      acknowledged: 10,
      lastRequested: 10,
      lastRequestFailed: false,
    });
  });

  it('keeps an idle mismatched draft retryable and rebases the last requested value', () => {
    const typing = changeBufferedNumber(
      createBufferedNumberState(8),
      '13',
      parseRepsText,
    );
    const reconciled = reconcileBufferedNumber(typing.state, 20, parseRepsText);
    expect(reconciled).toEqual({
      draft: '13',
      acknowledged: 20,
      lastRequested: 20,
      lastRequestFailed: true,
    });
    expect(commitBufferedNumber(reconciled, parseRepsText).commit).toBe(13);
    expect(commitBufferedNumber(reconciled, parseRepsText).state).toMatchObject(
      { draft: '13', acknowledged: 20, lastRequested: 13 },
    );
  });

  it('preserves retryability when an external change settles after a pending draft', () => {
    const typing = changeBufferedNumber(
      createBufferedNumberState(8),
      '13',
      parseRepsText,
    );
    const pending = reconcileBufferedNumber(
      typing.state,
      20,
      parseRepsText,
      true,
    );
    expect(pending).toEqual({
      draft: '13',
      acknowledged: 20,
      lastRequested: 13,
      lastRequestFailed: false,
    });
    const settled = reconcileBufferedNumber(pending, 20, parseRepsText);
    expect(settled).toEqual({
      draft: '13',
      acknowledged: 20,
      lastRequested: 20,
      lastRequestFailed: true,
    });
    expect(commitBufferedNumber(settled, parseRepsText).commit).toBe(13);
  });

  it('repairs a stale last requested value on settlement when the acknowledged value is unchanged', () => {
    const typing = changeBufferedNumber(
      createBufferedNumberState(8),
      '13',
      parseRepsText,
    );
    const pending = reconcileBufferedNumber(
      typing.state,
      20,
      parseRepsText,
      true,
    );
    const escaped = { ...pending, draft: null };
    const settled = reconcileBufferedNumber(escaped, 20, parseRepsText);
    expect(settled).toEqual({
      draft: null,
      acknowledged: 20,
      lastRequested: 20,
      lastRequestFailed: false,
    });
    expect(changeBufferedNumber(settled, '13', parseRepsText).commit).toBe(13);
  });
});

describe('revertBufferedNumber', () => {
  it('keeps a rejected value retryable', () => {
    const typing = changeBufferedNumber(
      createBufferedNumberState(8),
      '13',
      parseRepsText,
    );
    const reverted = revertBufferedNumber(typing.state, 13);
    expect(reverted).toEqual({
      draft: '13',
      acknowledged: 8,
      lastRequested: 8,
      lastRequestFailed: true,
    });
    expect(changeBufferedNumber(reverted, '13', parseRepsText).commit).toBe(13);
    expect(commitBufferedNumber(reverted, parseRepsText).commit).toBe(13);
  });

  it('ignores rejections from superseded requests', () => {
    const typing = changeBufferedNumber(
      createBufferedNumberState(135),
      '1',
      parseRepsText,
    );
    const latest = changeBufferedNumber(typing.state, '13', parseRepsText);
    expect(revertBufferedNumber(latest.state, 1)).toBe(latest.state);
  });

  it('retries after every queued attempt rejects from the same acknowledgement', () => {
    const initial = createBufferedNumberState(135);
    const one = changeBufferedNumber(initial, '1', parseRepsText);
    const thirteen = changeBufferedNumber(one.state, '13', parseRepsText);
    const full = changeBufferedNumber(thirteen.state, '135', parseRepsText);
    let state = full.state;
    state = revertBufferedNumber(state, 1);
    state = revertBufferedNumber(state, 13);
    state = revertBufferedNumber(state, 135);
    expect(state).toEqual({
      draft: '135',
      acknowledged: 135,
      lastRequested: 135,
      lastRequestFailed: true,
    });
    expect(changeBufferedNumber(state, '13', parseRepsText).commit).toBe(13);
    expect(changeBufferedNumber(state, '135', parseRepsText).commit).toBe(135);
    expect(
      commitBufferedNumber({ ...state, draft: '13' }, parseRepsText).commit,
    ).toBe(13);
  });
});
