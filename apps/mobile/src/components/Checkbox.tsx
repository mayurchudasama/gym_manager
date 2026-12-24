import {Pressable, StyleSheet, Text, View} from 'react-native';

import {fonts, MIN_TOUCH, palette} from '../design-system/theme/tokens';
import {Icon} from './Icon';

type Props = {label: string; checked: boolean; onChange: (checked: boolean) => void};

/** Square checkbox with a label, e.g. "Send receipt on WhatsApp" on Renew. */
export function Checkbox({label, checked, onChange}: Props) {
  return (
    <Pressable
      style={styles.row}
      onPress={() => onChange(!checked)}
      accessibilityRole="checkbox"
      accessibilityState={{checked}}
      accessibilityLabel={label}>
      <View style={[styles.box, checked && styles.boxChecked]}>
        {checked ? <Icon name="check" size={16} color={palette.white} /> : null}
      </View>
      <Text style={styles.label}>{label}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  row: {minHeight: MIN_TOUCH, flexDirection: 'row', alignItems: 'center', gap: 12},
  box: {
    width: 22,
    height: 22,
    borderRadius: 4,
    borderWidth: 2,
    borderColor: palette.ink,
    alignItems: 'center',
    justifyContent: 'center',
  },
  boxChecked: {backgroundColor: palette.ink},
  label: {flex: 1, fontFamily: fonts.body, fontSize: 15, color: palette.ink},
});
