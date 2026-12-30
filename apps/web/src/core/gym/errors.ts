import { AppError } from '../app-error';

export class GymError extends AppError {
  constructor(message: string, code = 'gym') {
    super(message, code);
    this.name = 'GymError';
  }
}

export class ActiveSessionExistsError extends GymError {
  readonly activeSessionId: string;

  constructor(activeSessionId: string) {
    super('A workout session is already active.', 'gym-active-session-exists');
    this.name = 'ActiveSessionExistsError';
    this.activeSessionId = activeSessionId;
  }
}

export type GymNotFoundSubject =
  | 'active-session'
  | 'set'
  | 'session-exercise'
  | 'session'
  | 'exercise'
  | 'template'
  | 'unknown';

export class GymNotFoundError extends GymError {
  readonly subject: GymNotFoundSubject;

  constructor(
    message = 'Workout data was not found.',
    subject: GymNotFoundSubject = 'unknown',
  ) {
    super(message, 'gym-not-found');
    this.name = 'GymNotFoundError';
    this.subject = subject;
  }
}

export class GymValidationError extends GymError {
  readonly violations: readonly string[];

  constructor(
    message = 'Workout data is invalid.',
    violations: readonly string[] = [],
  ) {
    super(message, 'gym-validation');
    this.name = 'GymValidationError';
    this.violations = violations;
  }
}
