import {useSessionStore} from '../store/session.store';

/** Settings: who is signed in, and sign out. */
export function useAccount() {
  const account = useSessionStore(state => state.account);
  const signOut = useSessionStore(state => state.signOut);
  return {account, signOut};
}
