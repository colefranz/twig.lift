import { GymNotFoundError, GymValidationError } from '../core/gym/errors';

export function commandErrorMessage(error: unknown, fallback: string): string {
  if (error instanceof GymNotFoundError) {
    switch (error.subject) {
      case 'active-session':
        return 'This workout is no longer active.';
      case 'set':
        return 'That set is no longer available.';
      case 'session-exercise':
        return 'That exercise is no longer in this workout.';
      case 'session':
        return 'That workout could not be found.';
      case 'exercise':
        return 'That exercise could not be found.';
      case 'template':
        return 'That workout could not be found.';
      default:
        return fallback;
    }
  }
  if (error instanceof GymValidationError) {
    const message = error.message.trim();
    return message.length > 0 ? message : fallback;
  }
  return fallback;
}
