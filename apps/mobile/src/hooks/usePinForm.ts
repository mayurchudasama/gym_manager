import {useState} from 'react';

import {checkPin, isPin, removePin, savePin} from '../services/lock/appPin';

export type PinMode = 'set' | 'change' | 'remove';

/** Set, change or turn off the app PIN. Changing or removing needs the current one. */
export function usePinForm(mode: PinMode, onDone: () => void) {
  const [current, setCurrent] = useState('');
  const [next, setNext] = useState('');
  const [repeat, setRepeat] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const submit = async () => {
    setError(null);
    if (mode !== 'remove') {
      if (!isPin(next)) return setError('lock.fourDigits');
      if (next !== repeat) return setError('lock.mismatch');
    }
    setBusy(true);
    try {
      if (mode !== 'set' && !(await checkPin(current))) return setError('lock.wrong');
      if (mode === 'remove') await removePin();
      else await savePin(next);
      onDone();
    } catch {
      setError('lock.saveFailed');
    } finally {
      setBusy(false);
    }
  };

  return {current, setCurrent, next, setNext, repeat, setRepeat, error, busy, submit};
}
