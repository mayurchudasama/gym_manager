import {useNavigation} from '@react-navigation/native';
import type {NativeStackNavigationProp} from '@react-navigation/native-stack';
import {Pressable, ScrollView, Text, View} from 'react-native';
import {SafeAreaView} from 'react-native-safe-area-context';
import {useTranslation} from 'react-i18next';

import {Icon} from '../../components/Icon';
import {StateView} from '../../components/StateView';
import {palette} from '../../design-system/theme/tokens';
import {formatDisplayDate} from '@gym/domain/dates';
import {GENDERS, type Gender} from '@gym/domain/fees';
import {formatRupees} from '@gym/domain/money';
import {packageLabel} from '@gym/domain/packages';
import {usePackages, type PackageRow} from '../../hooks/usePackages';
import type {RootStackParamList} from '../../navigation/types';
import {FeeEditSheet} from './FeeEditSheet';
import {PackageSheet} from './PackageSheet';
import {styles} from './styles';

export function PackagesScreen() {
  const {t} = useTranslation();
  const navigation = useNavigation<NativeStackNavigationProp<RootStackParamList>>();
  const list = usePackages();

  if (list.status === 'error') {
    return <StateView kind="error" title={t('fees.loadError')} onRetry={() => void list.retry()} />;
  }
  if (list.status !== 'ready') return <StateView kind="loading" />;

  const renderFee = (row: PackageRow, gender: Gender) => {
    const fee = row.fees[gender];
    if (!fee) return null;
    const genderLabel = t(gender === 'M' ? 'gender.male' : 'gender.female');
    const price = formatRupees(fee.amount);
    return (
      <Pressable
        key={gender}
        onPress={() => list.openFee(row.id, gender)}
        accessibilityRole="button"
        accessibilityLabel={t('packages.feeA11y', {package: packageLabel(t, row), gender: genderLabel, amount: price})}
        style={({pressed}) => [styles.fee, pressed && styles.pressed]}>
        <Text style={styles.feeGender}>{genderLabel}</Text>
        <Text style={styles.feePrice}>{price}</Text>
        <Text style={styles.feeMeta}>{t('members.add.perMonth', {amount: formatRupees(fee.perMonth)})}</Text>
        <Text style={styles.feeMeta}>{t('packages.since', {date: formatDisplayDate(fee.since)})}</Text>
        {fee.upcoming ? (
          <Text style={styles.feeUpcoming}>
            {t('fees.upcoming', {amount: formatRupees(fee.upcoming.amount), date: formatDisplayDate(fee.upcoming.from)})}
          </Text>
        ) : null}
      </Pressable>
    );
  };

  return (
    <SafeAreaView style={styles.safe} edges={['top', 'left', 'right']}>
      <ScrollView contentContainerStyle={styles.content}>
        <View style={styles.header}>
          <View style={styles.titles}>
            <Text style={styles.title} accessibilityRole="header">
              {t('packages.title')}
            </Text>
            <Text style={styles.subtitle}>{t('packages.subtitle')}</Text>
          </View>
          <Pressable style={styles.add} onPress={list.openAdd} accessibilityRole="button" accessibilityLabel={t('packages.addTitle')}>
            <Icon name="plus" size={20} color={palette.white} />
          </Pressable>
        </View>

        {list.rows.map(row => {
          const label = packageLabel(t, row);
          return (
            <View key={row.id} style={styles.card}>
              <View style={styles.cardHead}>
                <Text style={styles.cardTitle}>{label}</Text>
                <Pressable
                  style={styles.edit}
                  onPress={() => list.openEdit(row.id)}
                  accessibilityRole="button"
                  accessibilityLabel={t('packages.editA11y', {package: label})}>
                  <Icon name="pencil" size={18} color={palette.muted} />
                </Pressable>
              </View>
              <View style={styles.fees}>{GENDERS.map(gender => renderFee(row, gender))}</View>
            </View>
          );
        })}

        <View style={styles.info}>
          <View style={styles.infoIcon}>
            <Icon name="lock" size={20} color={palette.limeIcon} />
          </View>
          <Text style={styles.infoText}>{t('fees.lockInfo')}</Text>
        </View>

        <Pressable style={styles.link} onPress={() => navigation.navigate('FeeHistory')} accessibilityRole="link">
          <View style={styles.linkLeft}>
            <Icon name="history" size={20} />
            <Text style={styles.linkLabel}>{t('fees.historyLink')}</Text>
          </View>
          <Icon name="chevronRight" size={18} />
        </Pressable>
      </ScrollView>

      {list.adding ? <PackageSheet row={null} onClose={list.closeSheet} /> : null}
      {list.editingRow ? <PackageSheet row={list.editingRow} onClose={list.closeSheet} /> : null}
      {list.editingFee ? <FeeEditSheet {...list.editingFee} onClose={list.closeSheet} /> : null}
    </SafeAreaView>
  );
}
