import {Pressable, StyleSheet, Text, View} from 'react-native';
import {useTranslation} from 'react-i18next';

import {fieldStyles} from './TextField';
import {fonts, palette} from '../design-system/theme/tokens';
import type {ExpenseMode} from '@gym/domain/accounts';
import type {PaymentMode} from '@gym/domain/members';

type Props<T extends ExpenseMode> = {value: T; onChange: (mode: T) => void; modes: readonly T[]};

/** Member payments are cash or UPI; expenses can also be paid by bank transfer. */
export const PAYMENT_MODES: readonly PaymentMode[] = ['cash', 'upi'];

const LABEL_KEYS: Record<ExpenseMode, string> = {
  cash: 'members.add.cash',
  upi: 'members.add.upi',
  bank: 'accounts.expense.bank',
};

/** "Mode" label with Cash / UPI (/ Bank) buttons, the selected one filled dark. */
export function ModeToggle<T extends ExpenseMode>({value, onChange, modes}: Props<T>) {
  const {t} = useTranslation();
  return (
    <View style={styles.group}>
      <Text style={fieldStyles.label}>{t('members.add.mode')}</Text>
      <View style={styles.row} accessibilityRole="radiogroup" accessibilityLabel={t('members.add.mode')}>
        {modes.map(mode => {
          const selected = value === mode;
          return (
            <Pressable
              key={mode}
              onPress={() => onChange(mode)}
              accessibilityRole="radio"
              accessibilityState={{selected}}
              style={[styles.mode, selected && styles.modeSelected]}>
              <Text style={[styles.label, selected && styles.labelSelected]}>{t(LABEL_KEYS[mode])}</Text>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  group: {gap: 6},
  row: {flexDirection: 'row', gap: 6},
  mode: {
    flex: 1,
    height: 48,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: palette.border,
    backgroundColor: palette.card,
    alignItems: 'center',
    justifyContent: 'center',
  },
  modeSelected: {backgroundColor: palette.ink, borderColor: palette.ink},
  label: {fontFamily: fonts.bodySemi, fontSize: 14, color: palette.ink},
  labelSelected: {color: palette.white},
});
