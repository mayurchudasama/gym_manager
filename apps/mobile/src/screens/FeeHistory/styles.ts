import {StyleSheet} from 'react-native';

import {fonts, palette} from '../../design-system/theme/tokens';

export const styles = StyleSheet.create({
  safe: {flex: 1, backgroundColor: palette.ground},
  content: {paddingTop: 8, paddingHorizontal: 20, paddingBottom: 24, gap: 16},
  chips: {flexDirection: 'row', gap: 8},
  group: {gap: 8},
  groupTitle: {fontFamily: fonts.bodyBold, fontSize: 13, color: palette.muted, textTransform: 'uppercase', letterSpacing: 0.5},
  card: {backgroundColor: palette.card, borderRadius: 16, paddingVertical: 4, paddingHorizontal: 16},
  row: {flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 12},
  rowDivider: {borderTopWidth: 1, borderTopColor: palette.hairline},
  tag: {minWidth: 26, height: 26, paddingHorizontal: 4, borderRadius: 8, alignItems: 'center', justifyContent: 'center'},
  tagMale: {backgroundColor: palette.maleBg},
  tagFemale: {backgroundColor: palette.femaleBg},
  tagText: {fontFamily: fonts.bodyBold, fontSize: 12},
  tagTextMale: {color: palette.maleInk},
  tagTextFemale: {color: palette.femaleInk},
  pkg: {flex: 1, fontFamily: fonts.bodySemi, fontSize: 15, color: palette.ink},
  from: {fontFamily: fonts.body, fontSize: 14, color: palette.muted, textDecorationLine: 'line-through'},
  to: {fontFamily: fonts.heading, fontSize: 17, color: palette.ink},
  note: {
    paddingTop: 10,
    paddingBottom: 12,
    borderTopWidth: 1,
    borderTopColor: palette.hairline,
    fontFamily: fonts.body,
    fontSize: 13,
    color: palette.muted,
  },
  empty: {backgroundColor: palette.card, borderRadius: 16, padding: 16},
  emptyText: {fontFamily: fonts.body, fontSize: 14, lineHeight: 20, color: palette.muted},
  footer: {fontFamily: fonts.body, fontSize: 13, lineHeight: 19.5, color: palette.muted},
});
