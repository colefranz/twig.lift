import type {
  AccountRecord,
  ExerciseRecord,
  WorkoutSession,
  WorkoutSessionStatus,
  WorkoutTemplate,
} from '@branz/contracts';

export interface StorageClock {
  now(): Date;
  nextTimestamp(): string;
  createId(): string;
}

export interface AccountsReader {
  get(id: string): Promise<AccountRecord | null>;
  getByNameKey(nameKey: string): Promise<AccountRecord | null>;
  list(): Promise<AccountRecord[]>;
}

export interface AccountsWriter extends AccountsReader {
  put(account: AccountRecord): Promise<void>;
  delete(id: string): Promise<void>;
}

export interface AccountsStore {
  read<R>(work: (reader: AccountsReader) => Promise<R>): Promise<R>;
  write<R>(work: (writer: AccountsWriter) => Promise<R>): Promise<R>;
}

export interface ExercisesReader {
  get(id: string): Promise<ExerciseRecord | null>;
  getByNameKey(nameKey: string): Promise<ExerciseRecord | null>;
  list(): Promise<ExerciseRecord[]>;
}

export interface ExercisesWriter extends ExercisesReader {
  put(exercise: ExerciseRecord): Promise<void>;
}

export interface WorkoutTemplatesReader {
  get(id: string): Promise<WorkoutTemplate | null>;
  list(): Promise<WorkoutTemplate[]>;
}

export interface WorkoutTemplatesWriter extends WorkoutTemplatesReader {
  put(template: WorkoutTemplate): Promise<void>;
}

export interface WorkoutSessionsReader {
  get(id: string): Promise<WorkoutSession | null>;
  list(): Promise<WorkoutSession[]>;
  listByStatus(status: WorkoutSessionStatus): Promise<WorkoutSession[]>;
  listByStarted(): Promise<WorkoutSession[]>;
}

export interface WorkoutSessionsWriter extends WorkoutSessionsReader {
  put(session: WorkoutSession): Promise<void>;
  delete(id: string): Promise<void>;
}

export interface GymReader {
  readonly exercises: ExercisesReader;
  readonly workoutTemplates: WorkoutTemplatesReader;
  readonly workoutSessions: WorkoutSessionsReader;
}

export interface GymWriter extends GymReader {
  readonly exercises: ExercisesWriter;
  readonly workoutTemplates: WorkoutTemplatesWriter;
  readonly workoutSessions: WorkoutSessionsWriter;
}

export interface GymScopedStore<TReader, TWriter> {
  read<R>(work: (reader: TReader) => Promise<R>): Promise<R>;
  write<R>(work: (writer: TWriter) => Promise<R>): Promise<R>;
}

export type GymStoreKey = keyof GymReader;

export interface GymStore {
  read<R>(work: (reader: GymReader) => Promise<R>): Promise<R>;
  write<R>(work: (writer: GymWriter) => Promise<R>): Promise<R>;
  scope<K extends GymStoreKey>(
    stores: readonly K[],
  ): GymScopedStore<Pick<GymReader, K>, Pick<GymWriter, K>>;
  readonly exercises: GymScopedStore<ExercisesReader, ExercisesWriter>;
  readonly workoutTemplates: GymScopedStore<
    WorkoutTemplatesReader,
    WorkoutTemplatesWriter
  >;
  readonly workoutSessions: GymScopedStore<
    WorkoutSessionsReader,
    WorkoutSessionsWriter
  >;
}

export interface SnapshotContents {
  readonly exercises: ExerciseRecord[];
  readonly workoutTemplates: WorkoutTemplate[];
  readonly workoutSessions: WorkoutSession[];
}

export interface SnapshotStore {
  readAll(): Promise<SnapshotContents>;
  replaceAll(
    contents: SnapshotContents,
    options?: SnapshotReplaceOptions,
  ): Promise<void>;
}

export interface SnapshotReplaceOptions {
  readonly origin?: WriteOrigin;
}

export type WriteOrigin = 'local' | 'remote';

export interface StorageWriteEvent {
  readonly stores: readonly string[];
  readonly origin: WriteOrigin;
}

export type StorageWriteListener = (event: StorageWriteEvent) => void;

export interface Storage {
  readonly clock: StorageClock;
  readonly account: AccountsStore;
  readonly gym: GymStore;
  readonly snapshot: SnapshotStore;
  onWrite(listener: StorageWriteListener): () => void;
}
