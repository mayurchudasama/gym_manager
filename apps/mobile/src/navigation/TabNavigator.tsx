import {createBottomTabNavigator} from '@react-navigation/bottom-tabs';
import {StyleSheet} from 'react-native';
import {useTranslation} from 'react-i18next';

import {Icon, type IconName} from '../components/Icon';
import {fonts, palette} from '../design-system/theme/tokens';
import {AccountsScreen} from '../screens/Accounts/AccountsScreen';
import {DashboardScreen} from '../screens/Dashboard/DashboardScreen';
import {MembersScreen} from '../screens/Members/MembersScreen';
import {PackagesScreen} from '../screens/Packages/PackagesScreen';
import type {TabParamList} from './types';

const Tab = createBottomTabNavigator<TabParamList>();

type TabIconProps = {color: string};
const tabIcon = (name: IconName) =>
  function TabIcon({color}: TabIconProps) {
    return <Icon name={name} color={color} />;
  };
const HomeIcon = tabIcon('home');
const MembersIcon = tabIcon('members');
const AccountsIcon = tabIcon('accounts');
const PackagesIcon = tabIcon('packages');

export function TabNavigator() {
  const {t} = useTranslation();
  return (
    <Tab.Navigator
      initialRouteName="Home"
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: palette.ink,
        tabBarInactiveTintColor: palette.navInactive,
        tabBarStyle: styles.bar,
        tabBarLabelStyle: styles.label,
      }}>
      <Tab.Screen name="Home" component={DashboardScreen} options={{title: t('tabs.home'), tabBarIcon: HomeIcon}} />
      <Tab.Screen name="Members" component={MembersScreen} options={{title: t('tabs.members'), tabBarIcon: MembersIcon}} />
      <Tab.Screen name="Accounts" component={AccountsScreen} options={{title: t('tabs.accounts'), tabBarIcon: AccountsIcon}} />
      <Tab.Screen name="Packages" component={PackagesScreen} options={{title: t('tabs.packages'), tabBarIcon: PackagesIcon}} />
    </Tab.Navigator>
  );
}

const styles = StyleSheet.create({
  bar: {backgroundColor: palette.card, borderTopColor: palette.navBorder, borderTopWidth: 1},
  label: {fontFamily: fonts.bodySemi, fontSize: 11},
});
