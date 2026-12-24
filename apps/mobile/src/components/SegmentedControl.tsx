import {Pressable, StyleSheet, Text, View} from 'react-native';

import {fonts, MIN_TOUCH, palette} from '../design-system/theme/tokens';

type Option<T extends string> = {value: T; label: string};

type Props<T extends string> = {
  options: readonly Option<T>[];
  value: T;
  onChange: (value: T) => void;
  accessibilityLabel: string;
};

/** Male/Female style toggle from the mockups: grey track, white raised selection. */
export function SegmentedControl<T extends string>({options, value, onChange, accessibilityLabel}: Props<T>) {
  return (
    <View style={styles.track} accessibilityRole="tablist" accessibilityLabel={accessibilityLabel}>
      {options.map(option => {
        const selected = option.value === value;
        return (
          <Pressable
            key={option.value}
            accessibilityRole="tab"
            accessibilityState={{selected}}
            onPress={() => onChange(option.value)}
            style={[styles.segment, selected && styles.selected]}>
            <Text style={[styles.label, selected && styles.labelSelected]}>{option.label}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  track: {flexDirection: 'row', gap: 8, backgroundColor: palette.segmentTrack, padding: 4, borderRadius: 14},
  segment: {flex: 1, minHeight: MIN_TOUCH, borderRadius: 10, alignItems: 'center', justifyContent: 'center'},
  selected: {
    backgroundColor: palette.card,
    shadowColor: '#000000',
    shadowOpacity: 0.12,
    shadowRadius: 3,
    shadowOffset: {width: 0, height: 1},
    elevation: 2,
  },
  label: {fontFamily: fonts.bodySemi, fontSize: 15, color: palette.segmentInactive},
  labelSelected: {color: palette.ink},
});
