import {apiRequest} from '../api/http-client';

/** The signed-in owner and their gym, as the Gym server describes them. */
export type ServerAccount = {owner: {id: number; name: string; username: string}; gym: {id: number; name: string}};

const post = (body: unknown) => ({method: 'POST', body: JSON.stringify(body)});

/** Sign-in endpoints of the Gym server (apps/server/src/routes/app.ts). */
export const authApi = {
  login: (username: string, password: string) => apiRequest<ServerAccount & {token: string}>('/api/app/login', post({username, password})),
  logout: () => apiRequest<unknown>('/api/app/logout', post({})),
  me: () => apiRequest<ServerAccount>('/api/app/me'),
};
