import {StyleSheet} from 'react-native';

import {fieldStyles} from '../../components/TextField';
import {fonts, palette} from '../../design-system/theme/tokens';

export const styles = StyleSheet.create({
  safe: {flex: 1, backgroundColor: palette.ground},
  flex: {flex: 1},
  content: {paddingTop: 8, paddingHorizontal: 20, paddingBottom: 24, gap: 16},
  note: {flexDirection: 'row', alignItems: 'flex-start', gap: 12, backgroundColor: palette.card, borderRadius: 14, padding: 14},
  noteText: {flex: 1, fontFamily: fonts.body, fontSize: 14, lineHeight: 20, color: palette.ink},
  noteStrong: {fontFamily: fonts.bodyBold},
  group: {gap: 8},
  groupLabel: fieldStyles.label,
  summary: {backgroundColor: palette.card, borderRadius: 16, padding: 16, gap: 10},
  summaryRow: {flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline', gap: 12},
  summaryLabel: {fontFamily: fonts.body, fontSize: 14, color: palette.muted},
  summaryValue: {fontFamily: fonts.bodySemi, fontSize: 14, color: palette.ink},
  summaryDue: {fontFamily: fonts.bodyBold, fontSize: 14, color: palette.dueInk},
  divider: {height: 1, backgroundColor: palette.hairline, marginVertical: 2},
  totalLabel: {fontFamily: fonts.bodySemi, fontSize: 15, color: palette.ink},
  totalValue: {fontFamily: fonts.heading, fontSize: 26, color: palette.ink},
  paymentRow: {flexDirection: 'row', gap: 10, alignItems: 'flex-start'},
  paymentField: {flex: 1},
  error: {fontFamily: fonts.body, fontSize: 13, color: palette.danger},
  save: {height: 54, borderRadius: 14, backgroundColor: palette.ink, alignItems: 'center', justifyContent: 'center'},
  saveDisabled: {opacity: 0.6},
  saveLabel: {fontFamily: fonts.bodySemi, fontSize: 16, color: palette.white},
});
