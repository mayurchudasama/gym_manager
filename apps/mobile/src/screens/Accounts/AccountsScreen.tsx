import type {BottomTabNavigationProp} from '@react-navigation/bottom-tabs';
import {useNavigation, useRoute, type CompositeNavigationProp, type RouteProp} from '@react-navigation/native';
import type {NativeStackNavigationProp} from '@react-navigation/native-stack';
import {useEffect, useState} from 'react';
import {Pressable, ScrollView, Text, View} from 'react-native';
import {SafeAreaView} from 'react-native-safe-area-context';
import {useTranslation} from 'react-i18next';

import {Icon} from '../../components/Icon';
import {SegmentedControl} from '../../components/SegmentedControl';
import {StateView} from '../../components/StateView';
import {palette} from '../../design-system/theme/tokens';
import {CATEGORY_BADGES, type Expense} from '@gym/domain/accounts';
import {formatMonthYear, formatShortDate, type ISODate} from '@gym/domain/dates';
import {initials} from '@gym/domain/members';
import {formatRupees} from '@gym/domain/money';
import {packageLabel} from '@gym/domain/packages';
import {useAccounts} from '../../hooks/useAccounts';
import {useDocuments} from '../../hooks/useDocuments';
import type {RootStackParamList, TabParamList} from '../../navigation/types';
import {ExpenseSheet} from './ExpenseSheet';
import {styles} from './styles';

type Navigation = CompositeNavigationProp<
  BottomTabNavigationProp<TabParamList, 'Accounts'>,
  NativeStackNavigationProp<RootStackParamList>
>;
type Tab = 'income' | 'expenses';
type Sheet = {expense: Expense | null} | null;

export function AccountsScreen() {
  const {t} = useTranslation();
  const navigation = useNavigation<Navigation>();
  const addRequested = useRoute<RouteProp<TabParamList, 'Accounts'>>().params?.addExpense;
  const accounts = useAccounts();
  const documents = useDocuments();
  const [tab, setTab] = useState<Tab>('expenses');
  const [sheet, setSheet] = useState<Sheet>(null);
  const {summary} = accounts;

  // "Add expense" on the dashboard opens the form here; clear the request once used.
  useEffect(() => {
    if (!addRequested) return;
    setSheet({expense: null});
    navigation.setParams({addExpense: undefined});
  }, [addRequested, navigation]);

  const handleSaved = (date: ISODate) => {
    setSheet(null);
    setTab('expenses');
    accounts.showMonthOf(date);
  };

  let body;
  if (accounts.failed) {
    body = <StateView kind="error" title={t('accounts.loadError')} onRetry={() => void accounts.retry()} />;
  } else if (!summary) {
    body = <StateView kind="loading" />;
  } else {
    const loss = summary.profit < 0;
    body = (
      <>
        <View style={styles.summary}>
          <View>
            <Text style={styles.summaryLabel}>
              {accounts.isCurrentMonth
                ? t('accounts.profitThisMonth')
                : t('accounts.profitMonth', {month: formatMonthYear(accounts.month)})}
            </Text>
            <Text style={[styles.profit, loss && styles.profitNegative]} numberOfLines={1} adjustsFontSizeToFit>
              {formatRupees(summary.profit)}
            </Text>
          </View>
          <View style={styles.split}>
            <View style={styles.splitBox}>
              <Text style={styles.splitLabel}>{t('accounts.collection')}</Text>
              <Text style={styles.splitValue}>{formatRupees(summary.collection)}</Text>
            </View>
            <View style={styles.splitBox}>
              <Text style={styles.splitLabel}>{t('accounts.expensesTotal')}</Text>
              <Text style={styles.splitValue}>{formatRupees(summary.expenses)}</Text>
            </View>
          </View>
          <View style={styles.modes}>
            <Text style={styles.summaryLabel}>{t('accounts.cash', {amount: formatRupees(summary.cash)})}</Text>
            <Text style={styles.summaryLabel}>{t('accounts.upi', {amount: formatRupees(summary.upi)})}</Text>
            {accounts.isCurrentMonth ? (
              <Text style={styles.summaryLabel}>{t('accounts.due', {amount: formatRupees(accounts.pendingDues)})}</Text>
            ) : null}
          </View>
        </View>

        <SegmentedControl<Tab>
          options={[
            {value: 'income', label: t('accounts.incomeTab')},
            {value: 'expenses', label: t('accounts.expensesTab')},
          ]}
          value={tab}
          onChange={setTab}
          accessibilityLabel={t('accounts.tabsA11y')}
        />

        <View style={styles.list}>
          {tab === 'income' && accounts.income.length === 0 ? <Text style={styles.empty}>{t('accounts.noIncome')}</Text> : null}
          {tab === 'expenses' && accounts.expenses.length === 0 ? (
            <Text style={styles.empty}>{t('accounts.noExpenses')}</Text>
          ) : null}
          {tab === 'income'
            ? accounts.income.map((row, index) => (
                <Pressable
                  key={row.id}
                  style={[styles.row, index ? styles.rowBorder : null]}
                  onPress={() => navigation.navigate('MemberDetail', {memberId: row.memberId})}
                  accessibilityRole="button">
                  <View style={styles.badge}>
                    <Text style={styles.badgeText}>{initials(row.memberName)}</Text>
                  </View>
                  <View style={styles.rowText}>
                    <Text style={styles.rowTitle}>{row.memberName}</Text>
                    <Text style={styles.rowSub}>
                      {t('accounts.incomeRow', {
                        package: packageLabel(t, row),
                        date: formatShortDate(row.paidOn, row.paidOn),
                        mode: t(`accounts.modes.${row.mode}`),
                      })}
                    </Text>
                  </View>
                  <Text style={styles.amountIn}>{t('accounts.in', {amount: formatRupees(row.amount)})}</Text>
                </Pressable>
              ))
            : accounts.expenses.map((row, index) => (
                <Pressable
                  key={row.id}
                  style={[styles.row, index ? styles.rowBorder : null]}
                  onPress={() => setSheet({expense: row})}
                  accessibilityRole="button"
                  accessibilityHint={t('accounts.editHint')}>
                  <View style={styles.badge}>
                    <Text style={styles.badgeText}>{CATEGORY_BADGES[row.category]}</Text>
                  </View>
                  <View style={styles.rowText}>
                    <Text style={styles.rowTitle}>{row.title || t(`accounts.categories.${row.category}`)}</Text>
                    <Text style={styles.rowSub}>
                      {t('accounts.expenseRow', {
                        date: formatShortDate(row.spentOn, row.spentOn),
                        mode: t(`accounts.modes.${row.mode}`),
                      })}
                    </Text>
                  </View>
                  <Text style={styles.amountOut}>{t('accounts.out', {amount: formatRupees(row.amount)})}</Text>
                </Pressable>
              ))}
        </View>

        <View style={styles.buttons}>
          <Pressable style={styles.add} onPress={() => setSheet({expense: null})} accessibilityRole="button">
            <Icon name="plus" size={18} color={palette.white} />
            <Text style={styles.addLabel}>{t('accounts.addExpense')}</Text>
          </Pressable>
          <Pressable
            style={styles.export}
            onPress={() =>
              documents.exportReport({month: accounts.month, summary, income: accounts.income, expenses: accounts.expenses})
            }
            disabled={documents.busy}
            accessibilityRole="button">
            <Icon name="download" size={18} />
            <Text style={styles.exportLabel}>{t('accounts.export')}</Text>
          </Pressable>
        </View>
      </>
    );
  }

  return (
    <SafeAreaView style={styles.safe} edges={['top', 'left', 'right']}>
      <ScrollView contentContainerStyle={styles.content}>
        <View style={styles.header}>
          <Text style={styles.title} accessibilityRole="header" numberOfLines={1}>
            {t('accounts.title')}
          </Text>
          <View style={styles.stepper}>
            <Pressable
              style={styles.step}
              onPress={accounts.previousMonth}
              accessibilityRole="button"
              accessibilityLabel={t('accounts.previousMonth')}>
              <Icon name="chevronLeft" size={16} />
            </Pressable>
            <Text style={styles.month}>{formatMonthYear(accounts.month)}</Text>
            <Pressable
              style={[styles.step, accounts.isCurrentMonth && styles.stepDisabled]}
              onPress={accounts.nextMonth}
              disabled={accounts.isCurrentMonth}
              accessibilityRole="button"
              accessibilityState={{disabled: accounts.isCurrentMonth}}
              accessibilityLabel={t('accounts.nextMonth')}>
              <Icon name="chevronRight" size={16} />
            </Pressable>
          </View>
        </View>
        {body}
      </ScrollView>
      {sheet ? <ExpenseSheet expense={sheet.expense} onClose={() => setSheet(null)} onSaved={handleSaved} /> : null}
    </SafeAreaView>
  );
}
