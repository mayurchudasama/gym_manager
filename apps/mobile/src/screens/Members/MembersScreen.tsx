import type {BottomTabNavigationProp} from '@react-navigation/bottom-tabs';
import {useNavigation, useRoute, type CompositeNavigationProp, type RouteProp} from '@react-navigation/native';
import type {NativeStackNavigationProp} from '@react-navigation/native-stack';
import {useCallback} from 'react';
import {FlatList, Pressable, ScrollView, Text, TextInput, View} from 'react-native';
import {SafeAreaView} from 'react-native-safe-area-context';
import {useTranslation} from 'react-i18next';

import {Chip} from '../../components/Chip';
import {Icon} from '../../components/Icon';
import {StateView} from '../../components/StateView';
import {StatusPill} from '../../components/StatusPill';
import {palette} from '../../design-system/theme/tokens';
import {formatMobile, initials, type MemberSummary} from '@gym/domain/members';
import {formatRupees} from '@gym/domain/money';
import {packageShortLabel} from '@gym/domain/packages';
import {MEMBER_FILTERS, useMembersList} from '../../hooks/useMembersList';
import {useMemberStatusText} from '../../hooks/useMemberStatusText';
import type {RootStackParamList, TabParamList} from '../../navigation/types';
import {styles} from './styles';

export function MembersScreen() {
  const {t} = useTranslation();
  const navigation =
    useNavigation<
      CompositeNavigationProp<BottomTabNavigationProp<TabParamList, 'Members'>, NativeStackNavigationProp<RootStackParamList>>
    >();
  const route = useRoute<RouteProp<TabParamList, 'Members'>>();
  const clearRequest = useCallback(() => navigation.setParams({filter: undefined}), [navigation]);
  const list = useMembersList(route.params?.filter, clearRequest);
  const statusText = useMemberStatusText();

  const renderMember = ({item}: {item: MemberSummary}) => {
    const status = statusText(item.status, item.endDate, item.daysLeft, list.today, item.frozenUntil);
    const due = formatRupees(item.due);
    return (
      <Pressable
        onPress={() => navigation.navigate('MemberDetail', {memberId: item.id})}
        accessibilityRole="button"
        accessibilityLabel={
          item.due > 0
            ? t('members.rowDueA11y', {name: item.name, status, amount: due})
            : t('members.rowA11y', {name: item.name, status})
        }
        style={({pressed}) => [styles.row, pressed && styles.rowPressed]}>
        <View style={styles.avatar}>
          <Text style={styles.avatarText}>{initials(item.name)}</Text>
        </View>
        <View style={styles.rowText}>
          <Text style={styles.name} numberOfLines={1}>
            {item.name}
          </Text>
          <Text style={styles.meta} numberOfLines={1}>
            {t('members.rowMeta', {
              gender: t(item.gender === 'M' ? 'gender.maleShort' : 'gender.femaleShort'),
              package: packageShortLabel(t, item),
              mobile: formatMobile(item.mobile),
            })}
          </Text>
        </View>
        <View style={styles.rowEnd}>
          <StatusPill status={item.status} label={status} />
          {item.due > 0 ? <Text style={styles.due}>{t('members.due', {amount: due})}</Text> : null}
        </View>
      </Pressable>
    );
  };

  const header = (
    <View style={styles.top}>
      <View style={styles.header}>
        <Text style={styles.title} accessibilityRole="header">
          {t('members.title')}
        </Text>
        <Pressable
          style={styles.add}
          onPress={() => navigation.navigate('AddMember')}
          accessibilityRole="button"
          accessibilityLabel={t('members.addA11y')}>
          <Icon name="plus" size={20} color={palette.white} />
        </Pressable>
      </View>
      <View style={styles.search}>
        <Icon name="search" size={18} color={palette.muted} />
        <TextInput
          style={styles.searchInput}
          value={list.query}
          onChangeText={list.setQuery}
          placeholder={t('members.searchPlaceholder')}
          placeholderTextColor={palette.navInactive}
          accessibilityLabel={t('members.searchA11y')}
          autoCorrect={false}
          clearButtonMode="while-editing"
          returnKeyType="search"
        />
      </View>
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.chips}
        accessibilityLabel={t('members.filterA11y')}>
        {MEMBER_FILTERS.map(filter => (
          <Chip
            key={filter}
            label={t(`members.filters.${filter}`, {count: list.counts[filter]})}
            selected={list.filter === filter}
            onPress={() => list.setFilter(filter)}
          />
        ))}
      </ScrollView>
    </View>
  );

  if (list.status === 'error') {
    return <StateView kind="error" title={t('members.loadError')} onRetry={() => void list.retry()} />;
  }

  return (
    <SafeAreaView style={styles.safe} edges={['top', 'left', 'right']}>
      {header}
      {list.status !== 'ready' ? (
        <StateView kind="loading" />
      ) : (
        <FlatList
          data={list.members}
          keyExtractor={item => String(item.id)}
          renderItem={renderMember}
          contentContainerStyle={styles.list}
          keyboardShouldPersistTaps="handled"
          keyboardDismissMode="on-drag"
          ListEmptyComponent={
            <View style={styles.empty}>
              <Text style={styles.emptyText}>{t(list.hasAnyMembers ? 'members.emptyNoMatch' : 'members.emptyNone')}</Text>
            </View>
          }
        />
      )}
    </SafeAreaView>
  );
}
