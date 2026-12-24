import {fireEvent, render, screen, waitFor} from '@testing-library/react-native';
import {Alert} from 'react-native';
import * as Keychain from 'react-native-keychain';

import {ApiError} from '../../api/api-error';
import {App} from '../../app/App';
import {getDatabase} from '../../../test/gymDatabase';
import {createMember} from '../../../../server/src/gym/repositories/membersRepository.ts';
import {today} from '@gym/domain/dates';
import '../../localization/i18n';
import {useSessionStore} from '../../store/session.store';

jest.setTimeout(30000);
const api = jest.requireMock('../../services/auth/authApi').__state as {impl: Record<string, (...args: never[]) => Promise<unknown>>};
const account = {owner: {id: 7, name: 'Nandabhai', username: 'nanda'}, gym: {id: 3, name: 'Shakti Gym'}};

function fakeAuth() {
  const calls = {logins: [] as string[], loggedOut: 0};
  api.impl = {
    login: async (username: string, password: string) => {
      calls.logins.push(username);
      if (password !== 'right-pass') throw new ApiError('wrong', 401, 'wrongCredentials');
      return {token: 'tok', ...account};
    },
    logout: async () => {
      calls.loggedOut += 1;
      return {ok: true};
    },
    me: async () => account,
  };
  return calls;
}

const signIn = async (password: string) => {
  fireEvent.changeText(await screen.findByLabelText('Username', {}, {timeout: 5000}), ' nanda ');
  fireEvent.changeText(screen.getByLabelText('Password'), password);
  fireEvent.press(screen.getByText('Sign in'));
};

beforeEach(() => {
  useSessionStore.setState({status: 'checking', account: null, notice: null});
});

it('signs in, shows the gym data from the server, and signs out', async () => {
  jest.spyOn(Alert, 'alert').mockImplementation((_t, _m, buttons) => buttons?.[buttons.length - 1]?.onPress?.());
  const date = today();
  await createMember(await getDatabase(), {
    name: 'Kiran Solanki', mobile: '9825012345', address: null, gender: 'M', packageId: 2, startDate: date, paidNow: 1000, mode: 'upi', today: date,
  });
  const auth = fakeAuth();
  render(<App />);

  await signIn('wrong-pass');
  expect(await screen.findByText('Username or password is wrong.')).toBeTruthy();
  expect(auth.logins).toEqual(['nanda']);

  await signIn('right-pass');
  await screen.findByText('Active members', {}, {timeout: 5000});
  fireEvent.press(screen.getAllByText('Members')[0]);
  expect(await screen.findByText('Kiran Solanki')).toBeTruthy();
  const session = await Keychain.getGenericPassword({service: 'app.secure-session'});
  expect(session && JSON.parse(session.password).account.gymName).toBe('Shakti Gym');

  fireEvent.press(screen.getAllByText('Home')[0]);
  fireEvent.press(await screen.findByText('Shakti Gym'));
  expect(await screen.findByText('Shakti Gym · Nandabhai (nanda)')).toBeTruthy();
  fireEvent.press(screen.getByText('Sign out'));
  expect(await screen.findByText('Sign in', {}, {timeout: 5000})).toBeTruthy();
  expect(auth.loggedOut).toBe(1);
  expect(await Keychain.getGenericPassword({service: 'app.secure-session'})).toBe(false);
  // Nothing of the gym is left on screen or in memory.
  expect(screen.queryByText('Kiran Solanki')).toBeNull();
  screen.unmount();
});

it('opens signed in from the saved session, and goes to sign-in when the server refuses it', async () => {
  await Keychain.setGenericPassword('session', JSON.stringify({accessToken: 'old', account: {ownerName: 'N', username: 'nanda', gymId: 3, gymName: 'Shakti Gym'}}), {service: 'app.secure-session'});
  api.impl = {me: async () => Promise.reject(new ApiError('expired', 401, 'unauthorized'))};
  render(<App />);
  expect(await screen.findByText(/signed out by the administrator/, {}, {timeout: 5000})).toBeTruthy();
  await waitFor(async () => expect(await Keychain.getGenericPassword({service: 'app.secure-session'})).toBe(false));
  screen.unmount();
});
