import AsyncStorage from '@react-native-async-storage/async-storage';

import {getDatabase} from '../../../../test/gymDatabase';
import {addDaysISO, today} from '@gym/domain/dates';
import {useMembersStore} from '../../../store/members.store';
import {forgetScheduled, saveReminderTime, summaryText, syncDailySummaries} from '../dailySummary';

type Pending = {notification: {id: string; body: string}; trigger: {timestamp: number}};
const {__state: phone} = jest.requireMock('react-native-notify-kit') as {
  __state: {status: number; afterAsk: number; asked: number; pending: Map<string, Pending>};
};

const addMember = (mobile: string) =>
  useMembersStore.getState().add({
    name: 'Kiran',
    mobile,
    address: null,
    gender: 'M',
    packageId: 1,
    // Ends about 10 days from now, so all four reminder days are in the window.
    startDate: addDaysISO(today(), -20),
    paidNow: 600,
    mode: 'cash',
    today: today(),
  });

beforeEach(async () => {
  Object.assign(phone, {status: 1, afterAsk: 1, asked: 0});
  phone.pending.clear();
  forgetScheduled();
  const db = await getDatabase();
  for (const table of ['payments', 'memberships', 'members']) await db.execute(`DELETE FROM ${table}`);
  await AsyncStorage.clear();
  useMembersStore.setState({status: 'idle', items: []});
});

describe('syncDailySummaries', () => {
  it('does not touch existing reminders before the members list has loaded', async () => {
    phone.pending.set('old', {} as Pending);
    await syncDailySummaries();
    expect([...phone.pending.keys()]).toEqual(['old']);
  });

  it('schedules one summary per day and replaces them after a renewal', async () => {
    const id = await addMember('9825000001');
    phone.pending.set('stale', {} as Pending);
    await syncDailySummaries();
    expect(phone.pending.size).toBe(4);
    expect(phone.pending.has('stale')).toBe(false);
    expect([...phone.pending.values()].map(p => p.notification.body)).toContain('1 package ends today');

    await useMembersStore.getState().renew({memberId: id, packageId: 4, received: 0, mode: 'cash', today: today()});
    await syncDailySummaries();
    expect(phone.pending.size).toBe(0);
  });

  it('moves every summary when the time changes', async () => {
    await addMember('9825000001');
    await saveReminderTime('18:30');
    expect(phone.pending.size).toBe(4);
    for (const {trigger} of phone.pending.values()) {
      const at = new Date(trigger.timestamp);
      expect([at.getHours(), at.getMinutes()]).toEqual([18, 30]);
    }
  });

  it('asks for permission once, only when there is a member', async () => {
    Object.assign(phone, {status: -1, afterAsk: 0});
    await useMembersStore.getState().load();
    await syncDailySummaries();
    expect(phone.asked).toBe(0);
    await addMember('9825000001');
    await syncDailySummaries();
    await syncDailySummaries();
    expect(phone.asked).toBe(1);
    expect(phone.pending.size).toBe(0);
    // Turned on later in the phone's settings.
    phone.status = 1;
    await syncDailySummaries();
    expect(phone.pending.size).toBe(4);
  });

  it('writes the summary text', () => {
    expect(summaryText({endingToday: 3, endingSoon: 5})).toBe('3 packages end today · 5 more in the next 3 days');
    expect(summaryText({endingToday: 0, endingSoon: 2})).toBe('2 packages end in the next 3 days');
  });
});
