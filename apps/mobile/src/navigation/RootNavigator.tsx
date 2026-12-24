import BootSplash from 'react-native-bootsplash';
import {DefaultTheme, NavigationContainer, type Theme} from '@react-navigation/native';
import {createNativeStackNavigator} from '@react-navigation/native-stack';

import {palette} from '../design-system/theme/tokens';
import {AddMemberScreen} from '../screens/AddMember/AddMemberScreen';
import {FeeHistoryScreen} from '../screens/FeeHistory/FeeHistoryScreen';
import {MemberDetailScreen} from '../screens/MemberDetail/MemberDetailScreen';
import {RenewScreen} from '../screens/Renew/RenewScreen';
import {SettingsScreen} from '../screens/Settings/SettingsScreen';
import {TabNavigator} from './TabNavigator';
import type {RootStackParamList} from './types';

export type {RootStackParamList} from './types';

const Stack = createNativeStackNavigator<RootStackParamList>();

const theme: Theme = {
  ...DefaultTheme,
  colors: {...DefaultTheme.colors, background: palette.ground, card: palette.card, text: palette.ink, border: palette.navBorder, primary: palette.ink},
};

export function RootNavigator() {
  return (
    <NavigationContainer theme={theme} onReady={() => BootSplash.hide({fade: true})}>
      <Stack.Navigator screenOptions={{headerShown: false}}>
        <Stack.Screen name="Tabs" component={TabNavigator} />
        <Stack.Screen name="FeeHistory" component={FeeHistoryScreen} />
        <Stack.Screen name="AddMember" component={AddMemberScreen} />
        <Stack.Screen name="MemberDetail" component={MemberDetailScreen} />
        <Stack.Screen name="Renew" component={RenewScreen} />
        <Stack.Screen name="Settings" component={SettingsScreen} />
      </Stack.Navigator>
    </NavigationContainer>
  );
}
