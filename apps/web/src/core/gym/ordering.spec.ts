import { describe, expect, it } from 'vitest';
import { moveToIndex } from './ordering';

describe('moveToIndex', () => {
  const items = ['a', 'b', 'c', 'd'] as const;

  it('moves an item up, down, to the top, and to the bottom', () => {
    expect(moveToIndex(items, 2, 1)).toEqual(['a', 'c', 'b', 'd']);
    expect(moveToIndex(items, 1, 2)).toEqual(['a', 'c', 'b', 'd']);
    expect(moveToIndex(items, 3, 0)).toEqual(['d', 'a', 'b', 'c']);
    expect(moveToIndex(items, 0, 3)).toEqual(['b', 'c', 'd', 'a']);
  });

  it('returns the same list for no-ops and out-of-range indexes', () => {
    expect(moveToIndex(items, 1, 1)).toBe(items);
    expect(moveToIndex(items, -1, 1)).toBe(items);
    expect(moveToIndex(items, 0, 4)).toBe(items);
    expect(moveToIndex(items, 0, 1.5)).toBe(items);
    expect(moveToIndex([], 0, 0)).toEqual([]);
  });
});
