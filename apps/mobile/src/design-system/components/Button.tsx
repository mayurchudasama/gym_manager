import type {PropsWithChildren} from 'react';
import {Pressable, StyleSheet, Text, type PressableProps} from 'react-native';

import {designTokens} from '../theme/tokens';

type ButtonProps = PropsWithChildren<PressableProps> & {loading?: boolean};

export function Button({children, disabled, loading, ...props}: ButtonProps) {
  const isDisabled = disabled || loading;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{disabled: isDisabled, busy: loading}}
      disabled={isDisabled}
      style={({pressed}) => [styles.root, pressed && styles.pressed, isDisabled && styles.disabled]}
      {...props}>
      <Text style={styles.label}>{loading ? 'Loading…' : children}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  root: {alignItems: 'center', backgroundColor: designTokens.colors.primary, borderRadius: designTokens.radius.md, minHeight: 48, justifyContent: 'center', paddingHorizontal: designTokens.spacing.md},
  pressed: {opacity: 0.85},
  disabled: {opacity: 0.5},
  label: {color: designTokens.colors.onPrimary, fontSize: designTokens.typography.sizes.body, fontWeight: '600'},
});
