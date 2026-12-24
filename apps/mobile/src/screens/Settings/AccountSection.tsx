import {Alert, Pressable, Text, View} from 'react-native';
import {useTranslation} from 'react-i18next';

import {useAccount} from '../../hooks/useAccount';
import {styles} from './styles';

/** Settings card: the signed-in gym owner, and sign out. */
export function AccountSection() {
  const {t} = useTranslation();
  const {account, signOut} = useAccount();
  if (!account) return null;

  const confirmSignOut = () =>
    Alert.alert(t('auth.signOutTitle'), t('auth.signOutMessage'), [
      {text: t('actions.cancel'), style: 'cancel'},
      {text: t('auth.signOut'), style: 'destructive', onPress: () => void signOut()},
    ]);

  return (
    <View style={styles.card}>
      <Text style={styles.cardTitle} accessibilityRole="header">
        {t('auth.accountTitle')}
      </Text>
      <Text style={styles.help}>{t('auth.signedInAs', {gym: account.gymName, owner: account.ownerName, username: account.username})}</Text>
      <Text style={styles.help}>{t('auth.online')}</Text>
      <View style={styles.actions}>
        <Pressable style={styles.secondary} onPress={confirmSignOut} accessibilityRole="button">
          <Text style={styles.secondaryLabel}>{t('auth.signOut')}</Text>
        </Pressable>
      </View>
    </View>
  );
}
