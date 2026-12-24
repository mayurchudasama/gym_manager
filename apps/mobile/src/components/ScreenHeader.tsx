import type {ReactNode} from 'react';
import {Pressable, StyleSheet, Text, View} from 'react-native';
import {useTranslation} from 'react-i18next';

import {fonts, MIN_TOUCH, palette} from '../design-system/theme/tokens';
import {Icon} from './Icon';

type Props = {title: string; subtitle?: string; onBack: () => void; centered?: boolean; right?: ReactNode};

/** Back-arrow header used by stack screens (e.g. Fee change history). */
export function ScreenHeader({title, subtitle, onBack, centered = false, right}: Props) {
  const {t} = useTranslation();
  return (
    <View style={styles.header}>
      <Pressable onPress={onBack} style={styles.back} accessibilityRole="button" accessibilityLabel={t('common.back')}>
        <Icon name="chevronLeft" />
      </Pressable>
      <View style={styles.titles}>
        <Text style={[styles.title, centered && styles.titleCentered]} accessibilityRole="header" numberOfLines={1}>
          {title}
        </Text>
        {subtitle ? (
          <Text style={[styles.subtitle, centered && styles.titleCentered]} numberOfLines={1}>
            {subtitle}
          </Text>
        ) : null}
      </View>
      {right ?? (centered ? <View style={styles.back} /> : null)}
    </View>
  );
}

const styles = StyleSheet.create({
  header: {flexDirection: 'row', alignItems: 'center', gap: 8, paddingTop: 12, paddingHorizontal: 12, paddingBottom: 8},
  back: {width: MIN_TOUCH, height: MIN_TOUCH, alignItems: 'center', justifyContent: 'center'},
  titles: {flex: 1},
  title: {fontFamily: fonts.heading, fontSize: 22, color: palette.ink},
  subtitle: {marginTop: 2, fontFamily: fonts.body, fontSize: 14, color: palette.muted},
  titleCentered: {textAlign: 'center', fontSize: 20},
});
