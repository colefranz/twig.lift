import {
  gymInvariantViolations,
  sessionInvariantViolations,
  type GymRecords,
  type WorkoutSession,
} from '@branz/contracts';
import { GymValidationError } from './errors';

export function assertSessionInvariants(
  session: WorkoutSession,
  exerciseIds?: ReadonlySet<string>,
): void {
  const violations = sessionInvariantViolations(session, exerciseIds);
  if (violations.length > 0) {
    throw new GymValidationError('Workout session is invalid.', violations);
  }
}

export function assertGymInvariants(records: GymRecords): void {
  const violations = gymInvariantViolations(records);
  if (violations.length > 0) {
    throw new GymValidationError('Workout data is invalid.', violations);
  }
}
