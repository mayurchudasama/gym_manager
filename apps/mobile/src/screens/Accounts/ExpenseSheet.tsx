import {Controller} from 'react-hook-form';
import {Alert, Pressable, Text, View} from 'react-native';
import {useTranslation} from 'react-i18next';

import {BottomSheet} from '../../components/BottomSheet';
import {Chip} from '../../components/Chip';
import {DateField} from '../../components/DateField';
import {ModeToggle} from '../../components/ModeToggle';
import {TextField} from '../../components/TextField';
import {EXPENSE_CATEGORIES, EXPENSE_MODES, type Expense} from '@gym/domain/accounts';
import type {ISODate} from '@gym/domain/dates';
import {useExpenseForm} from '../../hooks/useExpenseForm';
import {styles} from './ExpenseSheet.styles';

type Props = {expense: Expense | null; onClose: () => void; onSaved: (date: ISODate) => void};

export function ExpenseSheet({expense, onClose, onSaved}: Props) {
  const {t} = useTranslation();
  const form = useExpenseForm(expense, onSaved);

  const confirmDelete = () =>
    Alert.alert(t('accounts.expense.deleteTitle'), t('accounts.expense.deleteMessage'), [
      {text: t('actions.cancel'), style: 'cancel'},
      {text: t('accounts.expense.delete'), style: 'destructive', onPress: () => void form.remove()},
    ]);

  return (
    <BottomSheet visible onClose={onClose} closeLabel={t('accounts.expense.close')}>
      <Text style={styles.title} accessibilityRole="header">
        {t(expense ? 'accounts.expense.editTitle' : 'accounts.expense.addTitle')}
      </Text>

      <View style={styles.group}>
        <Text style={styles.groupLabel}>{t('accounts.expense.category')}</Text>
        <View style={styles.chips}>
          {EXPENSE_CATEGORIES.map(category => (
            <Chip
              key={category}
              label={t(`accounts.categories.${category}`)}
              selected={form.category === category}
              onPress={() => form.setCategory(category)}
            />
          ))}
        </View>
      </View>

      <Controller
        control={form.control}
        name="amount"
        render={({field}) => (
          <TextField
            label={t('accounts.expense.amount')}
            placeholder={t('accounts.expense.amountPlaceholder')}
            keyboardType="number-pad"
            maxLength={9}
            value={field.value}
            onChangeText={field.onChange}
            onBlur={field.onBlur}
            errorKey={form.errors.amount?.message}
          />
        )}
      />
      <Controller
        control={form.control}
        name="title"
        render={({field}) => (
          <TextField
            label={t('accounts.expense.note')}
            placeholder={t('accounts.expense.notePlaceholder')}
            maxLength={60}
            returnKeyType="done"
            value={field.value}
            onChangeText={field.onChange}
            onBlur={field.onBlur}
            errorKey={form.errors.title?.message}
          />
        )}
      />
      <ModeToggle modes={EXPENSE_MODES} value={form.mode} onChange={form.setMode} />
      <DateField
        label={t('accounts.expense.date')}
        value={form.spentOn}
        onChange={form.setSpentOn}
        maximumDate={form.maxDate}
        errorKey={form.errors.spentOn?.message}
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
          style={[styles.save, form.busy && styles.saveDisabled]}
          onPress={form.submit}
          disabled={form.busy}
          accessibilityRole="button"
          accessibilityState={{busy: form.busy, disabled: form.busy}}>
          <Text style={styles.saveLabel}>{t('accounts.expense.save')}</Text>
        </Pressable>
      </View>
      {expense ? (
        <Pressable style={styles.delete} onPress={confirmDelete} disabled={form.busy} accessibilityRole="button">
          <Text style={styles.deleteLabel}>{t('accounts.expense.delete')}</Text>
        </Pressable>
      ) : null}
    </BottomSheet>
  );
}
