declare module 'react-native-config' {
  export interface NativeConfig {
    ENVIRONMENT: 'development' | 'staging' | 'production';
    API_BASE_URL: string;
    WEB_SOCKET_URL?: string;
    APP_DISPLAY_NAME: string;
    ANDROID_APPLICATION_ID: string;
    IOS_BUNDLE_IDENTIFIER: string;
    LOGGING_ENABLED: 'true' | 'false';
    SUPABASE_URL: string;
    SUPABASE_ANON_KEY: string;
    AUTH0_DOMAIN: string;
    AUTH0_CLIENT_ID: string;
    GOOGLE_WEB_CLIENT_ID: string;
    ONESIGNAL_APP_ID: string;
    POSTHOG_API_KEY: string;
    POSTHOG_HOST: string;
    MIXPANEL_TOKEN: string;
    AMPLITUDE_API_KEY: string;
    SEGMENT_WRITE_KEY: string;
    SENTRY_DSN: string;
    PAYMENT_PUBLIC_KEY: string;
  }

  const Config: NativeConfig;
  export default Config;
}
