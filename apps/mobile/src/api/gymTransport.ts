import {apiRequest} from '../services/api/http-client';

/** Sends one gym data call to the Gym server. Replaced in tests by a local run (test/jest.setup.js). */
export async function sendGymCall(fn: string, args: unknown[]): Promise<unknown> {
  const response = await apiRequest<{result?: unknown}>('/api/app/call', {method: 'POST', body: JSON.stringify({fn, args})});
  return response.result;
}
