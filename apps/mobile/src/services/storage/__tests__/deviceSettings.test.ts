import { getDeviceSetting, setDeviceSetting } from '../deviceSettings';

describe('device settings', () => {
  it('saves, replaces and clears a setting', async () => {
    expect(await getDeviceSetting('notification_time')).toBeNull();
    await setDeviceSetting('notification_time', '  07:30 ');
    expect(await getDeviceSetting('notification_time')).toBe('07:30');
    await setDeviceSetting('notification_time', '06:15');
    expect(await getDeviceSetting('notification_time')).toBe('06:15');
    await setDeviceSetting('notification_time', '   ');
    expect(await getDeviceSetting('notification_time')).toBeNull();
  });
});
