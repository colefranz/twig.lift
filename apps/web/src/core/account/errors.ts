import { AppError } from '../app-error';

export const ACCOUNT_ERROR_CODES = {
  duplicateName: 'account-duplicate-name',
  notFound: 'account-not-found',
  validation: 'account-validation',
} as const;

export class AccountError extends AppError {
  constructor(message: string, code: string) {
    super(message, code);
    this.name = 'AccountError';
  }
}

export class DuplicateAccountNameError extends AccountError {
  constructor(name: string) {
    super(
      `An account named "${name}" already exists.`,
      ACCOUNT_ERROR_CODES.duplicateName,
    );
    this.name = 'DuplicateAccountNameError';
  }
}

export class AccountNotFoundError extends AccountError {
  constructor(message = 'Account not found.') {
    super(message, ACCOUNT_ERROR_CODES.notFound);
    this.name = 'AccountNotFoundError';
  }
}

export class AccountValidationError extends AccountError {
  readonly violations: readonly string[];

  constructor(
    message = 'Account details are invalid.',
    violations: readonly string[] = [],
  ) {
    super(message, ACCOUNT_ERROR_CODES.validation);
    this.name = 'AccountValidationError';
    this.violations = violations;
  }
}
