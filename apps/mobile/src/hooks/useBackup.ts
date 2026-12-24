import { useEffect, useState } from 'react';

import { callGym } from '../api/gymApi';
import { InvalidBackupError, parseBackup, type Backup } from '@gym/domain/backup';
import { today, type ISODate } from '@gym/domain/dates';
import { pickTextFile, shareText } from '../services/files/shareFile';
import { useFeesStore } from '../store/fees.store';
import { useMembersStore } from '../store/members.store';
import {
  getDeviceSetting,
  setDeviceSetting,
} from '../services/storage/deviceSettings';

/** Backup to a file the owner keeps elsewhere (Drive, WhatsApp, …), and restore from one. */
export function useBackup() {
  const [lastBackup, setLastBackup] = useState<ISODate | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    getDeviceSetting('last_backup').then(
      value => setLastBackup(value as ISODate | null),
      () => setLastBackup(null),
    );
  }, []);

  const run = async <T>(
    work: () => Promise<T>,
    failure: string,
  ): Promise<T | null> => {
    setBusy(true);
    setError(null);
    try {
      return await work();
    } catch (e) {
      setError(
        e instanceof InvalidBackupError
          ? `backup.errors.${e.problem}`
          : failure,
      );
      return null;
    } finally {
      setBusy(false);
    }
  };

  const create = () =>
    run(async () => {
      const date = today();
      const backup = await callGym('exportBackup', date);
      // Only counts as a backup once it has been sent or saved somewhere.
      if (
        await shareText(
          `gym-backup-${date}.json`,
          JSON.stringify(backup),
          'application/json',
        )
      ) {
        await setDeviceSetting('last_backup', date);
        setLastBackup(date);
      }
    }, 'backup.errors.createFailed');

  /** Lets the owner choose a file and checks it; nothing is changed yet. */
  const choose = () =>
    run<Backup | null>(async () => {
      const text = await pickTextFile();
      return text === null
        ? null
        : parseBackup(text, await callGym('schemaVersion'));
    }, 'backup.errors.readFailed');

  const restore = async (backup: Backup): Promise<boolean> =>
    (await run(async () => {
      await callGym('importBackup', backup);
      await Promise.all([
        useMembersStore.getState().load(),
        useFeesStore.getState().load(),
      ]);
      return true;
    }, 'backup.errors.restoreFailed')) === true;

  return { lastBackup, busy, error, create, choose, restore };
}
