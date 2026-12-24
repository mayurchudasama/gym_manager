import {Pressable, StyleSheet, Text} from 'react-native';

import {fonts, palette} from '../design-system/theme/tokens';

type Props = {label: string; selected: boolean; onPress: () => void};

/** Filter chip: dark when selected, outlined otherwise. */
export function Chip({label, selected, onPress}: Props) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{selected}}
      onPress={onPress}
      hitSlop={4}
      style={[styles.chip, selected && styles.selected]}>
      <Text style={[styles.label, selected && styles.labelSelected]}>{label}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  chip: {
    height: 36,
    paddingHorizontal: 16,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: palette.border,
    backgroundColor: palette.card,
    alignItems: 'center',
    justifyContent: 'center',
  },
  selected: {backgroundColor: palette.ink, borderColor: palette.ink},
  label: {fontFamily: fonts.bodySemi, fontSize: 13, color: palette.ink},
  labelSelected: {color: palette.white},
});
