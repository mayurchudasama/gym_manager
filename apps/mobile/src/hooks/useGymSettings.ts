import {useCallback, useEffect, useState} from 'react';
import {AppState, Linking} from 'react-native';

import {DEFAULT_REMINDER_TIME, type TimeOfDay} from '@gym/domain/reminders';
import {
  askPermission,
  getReminderTime,
  notificationsAllowed,
  permissionAsked,
  saveReminderTime,
  syncDailySummaries,
} from '../services/notifications/dailySummary';
import {pinEnabled} from '../services/lock/appPin';

/** Settings screen: the time of the morning summary and whether a PIN is set. The gym name is set in the CMS. */
export function useGymSettings(onSaved: () => void) {
  const [hasPin, setHasPin] = useState<boolean | null>(null);
  const [time, setTime] = useState<TimeOfDay>(DEFAULT_REMINDER_TIME);
  const [loaded, setLoaded] = useState(false);
  const [allowed, setAllowed] = useState<boolean | null>(null);
  const [saving, setSaving] = useState(false);
  const [failed, setFailed] = useState(false);

  const checkAllowed = useCallback(() => {
    notificationsAllowed().then(setAllowed, () => setAllowed(null));
  }, []);

  const refreshPin = useCallback(() => {
    pinEnabled().then(setHasPin, () => setHasPin(null));
  }, []);

  useEffect(() => {
    // Save stays disabled if loading fails, so a default cannot overwrite what is stored.
    getReminderTime().then(
      saved => {
        setTime(saved);
        setLoaded(true);
      },
      () => setFailed(true),
    );
    refreshPin();
    checkAllowed();
    // The owner may come back from the phone's settings.
    const subscription = AppState.addEventListener('change', state => {
      if (state === 'active') checkAllowed();
    });
    return () => subscription.remove();
  }, [checkAllowed, refreshPin]);

  /** First time: the system prompt. After that only the phone's settings can turn it on. */
  const allow = async () => {
    try {
      if (await permissionAsked()) {
        await Linking.openSettings();
        return;
      }
      setAllowed(await askPermission());
      await syncDailySummaries();
    } catch {
      setFailed(true);
    }
  };

  const save = async () => {
    setSaving(true);
    setFailed(false);
    try {
      await saveReminderTime(time);
      onSaved();
    } catch {
      setFailed(true);
    } finally {
      setSaving(false);
    }
  };

  return {time, setTime, busy: saving || !loaded, blocked: allowed === false, allow, failed, save, hasPin, refreshPin};
}
