import type {CallArgs, CallResult, GymCall} from '@gym/domain/gymCalls';
import {deserializeError, type SerializedError} from '@gym/domain/gymErrors';
import {ApiError} from './api-error';
import {sendGymCall} from './gymTransport';

/**
 * Runs a gym data function on the Gym server (the list is src/domain/gymCalls.ts; the server side is
 * apps/server/src/gym/rpc.ts). Business errors come back as
 * their own classes (DuplicateMobileError…); connection problems are ApiError with isNetworkError.
 */
let unauthorized: (() => void) | null = null;
/** Called when the server no longer accepts the sign-in (password reset, account disabled). */
export function onUnauthorized(handler: (() => void) | null): void {
  unauthorized = handler;
}

export async function callGym<F extends GymCall>(fn: F, ...args: CallArgs<F>): Promise<CallResult<F>> {
  try {
    return (await sendGymCall(fn, args)) as CallResult<F>;
  } catch (error) {
    if (error instanceof ApiError && error.statusCode === 401) unauthorized?.();
    const details = error instanceof ApiError ? (error.details as {details?: SerializedError} | undefined)?.details : undefined;
    if (error instanceof ApiError && error.code === 'domainError' && details) throw deserializeError(details);
    throw error;
  }
}
