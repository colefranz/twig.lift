import { describe, expect, it } from 'vitest';
import {
  ACCOUNT_NAME_MAX_LENGTH,
  accountRecordSchema,
  normalizeAccountName,
  type AccountRecord,
} from './account.js';

const TIMESTAMP = '2026-01-01T00:00:00.000Z';

function account(overrides: Partial<AccountRecord> = {}): AccountRecord {
  const name = overrides.name ?? 'Cole';
  return {
    id: '00000000-0000-4000-8000-000000000001',
    name,
    nameKey: normalizeAccountName(name),
    createdAt: TIMESTAMP,
    updatedAt: TIMESTAMP,
    deletedAt: null,
    ...overrides,
  };
}

describe('normalizeAccountName', () => {
  it('trims, normalizes unicode, lowercases, and collapses whitespace', () => {
    expect(normalizeAccountName('  Cole   Francis  ')).toBe('cole francis');
    expect(normalizeAccountName('Cafe\u0301  USER')).toBe('café user');
  });
});

describe('accountRecordSchema', () => {
  it('accepts trimmed names and tombstones', () => {
    expect(accountRecordSchema.parse(account({ name: '  Cole  ' }))).toEqual(
      account(),
    );
    const deleted = account({
      deletedAt: '2026-01-02T00:00:00.000Z',
    });
    expect(accountRecordSchema.parse(deleted)).toEqual(deleted);
  });

  it('rejects blank names, overlong names, mismatched keys, and bad timestamps', () => {
    expect(() => accountRecordSchema.parse(account({ name: '   ' }))).toThrow();
    expect(() =>
      accountRecordSchema.parse(
        account({ name: 'a'.repeat(ACCOUNT_NAME_MAX_LENGTH + 1) }),
      ),
    ).toThrow();
    expect(() =>
      accountRecordSchema.parse(account({ name: 'Cole', nameKey: 'other' })),
    ).toThrow();
    expect(() =>
      accountRecordSchema.parse(account({ createdAt: 'yesterday' })),
    ).toThrow();
    expect(() =>
      accountRecordSchema.parse(account({ id: 'not-a-uuid' })),
    ).toThrow();
  });
});
