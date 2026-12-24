import {forwardRef, type ReactNode} from 'react';
import {StyleSheet, Text, TextInput, View, type TextInputProps} from 'react-native';
import {useTranslation} from 'react-i18next';

import {fonts, palette} from '../design-system/theme/tokens';

type Props = TextInputProps & {
  label: string;
  /** Translation key of the validation message, if any. */
  errorKey?: string;
  /** An already-translated message; used when the message needs values. */
  errorText?: string;
  trailing?: ReactNode;
};

/** Labelled input from the mockups: 48px tall, 12px radius, grey border, red when invalid. */
export const TextField = forwardRef<TextInput, Props>(function TextField({label, errorKey, errorText, style, ...inputProps}, ref) {
  const {t} = useTranslation();
  const error = errorText ?? (errorKey ? t(errorKey) : undefined);
  return (
    <View style={styles.container}>
      <Text style={styles.label}>{label}</Text>
      <TextInput
        ref={ref}
        accessibilityLabel={label}
        accessibilityHint={error}
        placeholderTextColor={palette.mutedSoft}
        style={[styles.input, error ? styles.inputError : null, style]}
        {...inputProps}
      />
      {error ? (
        <Text style={styles.error} accessibilityRole="alert" accessibilityLiveRegion="polite">
          {error}
        </Text>
      ) : null}
    </View>
  );
});

export const fieldStyles = StyleSheet.create({
  label: {fontFamily: fonts.bodySemi, fontSize: 13, color: palette.label},
  box: {
    height: 48,
    paddingHorizontal: 14,
    borderWidth: 1,
    borderColor: palette.border,
    borderRadius: 12,
    backgroundColor: palette.card,
  },
  error: {fontFamily: fonts.body, fontSize: 12, color: palette.danger},
});

const styles = StyleSheet.create({
  container: {gap: 6},
  label: fieldStyles.label,
  input: {...fieldStyles.box, fontFamily: fonts.body, fontSize: 15, color: palette.ink},
  inputError: {borderColor: palette.danger},
  error: fieldStyles.error,
});
