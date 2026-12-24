import {Pressable, Text, View} from 'react-native';
import {useTranslation} from 'react-i18next';

import {BottomSheet} from '../../components/BottomSheet';
import {TextField} from '../../components/TextField';
import {usePinForm, type PinMode} from '../../hooks/usePinForm';
import {styles} from './styles';

type Props = {mode: PinMode; onClose: () => void; onDone: () => void};

export function PinSheet({mode, onClose, onDone}: Props) {
  const {t} = useTranslation();
  const form = usePinForm(mode, onDone);
  const fields = [
    {key: 'current', show: mode !== 'set', value: form.current, onChange: form.setCurrent},
    {key: 'next', show: mode !== 'remove', value: form.next, onChange: form.setNext},
    {key: 'repeat', show: mode !== 'remove', value: form.repeat, onChange: form.setRepeat},
  ].filter(field => field.show);

  return (
    <BottomSheet visible onClose={onClose} closeLabel={t('lock.close')}>
      <Text style={styles.sheetTitle} accessibilityRole="header">
        {t(`lock.titles.${mode}`)}
      </Text>
      {fields.map(field => (
        <TextField
          key={field.key}
          label={t(`lock.fields.${field.key}`)}
          value={field.value}
          onChangeText={field.onChange}
          keyboardType="number-pad"
          secureTextEntry
          maxLength={4}
        />
      ))}
      {mode === 'set' ? <Text style={styles.help}>{t('lock.forgotWarning')}</Text> : null}
      {form.error ? (
        <Text style={styles.error} accessibilityRole="alert">
          {t(form.error)}
        </Text>
      ) : null}
      <View style={styles.actions}>
        <Pressable style={styles.secondary} onPress={onClose} accessibilityRole="button">
          <Text style={styles.secondaryLabel}>{t('actions.cancel')}</Text>
        </Pressable>
        <Pressable
          style={[styles.primary, form.busy && styles.disabled]}
          onPress={() => void form.submit()}
          disabled={form.busy}
          accessibilityRole="button">
          <Text style={styles.primaryLabel}>{t(mode === 'remove' ? 'lock.turnOff' : 'lock.save')}</Text>
        </Pressable>
      </View>
    </BottomSheet>
  );
}
