import axios, {type AxiosRequestConfig, type InternalAxiosRequestConfig} from 'axios';
import {appEnvironment} from '../config/environment';
import {clearSecureSession, readSecureSession} from '../services/auth/secure-session';
import {normalizeApiError} from './api-error';

type RefreshHandler = () => Promise<string>;
let refreshHandler: RefreshHandler | null = null;
let refreshPromise: Promise<string> | null = null;
export function registerTokenRefresh(handler: RefreshHandler | null) { refreshHandler = handler; }

export const apiClient = axios.create({baseURL: appEnvironment.apiBaseUrl, timeout: 30_000, headers: {Accept: 'application/json', 'Content-Type': 'application/json'}});
apiClient.interceptors.request.use(async config => {
  const session = await readSecureSession();
  if (session?.accessToken) config.headers.Authorization = `Bearer ${session.accessToken}`;
  return config;
});
apiClient.interceptors.response.use(response => response, async error => {
  const request = error.config as (InternalAxiosRequestConfig & {_retry?: boolean}) | undefined;
  if (error.response?.status === 401 && request && !request._retry && refreshHandler) {
    request._retry = true;
    refreshPromise ??= refreshHandler().finally(() => { refreshPromise = null; });
    try { const token = await refreshPromise; request.headers.Authorization = `Bearer ${token}`; return apiClient(request); }
    catch { await clearSecureSession(); }
  }
  return Promise.reject(normalizeApiError(error));
});

export async function apiRequest<T>(path: string, init: RequestInit = {}): Promise<T> {
  const config: AxiosRequestConfig = {url: path, method: init.method ?? 'GET', headers: init.headers as AxiosRequestConfig['headers'], signal: init.signal ?? undefined};
  if (init.body != null) config.data = typeof init.body === 'string' ? JSON.parse(init.body) : init.body;
  try { const response = await apiClient.request<T>(config); return response.data; }
  catch (error) { throw normalizeApiError(error); }
}
