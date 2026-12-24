import {act, fireEvent, render, screen, waitFor} from '@testing-library/react-native';
import {Linking} from 'react-native';

import {App} from '../../app/App';
import {getDatabase} from '../../../test/gymDatabase';
import {createMember} from '../../../../server/src/gym/repositories/membersRepository.ts';
import type {NewMemberInput} from '@gym/domain/gymCalls';
import {addDaysISO, formatDisplayDate, formatMonthShort, membershipEndDate, today, type ISODate} from '@gym/domain/dates';
import '../../localization/i18n';
import '../../../test/signedIn';
import {useSessionStore} from '../../store/session.store';

jest.setTimeout(30000);

/** A start date whose 1-month package ends exactly on `end`. */
function startForEnd(end: ISODate): ISODate {
  for (let back = 26; back <= 32; back++) {
    const start = addDaysISO(end, -back);
    if (membershipEndDate(start, 1) === end) return start;
  }
  throw new Error(`No 1-month start ends on ${end}`);
}

const base: Omit<NewMemberInput, 'name' | 'mobile' | 'startDate' | 'paidNow'> = {
  address: null,
  gender: 'M',
  packageId: 1,
  mode: 'cash',
  today: today(),
};

describe('Dashboard', () => {
  let openURL: jest.SpyInstance;
  beforeEach(() => {
    openURL = jest.spyOn(Linking, 'openURL').mockResolvedValue(true);
  });
  afterEach(() => jest.restoreAllMocks());

  it('shows counts, the ending-today alert and expiring list, and links to filtered members', async () => {
    const date = today();
    const db = await getDatabase();
    // Ends today, ₹100 due.
    await createMember(db, {...base, name: 'Kiran Solanki', mobile: '9825012345', startDate: startForEnd(date), paidNow: 500});
    // Ends in 2 days, female.
    await createMember(db, {
      ...base,
      name: 'Pooja Joshi',
      mobile: '9909945678',
      gender: 'F',
      startDate: startForEnd(addDaysISO(date, 2)),
      paidNow: 700,
    });
    // Starts today: active, a new join this month.
    await createMember(db, {...base, name: 'Jay Parmar', mobile: '9876543210', startDate: date, paidNow: 600});

    render(<App />);

    expect(await screen.findByText('Active members', {}, {timeout: 5000})).toBeTruthy();
    // The gym name comes from the server account (set by the admin in the CMS).
    expect(screen.getByText('Test Gym')).toBeTruthy();
    expect(screen.getByText('3')).toBeTruthy();
    expect(screen.getByText('1 package ends today')).toBeTruthy();
    expect(screen.getByText('1 more in the next 3 days')).toBeTruthy();
    expect(screen.getByText('₹100')).toBeTruthy(); // pending dues
    expect(screen.getByText(`Collection (${formatMonthShort(date)})`)).toBeTruthy();
    expect(screen.getByText('Expired, not renewed')).toBeTruthy();

    // Expiring soon: nearest first, WhatsApp reminder with the SPEC §4 text.
    expect(screen.getByText('1 month · Ends today')).toBeTruthy();
    expect(screen.getByText('Pooja Joshi')).toBeTruthy();
    expect(screen.queryByText('Jay Parmar')).toBeNull();
    fireEvent.press(screen.getByLabelText('Send WhatsApp reminder to Kiran Solanki'));
    const url = String(openURL.mock.calls[0][0]);
    expect(url.startsWith('https://wa.me/919825012345?text=')).toBe(true);
    expect(decodeURIComponent(url.split('?text=')[1])).toBe(
      `Namaste Kiran Solanki, your 1 month package ends on ${formatDisplayDate(date)}. Please contact the gym to renew.\n— Test Gym`,
    );

    // Settings no longer has a gym name field; the reminder time is still saved there.
    fireEvent.press(screen.getByText('Test Gym'));
    expect(await screen.findByLabelText('Morning summary time, 8:00 AM')).toBeTruthy();
    expect(screen.queryByLabelText('Gym name')).toBeNull();
    expect(screen.queryByText('Turn on notifications')).toBeNull();
    await waitFor(() => expect(screen.getByRole('button', {name: 'Save'}).props.accessibilityState).toMatchObject({disabled: false}));
    fireEvent.press(screen.getByText('Save'));
    expect(await screen.findByText('Test Gym')).toBeTruthy();

    // Renamed in the CMS: the next refresh shows the new name and signs reminders with it.
    require('../../services/auth/authApi').__state.impl.me = async () => ({
      owner: {id: 1, name: 'Test Owner', username: 'test'},
      gym: {id: 1, name: 'Champion Gym'},
    });
    await act(() => useSessionStore.getState().refreshAccount());
    expect(await screen.findByText('Champion Gym')).toBeTruthy();
    fireEvent.press(screen.getByLabelText('Send WhatsApp reminder to Pooja Joshi'));
    expect(decodeURIComponent(String(openURL.mock.calls[1][0]))).toContain('\n— Champion Gym');

    // "See all" opens Members on the Expiring chip.
    fireEvent.press(screen.getByText('See all'));
    expect(await screen.findByText('Expiring 2')).toBeTruthy();
    await waitFor(() => expect(screen.getByRole('button', {name: 'Expiring 2'}).props.accessibilityState).toMatchObject({selected: true}));
    expect(screen.getByText('Kiran Solanki')).toBeTruthy();
    expect(screen.getByText('Pooja Joshi')).toBeTruthy();
    expect(screen.queryByText('Jay Parmar')).toBeNull();

    screen.unmount();
  });
});
