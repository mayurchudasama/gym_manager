// Import in tests that render the whole app: starts every test signed in as the owner of gym 1,
// so the app opens on Home instead of the sign-in screen.
import * as Keychain from 'react-native-keychain';

export const TEST_ACCOUNT = {ownerName: 'Test Owner', username: 'test', gymId: 1, gymName: 'Test Gym'};

export async function signInForTest(): Promise<void> {
  await Keychain.setGenericPassword('session', JSON.stringify({accessToken: 'test-token', account: TEST_ACCOUNT}), {service: 'app.secure-session'});
}

beforeEach(signInForTest);
