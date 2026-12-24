import type {NavigatorScreenParams} from '@react-navigation/native';

import type {MemberFilter} from '@gym/domain/members';

export type TabParamList = {
  Home: undefined;
  /** `filter` opens the list on that chip (from the dashboard); it is cleared once applied. */
  Members: {filter?: MemberFilter} | undefined;
  /** `addExpense` opens the expense form (from the dashboard); it is cleared once applied. */
  Accounts: {addExpense?: boolean} | undefined;
  Packages: undefined;
};

export type RootStackParamList = {
  Tabs: NavigatorScreenParams<TabParamList>;
  FeeHistory: undefined;
  AddMember: undefined;
  MemberDetail: {memberId: number};
  Renew: {memberId: number};
  Settings: undefined;
};
