import { describe, expect, it } from 'vitest';
import { formatRelativeTime } from './relative-time';

const NOW = new Date('2026-01-10T12:00:00.000Z');

describe('formatRelativeTime', () => {
  it('formats elapsed time from minutes to days', () => {
    expect(formatRelativeTime('2026-01-10T11:59:30.000Z', NOW)).toBe(
      'just now',
    );
    expect(formatRelativeTime('2026-01-10T11:55:00.000Z', NOW)).toBe('5m ago');
    expect(formatRelativeTime('2026-01-10T09:00:00.000Z', NOW)).toBe('3h ago');
    expect(formatRelativeTime('2026-01-08T12:00:00.000Z', NOW)).toBe('2d ago');
  });

  it('treats future and unparseable timestamps as just now', () => {
    expect(formatRelativeTime('2026-01-10T13:00:00.000Z', NOW)).toBe(
      'just now',
    );
    expect(formatRelativeTime('not-a-date', NOW)).toBe('just now');
  });
});
