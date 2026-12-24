import * as Keychain from 'react-native-keychain';

const SESSION_SERVICE = 'app.secure-session';

export type SecureSession = {
  accessToken: string;
  refreshToken?: string;
  /** The signed-in gym owner, kept so the app opens offline. */
  account?: {ownerName: string; username: string; gymId: number; gymName: string};
};

export async function saveSecureSession(session: SecureSession): Promise<void> {
  await Keychain.setGenericPassword('session', JSON.stringify(session), {
    service: SESSION_SERVICE,
  });
}

export async function readSecureSession(): Promise<SecureSession | null> {
  const credentials = await Keychain.getGenericPassword({service: SESSION_SERVICE});
  if (!credentials) return null;
  return JSON.parse(credentials.password) as SecureSession;
}

export async function clearSecureSession(): Promise<void> {
  await Keychain.resetGenericPassword({service: SESSION_SERVICE});
}
