import axios from 'axios';

export interface AppError {
  message: string;
  statusCode?: number;
  code?: string;
  fieldErrors?: Record<string, string>;
  isNetworkError?: boolean;
}

export class ApiError extends Error implements AppError {
  constructor(message: string, public readonly statusCode?: number, public readonly code?: string, public readonly fieldErrors?: Record<string, string>, public readonly isNetworkError = false, public readonly details?: unknown) {
    super(message);
    this.name = 'ApiError';
  }
  get status(): number | undefined { return this.statusCode; }
}

export function normalizeApiError(error: unknown): ApiError {
  if (error instanceof ApiError) return error;
  if (!axios.isAxiosError(error)) return new ApiError('Something went wrong. Please try again.');
  if (error.code === 'ERR_CANCELED') return new ApiError('Request cancelled.', undefined, 'CANCELLED');
  if (error.code === 'ECONNABORTED') return new ApiError('The request timed out.', undefined, 'TIMEOUT', undefined, true);
  if (!error.response) return new ApiError('Check your internet connection and try again.', undefined, 'NETWORK_ERROR', undefined, true);
  const status = error.response.status;
  // The Gym server names the problem in `error` (for example 'wrongCredentials').
  const data = error.response.data as {code?: string; error?: string; fieldErrors?: Record<string, string>} | undefined;
  const messages: Record<number, string> = {401: 'Your session has expired. Please sign in again.', 403: 'You do not have permission to perform this action.', 404: 'The requested information was not found.', 408: 'The request timed out.', 422: 'Please check the submitted information.', 500: 'The server is temporarily unavailable.'};
  return new ApiError(messages[status] ?? (status >= 500 ? 'The server is temporarily unavailable.' : 'The request could not be completed.'), status, data?.code ?? data?.error, data?.fieldErrors, false, data);
}
