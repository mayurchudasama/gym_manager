import Config from 'react-native-config';

export type AppEnvironment = 'development' | 'staging' | 'production';

function required(name: string, value: string | undefined): string {
  if (!value) throw new Error(`Missing environment variable: ${name}`);
  return value;
}

export const appEnvironment = {
  name: required('ENVIRONMENT', Config.ENVIRONMENT) as AppEnvironment,
  apiBaseUrl: required('API_BASE_URL', Config.API_BASE_URL),
  webSocketUrl: Config.WEB_SOCKET_URL,
  loggingEnabled: Config.LOGGING_ENABLED === 'true',
} as const;
