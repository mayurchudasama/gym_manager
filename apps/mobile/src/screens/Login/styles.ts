import {StyleSheet} from 'react-native';

import {fonts, palette} from '../../design-system/theme/tokens';

export const styles = StyleSheet.create({
  safe: {flex: 1, backgroundColor: palette.ground},
  flex: {flex: 1},
  content: {flexGrow: 1, justifyContent: 'center', padding: 24, gap: 20},
  top: {alignItems: 'center', gap: 10},
  badge: {width: 60, height: 60, borderRadius: 18, backgroundColor: palette.ink, alignItems: 'center', justifyContent: 'center'},
  title: {fontFamily: fonts.heading, fontSize: 24, color: palette.ink, textAlign: 'center'},
  subtitle: {fontFamily: fonts.body, fontSize: 14, lineHeight: 20, color: palette.muted, textAlign: 'center'},
  card: {backgroundColor: palette.card, borderRadius: 16, padding: 16, gap: 14},
  notice: {backgroundColor: palette.warningBg, borderWidth: 1, borderColor: palette.warningBorder, borderRadius: 12, padding: 12},
  noticeText: {fontFamily: fonts.body, fontSize: 14, lineHeight: 20, color: palette.warningInk},
  error: {fontFamily: fonts.body, fontSize: 14, lineHeight: 20, color: palette.danger},
  primary: {minHeight: 52, borderRadius: 14, backgroundColor: palette.ink, alignItems: 'center', justifyContent: 'center', padding: 8},
  primaryLabel: {fontFamily: fonts.bodySemi, fontSize: 15, color: palette.white, textAlign: 'center'},
  secondary: {
    minHeight: 52,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: palette.border,
    backgroundColor: palette.card,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 8,
  },
  secondaryLabel: {fontFamily: fonts.bodySemi, fontSize: 15, color: palette.ink, textAlign: 'center'},
  disabled: {opacity: 0.6},
  help: {fontFamily: fonts.body, fontSize: 13, lineHeight: 18, color: palette.muted, textAlign: 'center'},
});
