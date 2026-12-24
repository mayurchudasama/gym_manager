import {create} from 'zustand';

import {ApiError} from '../api/api-error';
import {onUnauthorized} from '../api/gymApi';
import {authApi} from '../services/auth/authApi';
import {clearSecureSession, readSecureSession, saveSecureSession, type SecureSession} from '../services/auth/secure-session';
import {useFeesStore} from './fees.store';
import {useMembersStore} from './members.store';

export type Account = NonNullable<SecureSession['account']>;

type SessionState = {
  status: 'checking' | 'signedOut' | 'signedIn';
  account: Account | null;
  /** Translation key shown on the sign-in screen (e.g. signed out by the administrator). */
  notice: string | null;
  restore: () => Promise<void>;
  /** Throws ApiError (wrong password, offline…). */
  signIn: (username: string, password: string) => Promise<void>;
  signOut: () => Promise<void>;
  /** Reloads members, packages, fees and the gym name (set by the admin in the CMS) from the server. */
  refresh: () => Promise<void>;
  /** The owner and gym names from the server (the gym name is set only in the CMS). */
  refreshAccount: () => Promise<void>;
};

const toAccount = (result: {owner: {name: string; username: string}; gym: {id: number; name: string}}): Account => ({
  ownerName: result.owner.name, username: result.owner.username, gymId: result.gym.id, gymName: result.gym.name,
});

/** Screens show nothing of the previous gym after signing out or in. */
const forgetData = () => {
  useMembersStore.setState({status: 'idle', items: []});
  useFeesStore.setState({status: 'idle', rates: [], packages: []});
};

/**
 * The gym owner's sign-in. All gym data lives on the Gym server; the app reads and writes it
 * through the API (src/api/gymApi.ts), so it needs a connection.
 */
export const useSessionStore = create<SessionState>((set, get) => {
  /** The server no longer accepts the token (password reset, account disabled or gym disabled). */
  const sessionEnded = () => {
    if (get().status !== 'signedIn') return;
    void clearSecureSession();
    forgetData();
    set({status: 'signedOut', account: null, notice: 'auth.sessionEnded'});
  };
  onUnauthorized(sessionEnded);

  return {
    status: 'checking',
    account: null,
    notice: null,

    refreshAccount: async () => {
      try {
        const account = toAccount(await authApi.me());
        const session = await readSecureSession().catch(() => null);
        if (get().status !== 'signedIn') return;
        if (session?.accessToken) await saveSecureSession({...session, account});
        set({account});
      } catch (error) {
        // Offline: keep what we have. A refused token signs out.
        if (error instanceof ApiError && error.statusCode === 401) sessionEnded();
      }
    },

    restore: async () => {
      const session = await readSecureSession().catch(() => null);
      if (!session?.accessToken || !session.account) {
        set({status: 'signedOut', account: null});
        return;
      }
      set({status: 'signedIn', account: session.account});
      // Picks up a gym renamed in the CMS; a refused token signs out. Offline: stay signed in, screens show the error.
      await get().refreshAccount();
    },

    signIn: async (username, password) => {
      const result = await authApi.login(username.trim(), password);
      const account = toAccount(result);
      await saveSecureSession({accessToken: result.token, account});
      forgetData();
      set({status: 'signedIn', account, notice: null});
    },

    signOut: async () => {
      await authApi.logout().catch(() => undefined);
      await clearSecureSession();
      forgetData();
      set({status: 'signedOut', account: null, notice: null});
    },

    refresh: async () => {
      if (get().status !== 'signedIn') return;
      await Promise.all([useMembersStore.getState().load(), useFeesStore.getState().load(), get().refreshAccount()]);
    },
  };
});
