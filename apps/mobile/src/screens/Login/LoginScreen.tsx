import {Controller} from 'react-hook-form';
import {ActivityIndicator, KeyboardAvoidingView, Platform, Pressable, ScrollView, Text, View} from 'react-native';
import {SafeAreaView} from 'react-native-safe-area-context';
import {useTranslation} from 'react-i18next';

import {Icon} from '../../components/Icon';
import {TextField} from '../../components/TextField';
import {palette} from '../../design-system/theme/tokens';
import {useLoginForm} from '../../hooks/useLoginForm';
import {styles} from './styles';

/** Gym owner sign-in. The administrator creates the username and password in the CMS. */
export function LoginScreen() {
  return (
    <SafeAreaView style={styles.safe} edges={['top', 'left', 'right', 'bottom']}>
      <KeyboardAvoidingView style={styles.flex} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
          <SignInForm />
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

function SignInForm() {
  const {t} = useTranslation();
  const form = useLoginForm();
  return (
    <>
      <View style={styles.top}>
        <View style={styles.badge}>
          <Icon name="lock" size={26} color={palette.lime} />
        </View>
        <Text style={styles.title} accessibilityRole="header">
          {t('app.name')}
        </Text>
        <Text style={styles.subtitle}>{t('auth.subtitle')}</Text>
      </View>
      {form.notice ? (
        <View style={styles.notice}>
          <Text style={styles.noticeText}>{t(form.notice)}</Text>
        </View>
      ) : null}
      <View style={styles.card}>
        <Controller
          control={form.control}
          name="username"
          render={({field}) => (
            <TextField
              label={t('auth.username')}
              value={field.value}
              onChangeText={field.onChange}
              onBlur={field.onBlur}
              autoCapitalize="none"
              autoCorrect={false}
              autoComplete="username"
              textContentType="username"
              returnKeyType="next"
              errorKey={form.errors.username?.message}
            />
          )}
        />
        <Controller
          control={form.control}
          name="password"
          render={({field}) => (
            <TextField
              label={t('auth.password')}
              value={field.value}
              onChangeText={field.onChange}
              onBlur={field.onBlur}
              secureTextEntry
              autoCapitalize="none"
              autoCorrect={false}
              autoComplete="password"
              textContentType="password"
              returnKeyType="go"
              onSubmitEditing={() => void form.submit()}
              errorKey={form.errors.password?.message}
            />
          )}
        />
        {form.error ? (
          <Text style={styles.error} accessibilityRole="alert">
            {t(form.error)}
          </Text>
        ) : null}
        <Pressable
          style={[styles.primary, form.busy && styles.disabled]}
          onPress={() => void form.submit()}
          disabled={form.busy}
          accessibilityRole="button"
          accessibilityState={{busy: form.busy, disabled: form.busy}}>
          {form.busy ? <ActivityIndicator color={palette.white} /> : <Text style={styles.primaryLabel}>{t('auth.signIn')}</Text>}
        </Pressable>
      </View>
      <Text style={styles.help}>{t('auth.help')}</Text>
    </>
  );
}

