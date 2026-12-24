import {useNavigation, useRoute, type RouteProp} from '@react-navigation/native';
import {Controller} from 'react-hook-form';
import {KeyboardAvoidingView, Platform, Pressable, ScrollView, Text, View} from 'react-native';
import {SafeAreaView} from 'react-native-safe-area-context';
import {useTranslation} from 'react-i18next';

import {Checkbox} from '../../components/Checkbox';
import {Icon} from '../../components/Icon';
import {ModeToggle, PAYMENT_MODES} from '../../components/ModeToggle';
import {PackageGrid} from '../../components/PackageGrid';
import {ScreenHeader} from '../../components/ScreenHeader';
import {StateView} from '../../components/StateView';
import {TextField} from '../../components/TextField';
import {palette} from '../../design-system/theme/tokens';
import {formatDateRange, formatDisplayDate} from '@gym/domain/dates';
import {formatRupees} from '@gym/domain/money';
import {useRenewForm} from '../../hooks/useRenewForm';
import type {RootStackParamList} from '../../navigation/types';
import {styles} from './styles';

export function RenewScreen() {
  const {t} = useTranslation();
  const navigation = useNavigation();
  const {params} = useRoute<RouteProp<RootStackParamList, 'Renew'>>();
  const form = useRenewForm(params.memberId, navigation.goBack);
  const member = form.member;

  let body;
  if (form.status === 'error') {
    body = <StateView kind="error" title={t('renew.loadError')} onRetry={form.retry} />;
  } else if (form.status === 'missing') {
    body = <StateView kind="error" title={t('members.detail.notFound')} onRetry={navigation.goBack} />;
  } else if (!form.ready || !member) {
    body = <StateView kind="loading" />;
  } else {
    let note;
    if (form.timing.kind === 'afterCurrent') {
      note = (
        <>
          {t('renew.noteAfterCurrentBefore')}
          <Text style={styles.noteStrong}>{formatDisplayDate(form.timing.currentEnd)}</Text>
          {t('renew.noteAfterCurrentAfter')}
        </>
      );
    } else if (form.timing.kind === 'expired') {
      note = (
        <>
          {t('renew.noteExpiredBefore')}
          <Text style={styles.noteStrong}>{formatDisplayDate(form.timing.currentEnd)}</Text>
          {t('renew.noteExpiredAfter')}
        </>
      );
    } else {
      note = t('renew.noteFirst');
    }

    body = (
      <KeyboardAvoidingView style={styles.flex} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled" keyboardDismissMode="on-drag">
          <View style={styles.note}>
            <Icon name="info" size={18} color={palette.muted} />
            <Text style={styles.noteText}>{note}</Text>
          </View>

          <View style={styles.group}>
            <Text style={styles.groupLabel}>
              {t('renew.choosePackage', {gender: t(member.gender === 'M' ? 'gender.maleLower' : 'gender.femaleLower')})}
            </Text>
            <PackageGrid options={form.packages} selected={form.packageId} onSelect={form.setPackageId} />
          </View>

          <View style={styles.summary}>
            <View style={styles.summaryRow}>
              <Text style={styles.summaryLabel}>{t('renew.newPeriod')}</Text>
              <Text style={styles.summaryValue}>{formatDateRange(form.startDate, form.endDate)}</Text>
            </View>
            <View style={styles.summaryRow}>
              <Text style={styles.summaryLabel}>{t('renew.packageFee')}</Text>
              <Text style={styles.summaryValue}>{form.fee === null ? '–' : formatRupees(form.fee)}</Text>
            </View>
            {form.previousDue > 0 ? (
              <View style={styles.summaryRow}>
                <Text style={styles.summaryLabel}>{t('renew.previousDue')}</Text>
                <Text style={styles.summaryDue}>{formatRupees(form.previousDue)}</Text>
              </View>
            ) : null}
            <View style={styles.divider} />
            <View style={styles.summaryRow}>
              <Text style={styles.totalLabel}>{t('renew.totalPayable')}</Text>
              <Text style={styles.totalValue}>{form.total === null ? '–' : formatRupees(form.total)}</Text>
            </View>
          </View>

          <View style={styles.paymentRow}>
            <View style={styles.paymentField}>
              <Controller
                control={form.control}
                name="received"
                render={({field}) => (
                  <TextField
                    label={t('renew.amountReceived')}
                    keyboardType="number-pad"
                    maxLength={9}
                    value={field.value}
                    onChangeText={form.setReceived}
                    onBlur={field.onBlur}
                    errorKey={form.errors.received?.message}
                  />
                )}
              />
            </View>
            <View style={styles.paymentField}>
              <ModeToggle modes={PAYMENT_MODES} value={form.mode} onChange={form.setMode} />
            </View>
          </View>

          <Checkbox label={t('renew.sendReceipt')} checked={form.sendReceipt} onChange={form.setSendReceipt} />

          {form.saveError ? (
            <Text style={styles.error} accessibilityRole="alert">
              {t(form.saveError)}
            </Text>
          ) : null}

          <Pressable
            style={[styles.save, form.isSubmitting && styles.saveDisabled]}
            onPress={form.submit}
            disabled={form.isSubmitting}
            accessibilityRole="button"
            accessibilityState={{busy: form.isSubmitting, disabled: form.isSubmitting}}>
            <Text style={styles.saveLabel}>{t(form.isSubmitting ? 'renew.saving' : 'renew.save')}</Text>
          </Pressable>
        </ScrollView>
      </KeyboardAvoidingView>
    );
  }

  return (
    <SafeAreaView style={styles.safe} edges={['top', 'left', 'right', 'bottom']}>
      <ScreenHeader
        title={t('renew.title')}
        subtitle={
          member
            ? t('renew.subtitle', {name: member.name, gender: t(member.gender === 'M' ? 'gender.male' : 'gender.female')})
            : undefined
        }
        onBack={navigation.goBack}
      />
      {body}
    </SafeAreaView>
  );
}
