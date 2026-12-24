import {InvalidBackupError, type BackupProblem} from './backup';
import {InvalidPaymentError} from './payments';

/**
 * Business errors the Gym server can answer with. The server throws them (apps/server/src/gym),
 * sends them as JSON, and the app rebuilds the same class so screens can check `instanceof`.
 */
export class DuplicateMobileError extends Error {
  constructor(
    public readonly existingMemberId: number,
    public readonly existingName: string,
  ) {
    super('Mobile number already registered');
    this.name = 'DuplicateMobileError';
  }
}

export class NoFeeRateError extends Error {
  constructor() {
    super('No fee rate exists for this package');
    this.name = 'NoFeeRateError';
  }
}

export class PaymentExceedsFeeError extends Error {
  constructor() {
    super('Payment is more than the package fee');
    this.name = 'PaymentExceedsFeeError';
  }
}

export class MemberNotFoundError extends Error {
  constructor() {
    super('Member not found');
    this.name = 'MemberNotFoundError';
  }
}

/** The amount received is more than everything the member owes. */
export class PaymentExceedsDueError extends Error {
  constructor(public readonly maxAmount: number) {
    super('Payment is more than the total due');
    this.name = 'PaymentExceedsDueError';
  }
}

export class FreezeNotAllowedError extends Error {
  constructor() {
    super('This package cannot be frozen or resumed today');
    this.name = 'FreezeNotAllowedError';
  }
}

/** Another package on sale already has this name and length. */
export class DuplicatePackageError extends Error {
  constructor() {
    super('Package already exists');
    this.name = 'DuplicatePackageError';
  }
}

/** Without any package nobody could be added or renewed. */
export class LastPackageError extends Error {
  constructor() {
    super('The last package cannot be deleted');
    this.name = 'LastPackageError';
  }
}

export type SerializedError = {name: string; message: string; existingMemberId?: number; existingName?: string; maxAmount?: number};

const REBUILD: Record<string, (e: SerializedError) => Error> = {
  DuplicateMobileError: e => new DuplicateMobileError(Number(e.existingMemberId), String(e.existingName ?? '')),
  NoFeeRateError: () => new NoFeeRateError(),
  PaymentExceedsFeeError: () => new PaymentExceedsFeeError(),
  MemberNotFoundError: () => new MemberNotFoundError(),
  PaymentExceedsDueError: e => new PaymentExceedsDueError(Number(e.maxAmount)),
  FreezeNotAllowedError: () => new FreezeNotAllowedError(),
  DuplicatePackageError: () => new DuplicatePackageError(),
  LastPackageError: () => new LastPackageError(),
  InvalidBackupError: e => new InvalidBackupError(e.message as BackupProblem),
  InvalidPaymentError: e => new InvalidPaymentError(e.message),
};

/** Server side: a business error to send to the app, or null for anything else (a bug: logged, sent as a 500). */
export function serializeError(error: unknown): SerializedError | null {
  if (!(error instanceof Error) || !REBUILD[error.name]) return null;
  const {existingMemberId, existingName, maxAmount, problem} = error as Error & Partial<SerializedError> & {problem?: string};
  return {name: error.name, message: problem ?? error.message, existingMemberId, existingName, maxAmount};
}

/** App side: the same error class again. */
export function deserializeError(data: SerializedError): Error {
  return REBUILD[data.name]?.(data) ?? new Error(data.message);
}
