import {useEffect, type PropsWithChildren} from 'react';
import BootSplash from 'react-native-bootsplash';
import {useTranslation} from 'react-i18next';

import {StateView} from '../../components/StateView';
import {useAppLock} from '../../hooks/useAppLock';
import {LockScreen} from '../../screens/Lock/LockScreen';

/** Shows the PIN screen instead of the app while locked, so nothing underneath can be seen or tapped. */
export function LockGate({children}: PropsWithChildren) {
  const {t} = useTranslation();
  const {status, retry, unlock} = useAppLock();

  useEffect(() => {
    if (status === 'locked' || status === 'error') void BootSplash.hide({fade: true});
  }, [status]);

  if (status === 'checking') return null;
  if (status === 'error') return <StateView kind="error" title={t('lock.failed')} onRetry={() => void retry()} />;
  if (status === 'locked') return <LockScreen onUnlock={unlock} />;
  return children;
}
