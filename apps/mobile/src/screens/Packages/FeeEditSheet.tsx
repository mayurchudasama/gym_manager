import {Controller} from 'react-hook-form';
import {Pressable, Text, View} from 'react-native';
import {useTranslation} from 'react-i18next';

import {BottomSheet} from '../../components/BottomSheet';
import {DateField} from '../../components/DateField';
import {TextField} from '../../components/TextField';
import type {Gender} from '@gym/domain/fees';
import {formatRupees} from '@gym/domain/money';
import {packageLabel} from '@gym/domain/packages';
import {useFeeEditForm} from '../../hooks/useFeeEditForm';
import type {PackageFee, PackageRow} from '../../hooks/usePackages';
import {styles} from './FeeEditSheet.styles';

type Props = {gender: Gender; row: PackageRow; fee: PackageFee; onClose: () => void};

export function FeeEditSheet({gender, row, fee, onClose}: Props) {
  const {t} = useTranslation();
  const form = useFeeEditForm({gender, packageId: row.id, onSaved: onClose});
  const label = t('fees.edit.label', {
    gender: t(gender === 'M' ? 'gender.male' : 'gender.female'),
    package: packageLabel(t, row),
  });

  return (
    <BottomSheet visible onClose={onClose} closeLabel={t('fees.edit.close')}>
      <Text style={styles.title} accessibilityRole="header">
        {t('fees.edit.title', {label})}
      </Text>
      <Text style={styles.current}>
        {t('fees.edit.currentFee')} <Text style={styles.currentValue}>{formatRupees(fee.amount)}</Text>
      </Text>

      <Controller
        control={form.control}
        name="amount"
        render={({field}) => (
          <TextField
            label={t('fees.edit.newFee')}
            placeholder={t('fees.edit.newFeePlaceholder')}
            keyboardType="number-pad"
            returnKeyType="next"
            autoFocus
            maxLength={9}
            value={field.value}
            onChangeText={field.onChange}
            onBlur={field.onBlur}
            errorKey={form.errors.amount?.message}
          />
        )}
      />

      <DateField
        label={t('fees.edit.effectiveFrom')}
        value={form.effectiveFrom}
        minimumDate={form.minDate}
        onChange={form.setEffectiveFrom}
        errorKey={form.errors.effectiveFrom?.message}
      />

      <Controller
        control={form.control}
        name="reason"
        render={({field}) => (
          <TextField
            label={t('fees.edit.reason')}
            placeholder={t('fees.edit.reasonPlaceholder')}
            maxLength={120}
            returnKeyType="done"
            value={field.value}
            onChangeText={field.onChange}
            onBlur={field.onBlur}
            errorKey={form.errors.reason?.message}
          />
        )}
      />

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
          <Text style={styles.saveLabel}>{t(form.isSubmitting ? 'fees.edit.saving' : 'fees.edit.save')}</Text>
        </Pressable>
      </View>
    </BottomSheet>
  );
}
