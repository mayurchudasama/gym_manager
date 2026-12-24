import {StyleSheet, Text, View} from 'react-native';

import {fonts, palette} from '../design-system/theme/tokens';

export type Bar = {key: string; label: string; valueLabel: string; value: number; a11yLabel: string};

type Props = {bars: readonly Bar[]; height?: number};

/**
 * Simple column chart from the dashboard mockup: dark bars, the last (current) one lime,
 * value above and month below. Bars are drawn with Views, no chart library.
 */
export function BarChart({bars, height = 84}: Props) {
  const max = Math.max(1, ...bars.map(bar => bar.value));
  return (
    <View style={styles.row}>
      {bars.map((bar, index) => {
        const current = index === bars.length - 1;
        const barHeight = bar.value > 0 ? Math.max(4, Math.round((bar.value / max) * height)) : 2;
        return (
          <View key={bar.key} style={styles.column} accessible accessibilityLabel={bar.a11yLabel}>
            <View style={[styles.plot, {height: height + 22}]}>
              <Text style={styles.value}>{bar.valueLabel}</Text>
              <View style={[styles.bar, {height: barHeight}, current ? styles.barCurrent : null]} />
            </View>
            <Text style={styles.label}>{bar.label}</Text>
          </View>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  row: {flexDirection: 'row', gap: 10},
  column: {flex: 1, alignItems: 'center', gap: 8},
  plot: {width: '100%', justifyContent: 'flex-end', alignItems: 'center', gap: 6},
  value: {fontFamily: fonts.body, fontSize: 11, color: palette.muted},
  bar: {width: '100%', backgroundColor: palette.ink, borderTopLeftRadius: 8, borderTopRightRadius: 8, borderBottomLeftRadius: 4, borderBottomRightRadius: 4},
  barCurrent: {backgroundColor: palette.lime},
  label: {fontFamily: fonts.body, fontSize: 12, color: palette.muted},
});
