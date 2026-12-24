import {ActivityIndicator, Pressable, StyleSheet, Text, View} from 'react-native';
import {useTranslation} from 'react-i18next';

import {fonts, MIN_TOUCH, palette} from '../design-system/theme/tokens';

type Props =
  | {kind: 'loading'}
  | {kind: 'error'; title: string; body?: string; onRetry: () => void};

/** Centered loading spinner or error message with a Retry button. */
export function StateView(props: Props) {
  const {t} = useTranslation();
  if (props.kind === 'loading') {
    return (
      <View style={styles.center} accessibilityRole="progressbar" accessibilityLabel={t('common.loading')}>
        <ActivityIndicator color={palette.ink} />
      </View>
    );
  }
  return (
    <View style={styles.center}>
      <Text style={styles.title} accessibilityRole="alert">
        {props.title}
      </Text>
      {props.body ? <Text style={styles.body}>{props.body}</Text> : null}
      <Pressable style={styles.retry} onPress={props.onRetry} accessibilityRole="button">
        <Text style={styles.retryLabel}>{t('actions.retry')}</Text>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  center: {flex: 1, alignItems: 'center', justifyContent: 'center', padding: 24, gap: 10, backgroundColor: palette.ground},
  title: {fontFamily: fonts.heading, fontSize: 18, color: palette.ink, textAlign: 'center'},
  body: {fontFamily: fonts.body, fontSize: 14, lineHeight: 20, color: palette.muted, textAlign: 'center'},
  retry: {
    marginTop: 6,
    minHeight: MIN_TOUCH,
    paddingHorizontal: 24,
    borderRadius: 14,
    backgroundColor: palette.ink,
    alignItems: 'center',
    justifyContent: 'center',
  },
  retryLabel: {fontFamily: fonts.bodySemi, fontSize: 15, color: palette.white},
});
