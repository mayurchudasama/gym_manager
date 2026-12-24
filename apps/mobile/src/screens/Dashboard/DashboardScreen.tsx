import type {BottomTabNavigationProp} from '@react-navigation/bottom-tabs';
import {useNavigation, type CompositeNavigationProp} from '@react-navigation/native';
import type {NativeStackNavigationProp} from '@react-navigation/native-stack';
import {Pressable, ScrollView, Text, View} from 'react-native';
import {SafeAreaView} from 'react-native-safe-area-context';
import {useTranslation} from 'react-i18next';

import {BarChart, type Bar} from '../../components/BarChart';
import {Icon} from '../../components/Icon';
import {StateView} from '../../components/StateView';
import {palette} from '../../design-system/theme/tokens';
import {formatMonthShort, formatMonthYear, formatWeekdayDate} from '@gym/domain/dates';
import {initials, type MemberFilter} from '@gym/domain/members';
import {formatCompactRupees, formatRupees} from '@gym/domain/money';
import {packageLabel} from '@gym/domain/packages';
import {useDashboard} from '../../hooks/useDashboard';
import {useMemberStatusText} from '../../hooks/useMemberStatusText';
import type {RootStackParamList, TabParamList} from '../../navigation/types';
import {styles} from './styles';

type Navigation = CompositeNavigationProp<
  BottomTabNavigationProp<TabParamList, 'Home'>,
  NativeStackNavigationProp<RootStackParamList>
>;

export function DashboardScreen() {
  const {t} = useTranslation();
  const navigation = useNavigation<Navigation>();
  const dashboard = useDashboard();
  const statusText = useMemberStatusText();
  const {stats} = dashboard;

  const openMembers = (filter: MemberFilter) => navigation.navigate('Members', {filter});
  const month = formatMonthShort(dashboard.today);
  const endingAny = stats.endingToday + stats.endingSoon > 0;

  let alertTitle = '';
  let alertSub: string | null = null;
  if (stats.endingToday > 0) {
    alertTitle = t('dashboard.alert.today', {count: stats.endingToday});
    if (stats.endingSoon > 0) alertSub = t('dashboard.alert.moreSoon', {count: stats.endingSoon});
  } else if (stats.endingSoon > 0) {
    alertTitle = t('dashboard.alert.soon', {count: stats.endingSoon});
  }

  const bars: Bar[] = dashboard.series.map(point => ({
    key: point.monthStart,
    label: formatMonthShort(point.monthStart),
    valueLabel: formatCompactRupees(point.amount),
    value: point.amount,
    a11yLabel: t('dashboard.chartBarA11y', {month: formatMonthYear(point.monthStart), amount: formatRupees(point.amount)}),
  }));

  let body;
  if (dashboard.status === 'error') {
    body = <StateView kind="error" title={t('dashboard.loadError')} onRetry={() => void dashboard.retry()} />;
  } else if (dashboard.status === 'loading') {
    body = <StateView kind="loading" />;
  } else {
    body = (
      <ScrollView contentContainerStyle={styles.content}>
        <View style={styles.header}>
          <Pressable
            style={styles.headerText}
            onPress={() => navigation.navigate('Settings')}
            accessibilityRole="button"
            accessibilityHint={t('gymSettings.editHint')}>
            <Text style={styles.date}>{formatWeekdayDate(dashboard.today)}</Text>
            <Text style={styles.gymName} accessibilityRole="header" numberOfLines={1}>
              {dashboard.gymName ?? t('app.name')}
            </Text>
          </Pressable>
          <Pressable
            style={styles.bell}
            onPress={() => openMembers('expiring')}
            accessibilityRole="button"
            accessibilityLabel={t(endingAny ? 'dashboard.bellA11yAlert' : 'dashboard.bellA11y')}>
            <Icon name="bell" />
            {endingAny ? <View style={styles.bellDot} /> : null}
          </Pressable>
        </View>

        <View style={styles.active}>
          <View style={styles.activeTop}>
            <View>
              <Text style={styles.activeLabel}>{t('dashboard.activeMembers')}</Text>
              <Text style={styles.activeCount}>{stats.active.total}</Text>
            </View>
            {stats.newJoins > 0 ? <Text style={styles.joinsPill}>{t('dashboard.joinsThisMonth', {count: stats.newJoins})}</Text> : null}
          </View>
          <View style={styles.split}>
            <View style={styles.splitBox}>
              <Text style={styles.splitLabel}>{t('gender.male')}</Text>
              <Text style={styles.splitValue}>{stats.active.male}</Text>
            </View>
            <View style={styles.splitBox}>
              <Text style={styles.splitLabel}>{t('gender.female')}</Text>
              <Text style={styles.splitValue}>{stats.active.female}</Text>
            </View>
          </View>
        </View>

        {endingAny ? (
          <Pressable style={styles.alert} onPress={() => openMembers('expiring')} accessibilityRole="button">
            <View style={styles.alertIcon}>
              <Icon name="clock" color={palette.white} />
            </View>
            <View style={styles.alertText}>
              <Text style={styles.alertTitle}>{alertTitle}</Text>
              {alertSub ? <Text style={styles.alertSub}>{alertSub}</Text> : null}
            </View>
            <Icon name="chevronRight" size={20} color={palette.warningInk} />
          </Pressable>
        ) : null}

        <View style={styles.actions}>
          <Pressable style={styles.primary} onPress={() => navigation.navigate('AddMember')} accessibilityRole="button">
            <Icon name="plus" size={20} color={palette.white} />
            <Text style={styles.primaryLabel}>{t('dashboard.addMember')}</Text>
          </Pressable>
          <Pressable style={styles.secondary} onPress={() => navigation.navigate('Accounts', {addExpense: true})} accessibilityRole="button">
            <Icon name="minus" size={20} />
            <Text style={styles.secondaryLabel}>{t('dashboard.addExpense')}</Text>
          </Pressable>
        </View>

        <View style={styles.tiles}>
          <View style={styles.tile}>
            <Text style={styles.tileLabel}>{t('dashboard.collection', {month})}</Text>
            <Text style={styles.tileValue}>{formatRupees(dashboard.thisMonthCollection)}</Text>
          </View>
          <Pressable style={styles.tile} onPress={() => openMembers('dues')} accessibilityRole="button">
            <Text style={styles.tileLabel}>{t('dashboard.pendingDues')}</Text>
            <Text style={[styles.tileValue, !!stats.pendingDues && styles.tileDue]}>{formatRupees(stats.pendingDues)}</Text>
          </Pressable>
          <View style={styles.tile}>
            <Text style={styles.tileLabel}>{t('dashboard.newJoins', {month})}</Text>
            <Text style={styles.tileValue}>{stats.newJoins}</Text>
          </View>
          <Pressable style={styles.tile} onPress={() => openMembers('expired')} accessibilityRole="button">
            <Text style={styles.tileLabel}>{t('dashboard.expiredNotRenewed')}</Text>
            <Text style={[styles.tileValue, !!stats.expiredNotRenewed && styles.tileDanger]}>{stats.expiredNotRenewed}</Text>
          </Pressable>
        </View>

        <View style={styles.card}>
          <View style={styles.cardHeader}>
            <Text style={styles.cardTitle} accessibilityRole="header">
              {t('dashboard.expiringSoon')}
            </Text>
            {stats.expiring.length > 0 ? (
              <Pressable style={styles.seeAll} onPress={() => openMembers('expiring')} accessibilityRole="link">
                <Text style={styles.seeAllLabel}>{t('dashboard.seeAll')}</Text>
              </Pressable>
            ) : null}
          </View>
          {dashboard.expiringPreview.length === 0 ? <Text style={styles.empty}>{t('dashboard.noneExpiring')}</Text> : null}
          {dashboard.expiringPreview.map(member => {
            const ends = statusText(member.status, member.endDate, member.daysLeft, dashboard.today);
            return (
              <View key={member.id} style={styles.row}>
                <Pressable
                  style={styles.rowMain}
                  onPress={() => navigation.navigate('MemberDetail', {memberId: member.id})}
                  accessibilityRole="button"
                  accessibilityLabel={t('members.rowA11y', {name: member.name, status: ends})}>
                  <View style={styles.avatar}>
                    <Text style={styles.avatarText}>{initials(member.name)}</Text>
                  </View>
                  <View style={styles.rowText}>
                    <Text style={styles.rowName}>{member.name}</Text>
                    <Text style={styles.rowSub}>
                      {t('dashboard.expiringRow', {package: packageLabel(t, member), ends})}
                    </Text>
                  </View>
                </Pressable>
                <Pressable
                  style={styles.whatsApp}
                  onPress={() => dashboard.sendReminder(member)}
                  accessibilityRole="button"
                  accessibilityLabel={t('dashboard.reminderA11y', {name: member.name})}>
                  <Icon name="whatsapp" size={20} color={palette.success} />
                </Pressable>
              </View>
            );
          })}
        </View>

        <View style={styles.card}>
          <Text style={styles.chartTitle} accessibilityRole="header">
            {t('dashboard.chartTitle')}
          </Text>
          <BarChart bars={bars} />
        </View>
      </ScrollView>
    );
  }

  return (
    <SafeAreaView style={styles.safe} edges={['top', 'left', 'right']}>
      {body}
    </SafeAreaView>
  );
}
