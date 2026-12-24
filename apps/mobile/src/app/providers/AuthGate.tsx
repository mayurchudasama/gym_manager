import {useEffect, type PropsWithChildren} from 'react';
import {AppState} from 'react-native';
import BootSplash from 'react-native-bootsplash';

import {LoginScreen} from '../../screens/Login/LoginScreen';
import {useSessionStore} from '../../store/session.store';

/** While the app is open, members, packages and fees are reloaded this often, so changes made elsewhere show up. */
const REFRESH_MS = 30_000;

/** Shows the sign-in screen until a gym owner is signed in. */
export function AuthGate({children}: PropsWithChildren) {
  const status = useSessionStore(state => state.status);

  useEffect(() => {
    void useSessionStore.getState().restore();
  }, []);

  useEffect(() => {
    if (status === 'signedOut') void BootSplash.hide({fade: true});
  }, [status]);

  if (status === 'checking') return null;
  if (status === 'signedOut') return <LoginScreen />;
  return (
    <>
      <LiveRefresh />
      {children}
    </>
  );
}

/** Reloads the shared lists when the app comes back to the front and every 30 seconds while it is open. */
function LiveRefresh() {
  useEffect(() => {
    const refresh = () => void useSessionStore.getState().refresh();
    const appState = AppState.addEventListener('change', state => {
      if (state === 'active') refresh();
    });
    const timer = setInterval(() => {
      if (AppState.currentState === 'active') refresh();
    }, REFRESH_MS);
    return () => {
      appState.remove();
      clearInterval(timer);
    };
  }, []);
  return null;
}
