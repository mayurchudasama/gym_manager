import {KeyboardAvoidingView, Platform, Text, View} from 'react-native';
import {SafeAreaView} from 'react-native-safe-area-context';
import {useTranslation} from 'react-i18next';

import {Icon} from '../../components/Icon';
import {TextField} from '../../components/TextField';
import {palette} from '../../design-system/theme/tokens';
import {usePinEntry} from '../../hooks/useAppLock';
import {styles} from './styles';

export function LockScreen({onUnlock}: {onUnlock: () => void}) {
  const {t} = useTranslation();
  const entry = usePinEntry(onUnlock);
  return (
    <SafeAreaView style={styles.safe}>
      <KeyboardAvoidingView style={styles.center} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <View style={styles.badge}>
          <Icon name="lock" size={26} color={palette.lime} />
        </View>
        <Text style={styles.title} accessibilityRole="header">
          {t('app.name')}
        </Text>
        <View style={styles.field}>
          <TextField
            label={t('lock.enter')}
            value={entry.pin}
            onChangeText={value => void entry.change(value)}
            keyboardType="number-pad"
            secureTextEntry
            autoFocus
            maxLength={4}
            editable={!entry.waiting}
            style={styles.input}
            errorKey={entry.error ?? undefined}
          />
        </View>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}
