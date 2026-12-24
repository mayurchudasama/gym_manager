import {StyleSheet} from 'react-native';

import {fieldStyles} from '../../components/TextField';
import {fonts, palette} from '../../design-system/theme/tokens';

export const styles = StyleSheet.create({
  safe: {flex: 1, backgroundColor: palette.ground},
  flex: {flex: 1},
  content: {paddingTop: 8, paddingHorizontal: 20, paddingBottom: 24, gap: 14},
  address: {height: 72, paddingTop: 12, textAlignVertical: 'top'},
  group: {gap: 6},
  groupLabel: fieldStyles.label,
  summary: {backgroundColor: palette.ink, borderRadius: 16, padding: 16, gap: 10},
  summaryRow: {flexDirection: 'row', justifyContent: 'space-between', gap: 12},
  summaryLabel: {fontFamily: fonts.body, fontSize: 14, color: palette.onDarkMuted},
  summaryValue: {fontFamily: fonts.bodyBold, fontSize: 14, color: palette.white},
  summaryNote: {fontFamily: fonts.body, fontSize: 12, color: palette.lime},
  paymentRow: {flexDirection: 'row', gap: 10, alignItems: 'flex-start'},
  paymentField: {flex: 1},
  notice: {backgroundColor: palette.warningBg, borderWidth: 1, borderColor: palette.warningBorder, borderRadius: 12, padding: 12, gap: 8},
  noticeText: {fontFamily: fonts.body, fontSize: 14, color: palette.warningInk},
  noticeLink: {fontFamily: fonts.bodySemi, fontSize: 14, color: palette.ink, textDecorationLine: 'underline'},
  error: {fontFamily: fonts.body, fontSize: 13, color: palette.danger},
  save: {height: 54, marginTop: 4, borderRadius: 14, backgroundColor: palette.ink, alignItems: 'center', justifyContent: 'center'},
  saveDisabled: {opacity: 0.6},
  saveLabel: {fontFamily: fonts.bodySemi, fontSize: 16, color: palette.white},
});
