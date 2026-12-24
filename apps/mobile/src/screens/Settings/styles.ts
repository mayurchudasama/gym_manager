import {StyleSheet} from 'react-native';

import {fonts, palette} from '../../design-system/theme/tokens';

export const styles = StyleSheet.create({
  safe: {flex: 1, backgroundColor: palette.ground},
  flex: {flex: 1},
  content: {paddingTop: 8, paddingHorizontal: 20, paddingBottom: 28, gap: 16},
  card: {backgroundColor: palette.card, borderRadius: 16, padding: 16, gap: 12},
  cardTitle: {fontFamily: fonts.bodyBold, fontSize: 16, color: palette.ink},
  group: {gap: 6},
  help: {fontFamily: fonts.body, fontSize: 13, lineHeight: 18, color: palette.muted},
  notice: {backgroundColor: palette.warningBg, borderWidth: 1, borderColor: palette.warningBorder, borderRadius: 12, padding: 12, gap: 4},
  noticeText: {fontFamily: fonts.body, fontSize: 14, lineHeight: 20, color: palette.warningInk},
  allow: {minHeight: 44, alignSelf: 'flex-start', justifyContent: 'center'},
  allowLabel: {fontFamily: fonts.bodySemi, fontSize: 14, color: palette.ink, textDecorationLine: 'underline'},
  error: {fontFamily: fonts.body, fontSize: 13, color: palette.danger},
  actions: {flexDirection: 'row', gap: 10},
  primary: {flex: 1, minHeight: 52, borderRadius: 14, backgroundColor: palette.ink, alignItems: 'center', justifyContent: 'center', padding: 8},
  primaryLabel: {fontFamily: fonts.bodySemi, fontSize: 15, color: palette.white, textAlign: 'center'},
  secondary: {
    flex: 1,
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
  sheetTitle: {fontFamily: fonts.heading, fontSize: 20, color: palette.ink},
});
