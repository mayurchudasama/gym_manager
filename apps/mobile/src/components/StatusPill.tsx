import {StyleSheet, Text} from 'react-native';

import {fonts, palette} from '../design-system/theme/tokens';
import type {MemberStatus} from '@gym/domain/members';

type Props = {status: MemberStatus; label: string; variant?: 'light' | 'dark'};

/** Green / orange / red (blue when frozen) status pill from the Members mockup; solid orange on the dark package card. */
export function StatusPill({status, label, variant = 'light'}: Props) {
  return <Text style={[styles.pill, styles[`${variant}_${status}`]]}>{label}</Text>;
}

const styles = StyleSheet.create({
  pill: {
    alignSelf: 'flex-start',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 999,
    overflow: 'hidden',
    fontFamily: fonts.bodySemi,
    fontSize: 12,
  },
  light_active: {backgroundColor: palette.successBg, color: palette.success},
  light_expiring: {backgroundColor: palette.warningBg, color: palette.warningInk},
  light_expired: {backgroundColor: palette.dangerBg, color: palette.danger},
  light_frozen: {backgroundColor: palette.frozenBg, color: palette.frozenInk},
  dark_active: {backgroundColor: palette.lime, color: palette.ink, fontFamily: fonts.bodyBold, paddingHorizontal: 10},
  dark_expiring: {backgroundColor: palette.warning, color: palette.white, fontFamily: fonts.bodyBold, paddingHorizontal: 10},
  dark_expired: {backgroundColor: palette.danger, color: palette.white, fontFamily: fonts.bodyBold, paddingHorizontal: 10},
  dark_frozen: {backgroundColor: palette.frozenBg, color: palette.frozenInk, fontFamily: fonts.bodyBold, paddingHorizontal: 10},
});
