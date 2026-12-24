import {StyleSheet} from 'react-native';

import {fonts, MIN_TOUCH, palette} from '../../design-system/theme/tokens';

export const styles = StyleSheet.create({
  safe: {flex: 1, backgroundColor: palette.ground},
  top: {paddingHorizontal: 20, paddingTop: 20, gap: 14},
  header: {flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingTop: 12},
  title: {fontFamily: fonts.heading, fontSize: 26, color: palette.ink},
  add: {width: MIN_TOUCH, height: MIN_TOUCH, borderRadius: 14, backgroundColor: palette.ink, alignItems: 'center', justifyContent: 'center'},
  search: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    height: 48,
    paddingHorizontal: 14,
    backgroundColor: palette.card,
    borderWidth: 1,
    borderColor: palette.border,
    borderRadius: 14,
  },
  searchInput: {flex: 1, height: '100%', fontFamily: fonts.body, fontSize: 15, color: palette.ink},
  chips: {gap: 8, paddingRight: 20},
  list: {paddingHorizontal: 20, paddingTop: 14, paddingBottom: 24, gap: 8},
  row: {flexDirection: 'row', alignItems: 'center', gap: 12, backgroundColor: palette.card, borderRadius: 16, paddingVertical: 12, paddingHorizontal: 14},
  rowPressed: {opacity: 0.7},
  avatar: {width: 44, height: 44, borderRadius: 22, backgroundColor: palette.hairline, alignItems: 'center', justifyContent: 'center'},
  avatarText: {fontFamily: fonts.bodyBold, fontSize: 14, color: palette.ink},
  rowText: {flex: 1, minWidth: 0},
  name: {fontFamily: fonts.bodySemi, fontSize: 15, color: palette.ink},
  meta: {fontFamily: fonts.body, fontSize: 13, color: palette.muted},
  rowEnd: {alignItems: 'flex-end', gap: 4},
  due: {fontFamily: fonts.bodySemi, fontSize: 12, color: palette.dueInk},
  empty: {backgroundColor: palette.card, borderRadius: 16, padding: 16},
  emptyText: {fontFamily: fonts.body, fontSize: 14, lineHeight: 20, color: palette.muted},
});
