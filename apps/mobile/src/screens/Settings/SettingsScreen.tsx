import {useNavigation} from '@react-navigation/native';
import {useState} from 'react';
import {Alert, KeyboardAvoidingView, Platform, Pressable, ScrollView, Text, View} from 'react-native';
import {SafeAreaView} from 'react-native-safe-area-context';
import {useTranslation} from 'react-i18next';

import {ScreenHeader} from '../../components/ScreenHeader';
import {TimeField} from '../../components/TimeField';
import {formatDisplayDate} from '@gym/domain/dates';
import {useBackup} from '../../hooks/useBackup';
import {useGymSettings} from '../../hooks/useGymSettings';
import type {PinMode} from '../../hooks/usePinForm';
import {AccountSection} from './AccountSection';
import {PinSheet} from './PinSheet';
import {styles} from './styles';

/**
 * Morning summary time, account, app PIN, backup and restore. Opened by tapping the gym name on Home.
 * The gym name itself is set by the admin in the CMS.
 */
export function SettingsScreen() {
  const {t} = useTranslation();
  const navigation = useNavigation();
  const form = useGymSettings(navigation.goBack);
  const backup = useBackup();
  const [pinMode, setPinMode] = useState<PinMode | null>(null);

  const chooseBackup = async () => {
    const chosen = await backup.choose();
    if (!chosen) return;
    Alert.alert(
      t('backup.confirmTitle'),
      t('backup.confirmMessage', {
        date: formatDisplayDate(chosen.createdOn),
        members: chosen.tables.members.length,
        payments: chosen.tables.payments.length,
      }),
      [
        {text: t('actions.cancel'), style: 'cancel'},
        {
          text: t('backup.replace'),
          style: 'destructive',
          onPress: () => {
            void backup.restore(chosen).then(ok => {
              if (!ok) return;
              Alert.alert(t('backup.restored'));
              navigation.goBack();
            });
          },
        },
      ],
    );
  };

  return (
    <SafeAreaView style={styles.safe} edges={['top', 'left', 'right', 'bottom']}>
      <ScreenHeader title={t('gymSettings.title')} onBack={navigation.goBack} />
      <KeyboardAvoidingView style={styles.flex} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled" keyboardDismissMode="on-drag">
          <View style={styles.card}>
            <View>
              <TimeField label={t('gymSettings.time')} value={form.time} onChange={form.setTime} />
              <Text style={styles.help}>{t('gymSettings.timeHelp')}</Text>
            </View>
            {form.blocked ? (
              <View style={styles.notice}>
                <Text style={styles.noticeText}>{t('gymSettings.blocked')}</Text>
                <Pressable style={styles.allow} onPress={() => void form.allow()} accessibilityRole="button">
                  <Text style={styles.allowLabel}>{t('gymSettings.allow')}</Text>
                </Pressable>
              </View>
            ) : null}
            {form.failed ? (
              <Text style={styles.error} accessibilityRole="alert">
                {t('gymSettings.saveFailed')}
              </Text>
            ) : null}
            <View style={styles.actions}>
              <Pressable
                style={[styles.primary, form.busy && styles.disabled]}
                onPress={() => void form.save()}
                disabled={form.busy}
                accessibilityRole="button"
                accessibilityState={{busy: form.busy, disabled: form.busy}}>
                <Text style={styles.primaryLabel}>{t('gymSettings.save')}</Text>
              </Pressable>
            </View>
          </View>

          <AccountSection />

          <View style={styles.card}>
            <Text style={styles.cardTitle} accessibilityRole="header">
              {t('lock.title')}
            </Text>
            <Text style={styles.help}>{t(form.hasPin ? 'lock.on' : 'lock.off')}</Text>
            <View style={styles.actions}>
              {form.hasPin ? (
                <Pressable style={styles.secondary} onPress={() => setPinMode('remove')} accessibilityRole="button">
                  <Text style={styles.secondaryLabel}>{t('lock.turnOff')}</Text>
                </Pressable>
              ) : null}
              <Pressable
                style={styles.secondary}
                onPress={() => setPinMode(form.hasPin ? 'change' : 'set')}
                disabled={form.hasPin === null}
                accessibilityRole="button">
                <Text style={styles.secondaryLabel}>{t(form.hasPin ? 'lock.titles.change' : 'lock.titles.set')}</Text>
              </Pressable>
            </View>
          </View>

          <View style={styles.card}>
            <Text style={styles.cardTitle} accessibilityRole="header">
              {t('backup.title')}
            </Text>
            <Text style={styles.help}>
              {backup.lastBackup ? t('backup.last', {date: formatDisplayDate(backup.lastBackup)}) : t('backup.never')}
            </Text>
            <Text style={styles.help}>{t('backup.help')}</Text>
            {backup.error ? (
              <Text style={styles.error} accessibilityRole="alert">
                {t(backup.error)}
              </Text>
            ) : null}
            <View style={styles.actions}>
              <Pressable
                style={[styles.secondary, backup.busy && styles.disabled]}
                onPress={() => void chooseBackup()}
                disabled={backup.busy}
                accessibilityRole="button">
                <Text style={styles.secondaryLabel}>{t('backup.restore')}</Text>
              </Pressable>
              <Pressable
                style={[styles.primary, backup.busy && styles.disabled]}
                onPress={() => void backup.create()}
                disabled={backup.busy}
                accessibilityRole="button">
                <Text style={styles.primaryLabel}>{t('backup.create')}</Text>
              </Pressable>
            </View>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
      {pinMode ? (
        <PinSheet
          mode={pinMode}
          onClose={() => setPinMode(null)}
          onDone={() => {
            setPinMode(null);
            form.refreshPin();
          }}
        />
      ) : null}
    </SafeAreaView>
  );
}
