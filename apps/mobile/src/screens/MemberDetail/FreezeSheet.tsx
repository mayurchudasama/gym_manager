import {Controller} from 'react-hook-form';
import {Pressable, Text, View} from 'react-native';
import {useTranslation} from 'react-i18next';

import {BottomSheet} from '../../components/BottomSheet';
import {TextField} from '../../components/TextField';
import {formatDisplayDate, type ISODate} from '@gym/domain/dates';
import {MAX_FREEZE_DAYS} from '@gym/domain/freeze';
import {useFreezeForm} from '../../hooks/useFreezeForm';
import {styles} from './sheet.styles';

type Props = {memberId: number; endDate: ISODate; onClose: () => void; onSaved: () => void};

export function FreezeSheet({memberId, endDate, onClose, onSaved}: Props) {
  const {t} = useTranslation();
  const form = useFreezeForm({memberId, endDate, onSaved});

  return (
    <BottomSheet visible onClose={onClose} closeLabel={t('freeze.close')}>
      <Text style={styles.title} accessibilityRole="header">
        {t('freeze.title')}
      </Text>
      <Text style={styles.lead}>{t('freeze.lead')}</Text>

      <View style={styles.group}>
        <Text style={styles.groupLabel}>{t('freeze.quick')}</Text>
        <View style={styles.presets} accessibilityRole="radiogroup">
          {form.presets.map(preset => {
            const selected = form.days === preset;
            return (
              <Pressable
                key={preset}
                onPress={() => form.setDays(preset)}
                accessibilityRole="radio"
                accessibilityState={{selected}}
                style={[styles.preset, selected && styles.presetSelected]}>
                <Text style={[styles.presetLabel, selected && styles.presetLabelSelected]}>
                  {t('freeze.days', {count: preset})}
                </Text>
              </Pressable>
            );
          })}
        </View>
      </View>

      <Controller
        control={form.control}
        name="days"
        render={({field}) => (
          <TextField
            label={t('freeze.daysLabel', {max: MAX_FREEZE_DAYS})}
            keyboardType="number-pad"
            maxLength={2}
            value={field.value}
            onChangeText={field.onChange}
            onBlur={field.onBlur}
            errorKey={form.errors.days?.message}
          />
        )}
      />

      {form.frozenUntil && form.newEndDate ? (
        <View style={styles.preview}>
          <View style={styles.previewRow}>
            <Text style={styles.previewLabel}>{t('freeze.pausedTill')}</Text>
            <Text style={styles.previewValue}>{formatDisplayDate(form.frozenUntil)}</Text>
          </View>
          <View style={styles.previewRow}>
            <Text style={styles.previewLabel}>{t('freeze.newEnd')}</Text>
            <Text style={styles.previewValue}>{formatDisplayDate(form.newEndDate)}</Text>
          </View>
        </View>
      ) : null}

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
          <Text style={styles.saveLabel}>{form.isSubmitting
              ? t('freeze.saving')
              : form.days
                ? t('freeze.saveDays', {count: form.days})
                : t('freeze.save')}</Text>
        </Pressable>
      </View>
    </BottomSheet>
  );
}
