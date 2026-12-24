import type {PropsWithChildren, ReactNode} from 'react';
import {StyleSheet, Text, View} from 'react-native';
import {useTranslation} from 'react-i18next';

type FormFieldProps = PropsWithChildren<{label: ReactNode; error?: string; helperText?: ReactNode; reserveErrorSpace?: boolean}>;
function readableValidationFallback(message: string): string {
  if (!message.startsWith('validation.')) return message;
  const parts = message.split('.');
  const rule = parts.at(-1) ?? 'invalid';
  const field = (parts.at(-2) ?? 'field').replace(/([a-z])([A-Z])/g, '$1 $2').replace(/^./, value => value.toUpperCase());
  if (rule === 'required') return field + ' is required.';
  if (rule === 'mismatch' || rule === 'sameAs') return field + ' does not match.';
  if (rule === 'invalid' || rule === 'format' || rule === 'pattern') return 'Enter a valid ' + field.toLowerCase() + '.';
  if (rule === 'minLength') return field + ' is too short.';
  if (rule === 'maxLength') return field + ' is too long.';
  return 'Check the ' + field.toLowerCase() + ' value.';
}
export function FormField({label, error, helperText, reserveErrorSpace = true, children}: FormFieldProps) {
  const {t} = useTranslation();
  const errorMessage = error ? t(error, {defaultValue: readableValidationFallback(error)}) : undefined;
  return <View style={styles.container}>
    <Text style={styles.label}>{label}</Text>
    {children}
    <View style={reserveErrorSpace ? styles.errorSpace : undefined}>
      {errorMessage ? <Text style={styles.error} accessibilityRole="alert" accessibilityLiveRegion="polite">{errorMessage}</Text> : helperText ? <Text style={styles.helper}>{helperText}</Text> : null}
    </View>
  </View>;
}
const styles = StyleSheet.create({container: {gap: 6}, label: {fontWeight: '600'}, errorSpace: {minHeight: 20}, error: {color: '#B42318', fontSize: 12}, helper: {color: '#667085', fontSize: 12}});
