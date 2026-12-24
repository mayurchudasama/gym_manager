import AsyncStorage from '@react-native-async-storage/async-storage';

/**
 * Settings about this phone, not the gym (the gym's data is on the server). Kept in AsyncStorage,
 * which is removed with the app, so a reinstall starts clean.
 */
export type DeviceSetting =
  | 'pin_enabled'
  | 'notifications_asked'
  | 'last_backup'
  | 'notification_time';

const storageKey = (name: DeviceSetting) => `device.${name}`;

export async function getDeviceSetting(
  name: DeviceSetting,
): Promise<string | null> {
  return AsyncStorage.getItem(storageKey(name));
}

/** Saves a setting; an empty value removes it. */
export async function setDeviceSetting(
  name: DeviceSetting,
  value: string,
): Promise<void> {
  const trimmed = value.trim();
  if (trimmed) await AsyncStorage.setItem(storageKey(name), trimmed);
  else await AsyncStorage.removeItem(storageKey(name));
}
