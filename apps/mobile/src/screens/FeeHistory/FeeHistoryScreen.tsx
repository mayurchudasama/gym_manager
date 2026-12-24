import {useNavigation} from '@react-navigation/native';
import {ScrollView, Text, View} from 'react-native';
import {SafeAreaView} from 'react-native-safe-area-context';
import {useTranslation} from 'react-i18next';

import {Chip} from '../../components/Chip';
import {Icon} from '../../components/Icon';
import {ScreenHeader} from '../../components/ScreenHeader';
import {StateView} from '../../components/StateView';
import {palette} from '../../design-system/theme/tokens';
import {formatDisplayDate} from '@gym/domain/dates';
import type {FeeChangeGroup} from '@gym/domain/fees';
import {formatRupees} from '@gym/domain/money';
import {packageLabel} from '@gym/domain/packages';
import {useFeeHistory, type FeeHistoryFilter} from '../../hooks/useFeeHistory';
import {styles} from './styles';

function groupReasons(group: FeeChangeGroup): string | null {
  const reasons = [...new Set(group.changes.map(change => change.rate.reason).filter((r): r is string => Boolean(r)))];
  return reasons.length ? reasons.join(', ') : null;
}

export function FeeHistoryScreen() {
  const {t} = useTranslation();
  const navigation = useNavigation();
  const history = useFeeHistory();

  const filters: {value: FeeHistoryFilter; label: string}[] = [
    {value: 'all', label: t('feeHistory.filterAll')},
    {value: 'M', label: t('gender.male')},
    {value: 'F', label: t('gender.female')},
  ];

  return (
    <SafeAreaView style={styles.safe} edges={['top', 'left', 'right', 'bottom']}>
      <ScreenHeader title={t('feeHistory.title')} onBack={navigation.goBack} />
      {history.status === 'error' ? (
        <StateView kind="error" title={t('fees.loadError')} onRetry={() => void history.retry()} />
      ) : history.status !== 'ready' ? (
        <StateView kind="loading" />
      ) : (
        <ScrollView contentContainerStyle={styles.content}>
          <View style={styles.chips} accessibilityRole="radiogroup" accessibilityLabel={t('feeHistory.filterA11y')}>
            {filters.map(filter => (
              <Chip
                key={filter.value}
                label={filter.label}
                selected={history.filter === filter.value}
                onPress={() => history.setFilter(filter.value)}
              />
            ))}
          </View>

          {history.groups.length === 0 ? (
            <View style={styles.empty}>
              <Text style={styles.emptyText}>{t('feeHistory.empty')}</Text>
            </View>
          ) : (
            history.groups.map(group => {
              const reason = groupReasons(group);
              return (
                <View key={group.effectiveFrom} style={styles.group}>
                  <Text style={styles.groupTitle} accessibilityRole="header">
                    {t('feeHistory.effective', {date: formatDisplayDate(group.effectiveFrom)})}
                  </Text>
                  <View style={styles.card}>
                    {group.changes.map((change, index) => {
                      const male = change.rate.gender === 'M';
                      const label = packageLabel(t, change.rate);
                      const from = formatRupees(change.previousAmount);
                      const to = formatRupees(change.rate.amount);
                      return (
                        <View
                          key={change.rate.id}
                          style={[styles.row, index > 0 && styles.rowDivider]}
                          accessible
                          accessibilityLabel={t('feeHistory.changeA11y', {
                            gender: t(male ? 'gender.male' : 'gender.female'),
                            package: label,
                            from,
                            to,
                          })}>
                          <View style={[styles.tag, male ? styles.tagMale : styles.tagFemale]}>
                            <Text style={[styles.tagText, male ? styles.tagTextMale : styles.tagTextFemale]}>
                              {t(male ? 'gender.maleShort' : 'gender.femaleShort')}
                            </Text>
                          </View>
                          <Text style={styles.pkg}>{label}</Text>
                          <Text style={styles.from}>{from}</Text>
                          <Icon name="arrowRight" size={16} color={palette.muted} />
                          <Text style={styles.to}>{to}</Text>
                        </View>
                      );
                    })}
                    <Text style={styles.note}>
                      {reason ? t('feeHistory.noteWithReason', {reason}) : t('feeHistory.noteByOwner')}
                    </Text>
                  </View>
                </View>
              );
            })
          )}

          <Text style={styles.footer}>{t('feeHistory.footer')}</Text>
        </ScrollView>
      )}
    </SafeAreaView>
  );
}
