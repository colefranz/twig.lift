import { normalizeAccountName, type AccountRecord } from '@branz/contracts';

export const V2_SCHEMA_FIXTURE = {
  databaseName: 'twig-lift-db',
  version: 2,
  stores: [
    {
      name: 'accounts',
      keyPath: 'id',
      indexes: [{ name: 'byNameKey', keyPath: 'nameKey', unique: true }],
    },
    {
      name: 'exercises',
      keyPath: 'id',
      indexes: [{ name: 'byNameKey', keyPath: 'nameKey', unique: true }],
    },
    {
      name: 'workoutSessions',
      keyPath: 'id',
      indexes: [
        { name: 'byStarted', keyPath: 'startedAt', unique: false },
        { name: 'byStatus', keyPath: 'status', unique: false },
      ],
    },
    {
      name: 'workoutTemplates',
      keyPath: 'id',
      indexes: [],
    },
  ],
} as const;

const ACCOUNT_ID = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';
const CREATED_AT = '2026-01-01T00:00:00.000Z';

export const V2_ACCOUNT_FIXTURE: AccountRecord = {
  id: ACCOUNT_ID,
  name: 'Fixture Account',
  nameKey: normalizeAccountName('Fixture Account'),
  createdAt: CREATED_AT,
  updatedAt: '2026-01-02T00:00:00.000Z',
  deletedAt: null,
};
