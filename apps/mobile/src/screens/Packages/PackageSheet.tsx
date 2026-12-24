import {Controller} from 'react-hook-form';
import {Alert, Pressable, Text, View} from 'react-native';
import {useTranslation} from 'react-i18next';

import {BottomSheet} from '../../components/BottomSheet';
import {TextField} from '../../components/TextField';
import {MAX_PACKAGE_NAME, packageLabel} from '@gym/domain/packages';
import {usePackageForm} from '../../hooks/usePackageForm';
import type {PackageRow} from '../../hooks/usePackages';
import {styles} from './PackageSheet.styles';

type Props = {
  /** Null adds a new package. */
  row: PackageRow | null;
  onClose: () => void;
};

export function PackageSheet({row, onClose}: Props) {
  const {t} = useTranslation();
  const form = usePackageForm(row, onClose);

  const confirmDelete = (target: PackageRow) =>
    Alert.alert(t('packages.deleteTitle', {package: packageLabel(t, target)}), t('packages.deleteMessage'), [
      {text: t('actions.cancel'), style: 'cancel'},
      {text: t('packages.delete'), style: 'destructive', onPress: () => void form.remove()},
    ]);

  return (
    <BottomSheet visible onClose={onClose} closeLabel={t('packages.close')}>
      <Text style={styles.title} accessibilityRole="header">
        {t(row ? 'packages.editTitle' : 'packages.addTitle')}
      </Text>

      <Controller
        control={form.control}
        name="months"
        render={({field}) => (
          <TextField
            label={t('packages.months')}
            placeholder={t('packages.monthsPlaceholder')}
            keyboardType="number-pad"
            maxLength={2}
            autoFocus={!row}
            value={field.value}
            onChangeText={field.onChange}
            onBlur={field.onBlur}
            errorKey={form.errors.months?.message}
          />
        )}
      />
      <Controller
        control={form.control}
        name="name"
        render={({field}) => (
          <TextField
            label={t('packages.name')}
            placeholder={t('packages.namePlaceholder')}
            maxLength={MAX_PACKAGE_NAME}
            value={field.value}
            onChangeText={field.onChange}
            onBlur={field.onBlur}
            errorKey={form.errors.name?.message}
          />
        )}
      />

      {row ? (
        <Text style={styles.help}>{t('packages.editHelp')}</Text>
      ) : (
        <View style={styles.row}>
          <View style={styles.half}>
            <Controller
              control={form.control}
              name="maleFee"
              render={({field}) => (
                <TextField
                  label={t('packages.maleFee')}
                  keyboardType="number-pad"
                  maxLength={9}
                  value={field.value}
                  onChangeText={field.onChange}
                  onBlur={field.onBlur}
                  errorKey={form.errors.maleFee?.message}
                />
              )}
            />
          </View>
          <View style={styles.half}>
            <Controller
              control={form.control}
              name="femaleFee"
              render={({field}) => (
                <TextField
                  label={t('packages.femaleFee')}
                  keyboardType="number-pad"
                  maxLength={9}
                  value={field.value}
                  onChangeText={field.onChange}
                  onBlur={field.onBlur}
                  errorKey={form.errors.femaleFee?.message}
                />
              )}
            />
          </View>
        </View>
      )}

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
          style={[styles.save, form.busy && styles.saveDisabled]}
          onPress={form.submit}
          disabled={form.busy}
          accessibilityRole="button"
          accessibilityState={{busy: form.busy, disabled: form.busy}}>
          <Text style={styles.saveLabel}>{t('packages.save')}</Text>
        </Pressable>
      </View>

      {row ? (
        <Pressable style={styles.delete} onPress={() => confirmDelete(row)} disabled={form.busy} accessibilityRole="button">
          <Text style={styles.deleteLabel}>{t('packages.delete')}</Text>
        </Pressable>
      ) : null}
    </BottomSheet>
  );
}
