import {useNavigation} from '@react-navigation/native';
import type {NativeStackNavigationProp} from '@react-navigation/native-stack';
import {Controller} from 'react-hook-form';
import {KeyboardAvoidingView, Platform, Pressable, ScrollView, Text, View} from 'react-native';
import {SafeAreaView} from 'react-native-safe-area-context';
import {useTranslation} from 'react-i18next';

import {DateField} from '../../components/DateField';
import {ModeToggle, PAYMENT_MODES} from '../../components/ModeToggle';
import {PackageGrid} from '../../components/PackageGrid';
import {ScreenHeader} from '../../components/ScreenHeader';
import {SegmentedControl} from '../../components/SegmentedControl';
import {StateView} from '../../components/StateView';
import {TextField} from '../../components/TextField';
import {formatDisplayDate} from '@gym/domain/dates';
import type {Gender} from '@gym/domain/fees';
import {formatRupees} from '@gym/domain/money';
import {useAddMemberForm} from '../../hooks/useAddMemberForm';
import type {RootStackParamList} from '../../navigation/types';
import {styles} from './styles';

export function AddMemberScreen() {
  const {t} = useTranslation();
  const navigation = useNavigation<NativeStackNavigationProp<RootStackParamList>>();
  const form = useAddMemberForm(memberId => navigation.replace('MemberDetail', {memberId}));

  const genderOptions: {value: Gender; label: string}[] = [
    {value: 'M', label: t('gender.male')},
    {value: 'F', label: t('gender.female')},
  ];

  let body;
  if (form.feesFailed) {
    body = <StateView kind="error" title={t('fees.loadError')} onRetry={() => void form.retryFees()} />;
  } else if (!form.ready) {
    body = <StateView kind="loading" />;
  } else {
    body = (
      <KeyboardAvoidingView style={styles.flex} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled" keyboardDismissMode="on-drag">
          <Controller
            control={form.control}
            name="name"
            render={({field}) => (
              <TextField
                label={t('members.add.name')}
                placeholder={t('members.add.namePlaceholder')}
                autoCapitalize="words"
                autoComplete="name"
                textContentType="name"
                maxLength={60}
                value={field.value}
                onChangeText={field.onChange}
                onBlur={field.onBlur}
                errorKey={form.errors.name?.message}
              />
            )}
          />
          <Controller
            control={form.control}
            name="mobile"
            render={({field}) => (
              <TextField
                label={t('members.add.mobile')}
                placeholder={t('members.add.mobilePlaceholder')}
                keyboardType="phone-pad"
                textContentType="telephoneNumber"
                maxLength={16}
                value={field.value}
                onChangeText={field.onChange}
                onBlur={field.onBlur}
                errorKey={form.errors.mobile?.message}
              />
            )}
          />
          {form.duplicate ? (
            <View style={styles.notice} accessibilityRole="alert">
              <Text style={styles.noticeText}>{t('members.add.duplicate', {name: form.duplicate.name})}</Text>
              <Pressable
                onPress={() =>
                  form.duplicate &&
                  navigation.replace('MemberDetail', {
                    memberId: form.duplicate.id,
                  })
                }
                accessibilityRole="link"
              >
                <Text style={styles.noticeLink}>{t('members.add.openExisting', {name: form.duplicate.name})}</Text>
              </Pressable>
            </View>
          ) : null}
          <Controller
            control={form.control}
            name="address"
            render={({field}) => (
              <TextField
                label={t('members.add.address')}
                placeholder={t('members.add.addressPlaceholder')}
                multiline
                numberOfLines={2}
                maxLength={200}
                style={styles.address}
                value={field.value}
                onChangeText={field.onChange}
                onBlur={field.onBlur}
                errorKey={form.errors.address?.message}
              />
            )}
          />

          <View style={styles.group}>
            <Text style={styles.groupLabel}>{t('members.add.gender')}</Text>
            <SegmentedControl
              options={genderOptions}
              value={form.gender}
              onChange={form.setGender}
              accessibilityLabel={t('members.add.gender')}
            />
          </View>

          <View style={styles.group}>
            <Text style={styles.groupLabel}>
              {t('members.add.package', {
                gender: t(form.gender === 'M' ? 'gender.maleLower' : 'gender.femaleLower'),
              })}
            </Text>
            <PackageGrid options={form.packages} selected={form.packageId} onSelect={form.setPackageId} showPerMonth />
          </View>

          <DateField
            label={t('members.add.startDate')}
            value={form.startDate}
            onChange={form.setStartDate}
            minimumDate={form.minStartDate}
            maximumDate={form.maxStartDate}
            errorKey={form.errors.startDate?.message}
          />

          <View style={styles.summary}>
            <View style={styles.summaryRow}>
              <Text style={styles.summaryLabel}>{t('members.add.summaryFee')}</Text>
              <Text style={styles.summaryValue}>{form.fee === null ? '–' : formatRupees(form.fee)}</Text>
            </View>
            <View style={styles.summaryRow}>
              <Text style={styles.summaryLabel}>{t('members.add.summaryEnds')}</Text>
              <Text style={styles.summaryValue}>{formatDisplayDate(form.endDate)}</Text>
            </View>
            <View style={styles.summaryRow}>
              <Text style={styles.summaryLabel}>{t('members.add.summaryReminder')}</Text>
              <Text style={styles.summaryValue}>
                {t('members.add.reminderValue', {
                  date: formatDisplayDate(form.endDate),
                })}
              </Text>
            </View>
            <Text style={styles.summaryNote}>{t('members.add.lockNote')}</Text>
          </View>

          <View style={styles.paymentRow}>
            <View style={styles.paymentField}>
              <Controller
                control={form.control}
                name="paidNow"
                render={({field}) => (
                  <TextField
                    label={t('members.add.paidNow')}
                    keyboardType="number-pad"
                    maxLength={9}
                    value={field.value}
                    onChangeText={form.setPaidNow}
                    onBlur={field.onBlur}
                    errorKey={form.errors.paidNow?.message}
                  />
                )}
              />
            </View>
            <View style={styles.paymentField}>
              <ModeToggle modes={PAYMENT_MODES} value={form.mode} onChange={form.setMode} />
            </View>
          </View>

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
            accessibilityState={{
              busy: form.isSubmitting,
              disabled: form.isSubmitting,
            }}
          >
            <Text style={styles.saveLabel}>{t(form.isSubmitting ? 'members.add.saving' : 'members.add.save')}</Text>
          </Pressable>
        </ScrollView>
      </KeyboardAvoidingView>
    );
  }

  return (
    <SafeAreaView style={styles.safe} edges={['top', 'left', 'right', 'bottom']}>
      <ScreenHeader title={t('members.add.title')} onBack={navigation.goBack} />
      {body}
    </SafeAreaView>
  );
}
