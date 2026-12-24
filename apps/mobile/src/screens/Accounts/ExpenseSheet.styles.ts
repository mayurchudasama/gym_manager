import {StyleSheet} from 'react-native';

import {fieldStyles} from '../../components/TextField';
import {fonts, palette} from '../../design-system/theme/tokens';

export const styles = StyleSheet.create({
  title: {fontFamily: fonts.heading, fontSize: 20, color: palette.ink},
  group: {gap: 8},
  groupLabel: fieldStyles.label,
  chips: {flexDirection: 'row', flexWrap: 'wrap', gap: 8},
  saveError: {fontFamily: fonts.body, fontSize: 13, color: palette.danger},
  actions: {flexDirection: 'row', gap: 10},
  cancel: {
    flex: 1,
    height: 52,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: palette.border,
    backgroundColor: palette.card,
    alignItems: 'center',
    justifyContent: 'center',
  },
  cancelLabel: {fontFamily: fonts.bodySemi, fontSize: 15, color: palette.ink},
  save: {flex: 2, height: 52, borderRadius: 14, backgroundColor: palette.ink, alignItems: 'center', justifyContent: 'center'},
  saveDisabled: {opacity: 0.6},
  saveLabel: {fontFamily: fonts.bodySemi, fontSize: 15, color: palette.white},
  delete: {height: 44, alignItems: 'center', justifyContent: 'center'},
  deleteLabel: {fontFamily: fonts.bodySemi, fontSize: 14, color: palette.danger},
});
