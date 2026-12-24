import {useNavigation, useRoute, type RouteProp} from '@react-navigation/native';
import type {NativeStackNavigationProp} from '@react-navigation/native-stack';
import {useState} from 'react';
import {Alert, Pressable, ScrollView, Text, View} from 'react-native';
import {SafeAreaView} from 'react-native-safe-area-context';
import {useTranslation} from 'react-i18next';

import {Icon} from '../../components/Icon';
import {ScreenHeader} from '../../components/ScreenHeader';
import {StateView} from '../../components/StateView';
import {StatusPill} from '../../components/StatusPill';
import {palette} from '../../design-system/theme/tokens';
import {formatDateRange, formatDisplayDate, formatMonthYear} from '@gym/domain/dates';
import {formatMobile, initials} from '@gym/domain/members';
import {formatRupees} from '@gym/domain/money';
import {packageLabel} from '@gym/domain/packages';
import {useDocuments} from '../../hooks/useDocuments';
import {useMemberDetail} from '../../hooks/useMemberDetail';
import {useMemberStatusText} from '../../hooks/useMemberStatusText';
import type {RootStackParamList} from '../../navigation/types';
import {CollectDueSheet} from './CollectDueSheet';
import {EditMemberSheet} from './EditMemberSheet';
import {FreezeSheet} from './FreezeSheet';
import {styles} from './styles';

type Sheet = 'collect' | 'freeze' | 'edit' | null;

export function MemberDetailScreen() {
  const {t} = useTranslation();
  const navigation = useNavigation<NativeStackNavigationProp<RootStackParamList>>();
  const {params} = useRoute<RouteProp<RootStackParamList, 'MemberDetail'>>();
  const detail = useMemberDetail(params.memberId);
  const statusText = useMemberStatusText();
  const documents = useDocuments();
  const [sheet, setSheet] = useState<Sheet>(null);

  const afterSheetSave = () => {
    setSheet(null);
    void detail.reload();
  };

  const confirmResume = () => {
    Alert.alert(t('freeze.resumeTitle'), t('freeze.resumeMessage'), [
      {text: t('actions.cancel'), style: 'cancel'},
      {
        text: t('freeze.resume'),
        onPress: () => {
          void detail.resume().then(ok => {
            if (!ok) Alert.alert(t('freeze.errors.saveFailed'));
          });
        },
      },
    ]);
  };

  let body;
  if (detail.status === 'error') {
    body = <StateView kind="error" title={t('members.detail.loadError')} onRetry={() => void detail.retry()} />;
  } else if (detail.status === 'missing') {
    body = <StateView kind="error" title={t('members.detail.notFound')} onRetry={navigation.goBack} />;
  } else if (!detail.view) {
    body = <StateView kind="loading" />;
  } else {
    const {member, current, history, payments, totalDue} = detail.view;
    const metaPlace = [member.address, t('members.detail.since', {date: formatMonthYear(member.joinedOn)})]
      .filter(Boolean)
      .join(' · ');
    body = (
      <ScrollView contentContainerStyle={styles.content}>
        <View style={styles.profile}>
          <View style={styles.profileTop}>
            <View style={styles.avatar}>
              <Text style={styles.avatarText}>{initials(member.name)}</Text>
            </View>
            <View style={styles.profileText}>
              <Text style={styles.name} accessibilityRole="header">
                {member.name}
              </Text>
              <Text style={styles.meta}>
                {t('members.detail.genderMobile', {
                  gender: t(member.gender === 'M' ? 'gender.male' : 'gender.female'),
                  mobile: formatMobile(member.mobile),
                })}
              </Text>
              <Text style={styles.meta}>{metaPlace}</Text>
            </View>
          </View>
          <View style={styles.contactRow}>
            <Pressable
              style={styles.call}
              onPress={detail.call}
              accessibilityRole="button"
              accessibilityLabel={t('members.detail.callA11y', {name: member.name})}>
              <Icon name="phone" size={18} />
              <Text style={styles.callLabel}>{t('members.detail.call')}</Text>
            </Pressable>
            <Pressable
              style={styles.whatsApp}
              onPress={detail.whatsApp}
              accessibilityRole="button"
              accessibilityLabel={t('members.detail.whatsAppA11y', {name: member.name})}>
              <Icon name="whatsapp" size={18} color={palette.success} />
              <Text style={styles.whatsAppLabel}>{t('members.detail.whatsApp')}</Text>
            </Pressable>
          </View>
        </View>

        {current ? (
          <View style={styles.pkg}>
            <View style={styles.pkgTop}>
              <Text style={styles.pkgCaption}>{t('members.detail.currentPackage')}</Text>
              <StatusPill
                variant="dark"
                status={current.status}
                label={statusText(
                  current.status,
                  current.membership.endDate,
                  current.daysLeft,
                  detail.today,
                  current.membership.frozenUntil,
                )}
              />
            </View>
            <View style={styles.pkgMain}>
              <Text style={styles.pkgName}>{packageLabel(t, current.membership)}</Text>
              <Text style={styles.pkgFee}>
                {formatRupees(current.membership.feeAmount)} <Text style={styles.pkgLocked}>{t('members.detail.locked')}</Text>
              </Text>
            </View>
            <View
              style={styles.track}
              accessible
              accessibilityRole="progressbar"
              accessibilityLabel={t('members.detail.progressA11y', {percent: Math.round(current.progress * 100)})}>
              <View style={[styles.fill, {width: `${Math.round(current.progress * 100)}%`}]} />
            </View>
            <View style={styles.pkgDates}>
              <Text style={styles.pkgDate}>{formatDisplayDate(current.membership.startDate)}</Text>
              <Text style={styles.pkgDate}>{formatDisplayDate(current.membership.endDate)}</Text>
            </View>
            {current.membership.freezeDays > 0 ? (
              <Text style={styles.pkgFreeze}>{t('freeze.extendedBy', {count: current.membership.freezeDays})}</Text>
            ) : null}
            <View style={styles.pkgActions}>
              <Pressable
                style={styles.renew}
                onPress={() => navigation.navigate('Renew', {memberId: member.id})}
                accessibilityRole="button">
                <Text style={styles.renewLabel}>{t('members.detail.renew')}</Text>
              </Pressable>
              {current.frozen ? (
                <Pressable style={styles.freeze} onPress={confirmResume} accessibilityRole="button">
                  <Text style={styles.freezeLabel}>{t('freeze.resume')}</Text>
                </Pressable>
              ) : null}
              {current.canFreeze ? (
                <Pressable style={styles.freeze} onPress={() => setSheet('freeze')} accessibilityRole="button">
                  <Text style={styles.freezeLabel}>{t('members.detail.freeze')}</Text>
                </Pressable>
              ) : null}
            </View>
          </View>
        ) : (
          <Pressable
            style={styles.renew}
            onPress={() => navigation.navigate('Renew', {memberId: member.id})}
            accessibilityRole="button">
            <Text style={styles.renewLabel}>{t('members.detail.renew')}</Text>
          </Pressable>
        )}

        {totalDue > 0 ? (
          <View style={styles.due}>
            <View style={styles.dueText}>
              {current && current.due > 0 ? (
                <>
                  <Text style={styles.duePaid}>
                    {t('members.detail.paidOf', {
                      paid: formatRupees(current.membership.paid),
                      fee: formatRupees(current.membership.feeAmount),
                    })}
                  </Text>
                  <Text style={styles.dueAmount}>{t('members.detail.due', {amount: formatRupees(current.due)})}</Text>
                </>
              ) : null}
              {!current || totalDue > current.due ? (
                <Text style={current?.due ? styles.dueOlder : styles.dueAmount}>
                  {t('members.detail.olderDue', {amount: formatRupees(totalDue)})}
                </Text>
              ) : null}
            </View>
            <Pressable style={styles.collect} onPress={() => setSheet('collect')} accessibilityRole="button">
              <Text style={styles.collectLabel}>{t('members.detail.collectDue')}</Text>
            </Pressable>
          </View>
        ) : null}

        <View style={styles.card}>
          <Text style={styles.cardTitle} accessibilityRole="header">
            {t('members.detail.history')}
          </Text>
          {history.map(({membership, due}) => (
            <View key={membership.id} style={styles.listRow}>
              <View>
                <Text style={styles.listMain}>{packageLabel(t, membership)}</Text>
                <Text style={styles.listSub}>{formatDateRange(membership.startDate, membership.endDate)}</Text>
              </View>
              <View style={styles.listRight}>
                <Text style={styles.listMain}>{formatRupees(membership.feeAmount)}</Text>
                <Text style={due ? [styles.listNote, styles.listNoteDue] : styles.listNote}>
                  {due > 0 ? t('members.detail.due', {amount: formatRupees(due)}) : t('members.detail.paid')}
                </Text>
              </View>
            </View>
          ))}
        </View>

        <View style={styles.card}>
          <Text style={styles.cardTitle} accessibilityRole="header">
            {t('members.detail.payments')}
          </Text>
          {payments.length === 0 ? <Text style={styles.empty}>{t('members.detail.noPayments')}</Text> : null}
          {payments.map(payment => (
            <View key={payment.id} style={styles.listRow}>
              <View>
                <Text style={styles.listMain}>{formatRupees(payment.amount)}</Text>
                <Text style={styles.listSub}>
                  {t('members.detail.paymentMeta', {
                    date: formatDisplayDate(payment.paidOn),
                    mode: t(payment.mode === 'upi' ? 'members.add.upi' : 'members.add.cash'),
                  })}
                </Text>
              </View>
              <Pressable
                style={styles.receipt}
                onPress={() => {
                  const paidFor = history.find(h => h.membership.id === payment.membershipId);
                  if (paidFor) void documents.shareReceipt({member, payment, membership: paidFor.membership});
                }}
                disabled={documents.busy}
                accessibilityRole="button"
                accessibilityLabel={t('members.detail.receiptA11y', {amount: formatRupees(payment.amount)})}>
                <Text style={styles.receiptLabel}>{t('members.detail.receipt')}</Text>
              </Pressable>
            </View>
          ))}
        </View>
      </ScrollView>
    );
  }

  const view = detail.view;

  return (
    <SafeAreaView style={styles.safe} edges={['top', 'left', 'right', 'bottom']}>
      <ScreenHeader
        title={t('members.detail.title')}
        onBack={navigation.goBack}
        centered
        right={
          view ? (
            <Pressable
              style={styles.edit}
              onPress={() => setSheet('edit')}
              accessibilityRole="button"
              accessibilityLabel={t('members.edit.title')}>
              <Icon name="pencil" size={20} />
            </Pressable>
          ) : undefined
        }
      />
      {body}
      {view && sheet === 'edit' ? (
        <EditMemberSheet member={view.member} onClose={() => setSheet(null)} onSaved={afterSheetSave} />
      ) : null}
      {view && sheet === 'collect' ? (
        <CollectDueSheet member={view.member} totalDue={view.totalDue} onClose={() => setSheet(null)} onSaved={afterSheetSave} />
      ) : null}
      {view?.current && sheet === 'freeze' ? (
        <FreezeSheet
          memberId={view.member.id}
          endDate={view.current.membership.endDate}
          onClose={() => setSheet(null)}
          onSaved={afterSheetSave}
        />
      ) : null}
    </SafeAreaView>
  );
}
