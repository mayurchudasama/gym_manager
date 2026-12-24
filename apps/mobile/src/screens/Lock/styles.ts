import {StyleSheet} from 'react-native';

import {fonts, palette} from '../../design-system/theme/tokens';

export const styles = StyleSheet.create({
  safe: {flex: 1, backgroundColor: palette.ground},
  center: {flex: 1, alignItems: 'center', justifyContent: 'center', padding: 24, gap: 16},
  badge: {width: 60, height: 60, borderRadius: 18, backgroundColor: palette.ink, alignItems: 'center', justifyContent: 'center'},
  title: {fontFamily: fonts.heading, fontSize: 24, color: palette.ink},
  field: {width: 220},
  input: {textAlign: 'center', fontSize: 22, letterSpacing: 8},
});
