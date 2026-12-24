import {Pressable, StyleSheet, Text, View} from 'react-native';
import {useTranslation} from 'react-i18next';

import {fonts, palette} from '../design-system/theme/tokens';
import type {PackageOption} from '@gym/domain/members';
import {formatRupees} from '@gym/domain/money';
import {packageLabel} from '@gym/domain/packages';

type Props = {
  options: readonly PackageOption[];
  /** Package id; null before the fees are loaded. */
  selected: number | null;
  onSelect: (packageId: number) => void;
  /** Add member shows "₹500 / month" under each price; Renew does not. */
  showPerMonth?: boolean;
};

/** Two-column package cards from the Add member and Renew mockups; the chosen one is lime with a dark border. */
export function PackageGrid({options, selected, onSelect, showPerMonth = false}: Props) {
  const {t} = useTranslation();
  return (
    <View style={styles.grid} accessibilityRole="radiogroup">
      {options.map(option => {
        const isSelected = option.id === selected;
        const label = packageLabel(t, option);
        return (
          <Pressable
            key={option.id}
            onPress={() => onSelect(option.id)}
            accessibilityRole="radio"
            accessibilityState={{selected: isSelected}}
            accessibilityLabel={t('members.add.packageA11y', {package: label, amount: formatRupees(option.amount)})}
            style={[styles.card, isSelected && styles.cardSelected]}>
            <Text style={styles.label}>{label}</Text>
            <Text style={styles.price}>{formatRupees(option.amount)}</Text>
            {showPerMonth ? (
              <Text style={styles.perMonth}>{t('members.add.perMonth', {amount: formatRupees(option.perMonth)})}</Text>
            ) : null}
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  grid: {flexDirection: 'row', flexWrap: 'wrap', gap: 10},
  card: {
    width: '48%',
    flexGrow: 1,
    padding: 14,
    borderRadius: 14,
    borderWidth: 2,
    borderColor: palette.navBorder,
    backgroundColor: palette.card,
  },
  cardSelected: {backgroundColor: palette.lime, borderColor: palette.ink},
  label: {fontFamily: fonts.bodySemi, fontSize: 13, color: palette.ink},
  price: {marginTop: 4, fontFamily: fonts.heading, fontSize: 22, color: palette.ink},
  perMonth: {marginTop: 2, fontFamily: fonts.body, fontSize: 12, color: palette.ink, opacity: 0.8},
});
