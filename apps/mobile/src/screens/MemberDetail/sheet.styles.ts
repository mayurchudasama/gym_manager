import {StyleSheet} from 'react-native';

import {fieldStyles} from '../../components/TextField';
import {fonts, palette} from '../../design-system/theme/tokens';

/** Shared look of the Collect due and Freeze sheets (same as the Edit fee sheet). */
export const styles = StyleSheet.create({
  title: {fontFamily: fonts.heading, fontSize: 20, color: palette.ink},
  lead: {fontFamily: fonts.body, fontSize: 14, lineHeight: 20, color: palette.muted},
  leadStrong: {fontFamily: fonts.bodyBold, color: palette.ink},
  row: {flexDirection: 'row', gap: 10, alignItems: 'flex-start'},
  half: {flex: 1},
  groupLabel: fieldStyles.label,
  group: {gap: 6},
  presets: {flexDirection: 'row', gap: 8},
  preset: {
    flex: 1,
    height: 44,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: palette.border,
    backgroundColor: palette.card,
    alignItems: 'center',
    justifyContent: 'center',
  },
  presetSelected: {backgroundColor: palette.ink, borderColor: palette.ink},
  presetLabel: {fontFamily: fonts.bodySemi, fontSize: 14, color: palette.ink},
  presetLabelSelected: {color: palette.white},
  preview: {backgroundColor: palette.ground, borderRadius: 12, padding: 12, gap: 6},
  previewRow: {flexDirection: 'row', justifyContent: 'space-between', gap: 12},
  previewLabel: {fontFamily: fonts.body, fontSize: 14, color: palette.muted},
  previewValue: {fontFamily: fonts.bodySemi, fontSize: 14, color: palette.ink},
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
});
