import {useCallback, useEffect, useRef, useState} from 'react';
import {AppState} from 'react-native';

import {checkPin, PIN_LENGTH, pinEnabled} from '../services/lock/appPin';

/** Short trips to WhatsApp or the dialler do not ask for the PIN again. */
export const LOCK_AFTER_MS = 2 * 60 * 1000;
const MAX_TRIES = 5;
const WAIT_MS = 30 * 1000;

/** Locks on app start and after the app was in the background for a while, when a PIN is set. */
export function useAppLock() {
  const [status, setStatus] = useState<'checking' | 'error' | 'locked' | 'open'>('checking');
  const leftAt = useRef<number | null>(null);

  const lockIfPin = useCallback(async () => {
    try {
      setStatus((await pinEnabled()) ? 'locked' : 'open');
    } catch {
      // Could not tell: stay closed and offer a retry rather than show the accounts.
      setStatus('error');
    }
  }, []);

  useEffect(() => {
    void lockIfPin();
    const subscription = AppState.addEventListener('change', state => {
      if (state === 'background') leftAt.current = leftAt.current ?? Date.now();
      if (state === 'active') {
        const away = leftAt.current === null ? 0 : Date.now() - leftAt.current;
        leftAt.current = null;
        if (away >= LOCK_AFTER_MS) void lockIfPin();
      }
    });
    return () => subscription.remove();
  }, [lockIfPin]);

  return {status, retry: lockIfPin, unlock: () => setStatus('open')};
}

/** PIN entry: checks as soon as 4 digits are typed; 5 wrong tries mean a 30-second wait. */
export function usePinEntry(onUnlock: () => void) {
  const [pin, setPin] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [waiting, setWaiting] = useState(false);
  const tries = useRef(0);

  useEffect(() => {
    if (!waiting) return undefined;
    const timer = setTimeout(() => {
      setWaiting(false);
      setError(null);
    }, WAIT_MS);
    return () => clearTimeout(timer);
  }, [waiting]);

  const change = async (value: string) => {
    const digits = value.replace(/\D/g, '').slice(0, PIN_LENGTH);
    setPin(digits);
    if (digits.length < PIN_LENGTH) return;
    try {
      if (await checkPin(digits)) {
        onUnlock();
        return;
      }
      tries.current += 1;
      const wait = tries.current % MAX_TRIES === 0;
      setWaiting(wait);
      setError(wait ? 'lock.tooMany' : 'lock.wrong');
    } catch {
      setError('lock.failed');
    }
    setPin('');
  };

  return {pin, change, error, waiting};
}
