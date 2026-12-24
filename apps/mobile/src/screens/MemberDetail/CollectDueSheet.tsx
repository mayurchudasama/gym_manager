import {Controller} from 'react-hook-form';
import {Pressable, Text, View} from 'react-native';
import {useTranslation} from 'react-i18next';

import {BottomSheet} from '../../components/BottomSheet';
import {Checkbox} from '../../components/Checkbox';
import {ModeToggle, PAYMENT_MODES} from '../../components/ModeToggle';
import {TextField} from '../../components/TextField';
import type {Member} from '@gym/domain/members';
import {formatRupees} from '@gym/domain/money';
import {useCollectDueForm} from '../../hooks/useCollectDueForm';
import {styles} from './sheet.styles';

type Props = {member: Pick<Member, 'id' | 'name' | 'mobile'>; totalDue: number; onClose: () => void; onSaved: () => void};

export function CollectDueSheet({member, totalDue, onClose, onSaved}: Props) {
  const {t} = useTranslation();
  const form = useCollectDueForm({member, totalDue, onSaved});

  return (
    <BottomSheet visible onClose={onClose} closeLabel={t('payments.close')}>
      <Text style={styles.title} accessibilityRole="header">
        {t('payments.title')}
      </Text>
      <Text style={styles.lead}>
        {t('payments.totalDue')} <Text style={styles.leadStrong}>{formatRupees(totalDue)}</Text>
      </Text>

      <View style={styles.row}>
        <View style={styles.half}>
          <Controller
            control={form.control}
            name="amount"
            render={({field}) => (
              <TextField
                label={t('payments.amount')}
                keyboardType="number-pad"
                maxLength={9}
                value={field.value}
                onChangeText={field.onChange}
                onBlur={field.onBlur}
                errorKey={form.errors.amount?.message}
              />
            )}
          />
        </View>
        <View style={styles.half}>
          <ModeToggle modes={PAYMENT_MODES} value={form.mode} onChange={form.setMode} />
        </View>
      </View>

      <Checkbox label={t('renew.sendReceipt')} checked={form.sendReceipt} onChange={form.setSendReceipt} />

      {form.saveError ? (
        <Text style={styles.saveError} accessibilityRole="alert">
          {t(form.saveError)}
        </Text>
      ) : null}

      <View style={styles.actions}>
        <Pressable style={styles.cancel} onPress={onClose} accessibilityRole="button">
          <Text style={styles.cancelLabel}>{t('actions.cancel')}</Text>
        </Pressable>
        <Pressable
          style={[styles.save, form.isSubmitting && styles.saveDisabled]}
          onPress={form.submit}
          disabled={form.isSubmitting}
          accessibilityRole="button"
          accessibilityState={{busy: form.isSubmitting, disabled: form.isSubmitting}}>
          <Text style={styles.saveLabel}>{t(form.isSubmitting ? 'payments.saving' : 'payments.save')}</Text>
        </Pressable>
      </View>
    </BottomSheet>
  );
}
