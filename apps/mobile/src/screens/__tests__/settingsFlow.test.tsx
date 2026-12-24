import {act, fireEvent, render, screen, waitFor} from '@testing-library/react-native';
import {Alert, AppState} from 'react-native';

import {App} from '../../app/App';
import {getDatabase} from '../../../test/gymDatabase';
import {createMember} from '../../../../server/src/gym/repositories/membersRepository.ts';
import {today} from '@gym/domain/dates';
import {LOCK_AFTER_MS} from '../../hooks/useAppLock';
import '../../localization/i18n';
import '../../../test/signedIn';

jest.setTimeout(30000);
const files = jest.requireMock('react-native-blob-util').__state as {files: Map<string, string>; picked: string | null};
const sharing = jest.requireMock('react-native-share').__state as {shared: {url: string}[]; success: boolean};
const lastShared = () => files.files.get(sharing.shared[sharing.shared.length - 1].url.replace('file://', ''));

it('edits a member, shares a receipt and report, backs up, restores and locks with a PIN', async () => {
  let pressed = -1; // which alert button to press; -1 = last
  jest.spyOn(Alert, 'alert').mockImplementation((_t, _m, buttons) => buttons?.[pressed < 0 ? buttons.length - 1 : pressed]?.onPress?.());
  const appState: ((state: string) => void)[] = [];
  jest.spyOn(AppState, 'addEventListener').mockImplementation((_event, listener) => {
    appState.push(listener as (state: string) => void);
    return {remove: () => undefined} as ReturnType<typeof AppState.addEventListener>;
  });
  const goAway = async (ms: number) => {
    const start = Date.now();
    const now = jest.spyOn(Date, 'now');
    now.mockReturnValue(start);
    await act(async () => appState.forEach(listener => listener('background')));
    now.mockReturnValue(start + ms);
    await act(async () => appState.forEach(listener => listener('active')));
    now.mockRestore();
  };

  const date = today();
  await createMember(await getDatabase(), {
    name: 'Kiran Solanki', mobile: '9825012345', address: null, gender: 'M', packageId: 2, startDate: date, paidNow: 1000, mode: 'upi', today: date,
  });
  render(<App />);

  // Receipt and edit on the member.
  await screen.findByText('Active members', {}, {timeout: 5000});
  fireEvent.press(screen.getAllByText('Members')[0]);
  fireEvent.press(await screen.findByText('Kiran Solanki'));
  fireEvent.press(await screen.findByLabelText('Share receipt for ₹1,000'));
  await waitFor(() => expect(sharing.shared).toHaveLength(1));
  expect(sharing.shared[0].url).toMatch(/receipt-R-\d+\.pdf$/);
  expect(lastShared()).toContain('Kiran Solanki');
  fireEvent.press(screen.getByLabelText('Edit member'));
  fireEvent.changeText(await screen.findByLabelText('Full name'), 'Kiran Shah');
  fireEvent.press(screen.getByText('Save changes'));
  expect(await screen.findByText('Kiran Shah')).toBeTruthy();
  fireEvent.press(screen.getByLabelText('Back'));

  // Report as CSV (second alert button).
  fireEvent.press(screen.getAllByText('Accounts')[0]);
  pressed = 1;
  fireEvent.press(await screen.findByText('Export report'));
  await waitFor(() => expect(sharing.shared).toHaveLength(2));
  expect(lastShared()).toContain('"Kiran Shah"');
  pressed = -1;

  // Closing the share sheet does not count as a backup.
  fireEvent.press(screen.getAllByText('Home')[0]);
  fireEvent.press(await screen.findByText('Test Gym'));
  expect(await screen.findByText('No backup yet.')).toBeTruthy();
  sharing.success = false;
  fireEvent.press(screen.getByText('Back up now'));
  await waitFor(() => expect(sharing.shared).toHaveLength(3));
  expect(screen.getByText('No backup yet.')).toBeTruthy();
  sharing.success = true;
  await waitFor(() => fireEvent.press(screen.getByText('Back up now')));
  expect(await screen.findByText(/^Last backup:/)).toBeTruthy();
  const backup = lastShared() ?? '';

  // PIN.
  fireEvent.press(await screen.findByText('Set PIN'));
  fireEvent.changeText(await screen.findByLabelText('New PIN'), '1234');
  fireEvent.changeText(screen.getByLabelText('New PIN again'), '1243');
  fireEvent.press(screen.getByText('Save PIN'));
  expect(await screen.findByText('The two PINs are not the same.')).toBeTruthy();
  fireEvent.changeText(screen.getByLabelText('New PIN again'), '1234');
  fireEvent.press(screen.getByText('Save PIN'));
  expect(await screen.findByText('Change PIN')).toBeTruthy();

  // A bad file changes nothing; the good one is restored and the PIN stays.
  files.files.set('/picked/bad.json', 'not json');
  files.picked = '/picked/bad.json';
  fireEvent.press(screen.getByText('Restore'));
  expect(await screen.findByText('This file is not a Gym Manager backup.')).toBeTruthy();
  await (await getDatabase()).execute("UPDATE members SET name = 'Wrong'");
  files.files.set('/picked/good.json', backup);
  files.picked = '/picked/good.json';
  fireEvent.press(screen.getByText('Restore'));
  expect(await screen.findByText('Active members')).toBeTruthy();
  const names = await (await getDatabase()).execute('SELECT name FROM members');
  expect(names.rows.map(row => row.name)).toEqual(['Kiran Shah']);

  // A short trip keeps the app open; a long one asks for the PIN.
  await goAway(LOCK_AFTER_MS - 1000);
  expect(screen.queryByLabelText('Enter PIN')).toBeNull();
  await goAway(LOCK_AFTER_MS);
  expect(await screen.findByLabelText('Enter PIN')).toBeTruthy();
  expect(screen.queryByText('Active members')).toBeNull();
  for (let i = 0; i < 5; i++) {
    fireEvent.changeText(screen.getByLabelText('Enter PIN'), '0000');
    await waitFor(() => expect(screen.getByLabelText('Enter PIN').props.value).toBe(''));
  }
  expect(screen.getByText('Too many wrong tries. Wait 30 seconds.')).toBeTruthy();
  expect(screen.getByLabelText('Enter PIN').props.editable).toBe(false);
  screen.unmount();

  // Locked again on a fresh start; the right PIN opens it.
  render(<App />);
  fireEvent.changeText(await screen.findByLabelText('Enter PIN'), '1234');
  expect(await screen.findByText('Active members')).toBeTruthy();
  screen.unmount();
});
