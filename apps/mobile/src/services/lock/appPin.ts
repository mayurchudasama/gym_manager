import * as Keychain from 'react-native-keychain';

import {getDeviceSetting, setDeviceSetting} from '../storage/deviceSettings';

export const PIN_LENGTH = 4;
const SERVICE = 'app.pin';

export const isPin = (value: string) => /^\d{4}$/.test(value);

/**
 * The PIN is kept in the phone's keychain, so it is never in a backup. The `pin_enabled`
 * flag is in AsyncStorage because iOS keeps keychain items after an app is deleted:
 * reinstalling must not bring back a forgotten PIN.
 */
export async function pinEnabled(): Promise<boolean> {
  if ((await getDeviceSetting('pin_enabled')) === null) return false;
  return Boolean(await Keychain.getGenericPassword({service: SERVICE}));
}

export async function checkPin(pin: string): Promise<boolean> {
  const saved = await Keychain.getGenericPassword({service: SERVICE});
  return Boolean(saved) && saved !== false && saved.password === pin;
}

export async function savePin(pin: string): Promise<void> {
  if (!isPin(pin)) throw new RangeError('PIN must be 4 digits');
  const saved = await Keychain.setGenericPassword('pin', pin, {
    service: SERVICE,
    accessible: Keychain.ACCESSIBLE.WHEN_UNLOCKED_THIS_DEVICE_ONLY,
  });
  if (!saved) throw new Error('PIN was not saved');
  await setDeviceSetting('pin_enabled', '1');
}

export async function removePin(): Promise<void> {
  await setDeviceSetting('pin_enabled', '');
  await Keychain.resetGenericPassword({service: SERVICE});
}
