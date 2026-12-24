import {StyleSheet} from 'react-native';

import {fonts, palette} from '../../design-system/theme/tokens';
import {styles as feeSheet} from './FeeEditSheet.styles';

export const styles = {
  ...feeSheet,
  ...StyleSheet.create({
    help: {fontFamily: fonts.body, fontSize: 13, lineHeight: 19, color: palette.muted},
    row: {flexDirection: 'row', gap: 10, alignItems: 'flex-start'},
    half: {flex: 1},
    delete: {height: 44, alignItems: 'center', justifyContent: 'center'},
    deleteLabel: {fontFamily: fonts.bodySemi, fontSize: 14, color: palette.danger},
  }),
};
