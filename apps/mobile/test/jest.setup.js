/* eslint-env jest */
jest.mock('react-native-config', () => ({ENVIRONMENT: 'test', API_BASE_URL: 'https://api.test.example.com', LOGGING_ENABLED: 'false'}));
jest.mock('react-native-keychain', () => {
  const items = new Map();
  return {
    __items: items,
    ACCESSIBLE: {WHEN_UNLOCKED_THIS_DEVICE_ONLY: 'AccessibleWhenUnlockedThisDeviceOnly'},
    setGenericPassword: async (username, password, {service}) => { items.set(service, {username, password, service}); return {service}; },
    getGenericPassword: async ({service}) => items.get(service) ?? false,
    resetGenericPassword: async ({service}) => items.delete(service),
  };
});
// Files live in memory; tests read `files`, set `picked`, and see what was shared in the share mock.
jest.mock('react-native-blob-util', () => {
  const state = {files: new Map(), picked: null};
  const under = path => [...state.files.keys()].filter(key => key === path || key.startsWith(`${path}/`));
  return {
    __esModule: true,
    __state: state,
    default: {
      fs: {
        dirs: {CacheDir: '/cache'},
        exists: async path => under(path).length > 0,
        unlink: async path => under(path).forEach(key => state.files.delete(key)),
        mkdir: async () => undefined,
        writeFile: async (path, data) => { state.files.set(path, data); return data.length; },
        readFile: async path => state.files.get(path),
        mv: async (from, to) => { state.files.set(to, state.files.get(from)); state.files.delete(from); },
      },
      open: {pick: async () => state.picked},
    },
  };
});
jest.mock('react-native-html-to-pdf', () => ({
  generatePDF: async ({html, fileName}) => {
    const filePath = `/tmp/${fileName}.pdf`;
    require('react-native-blob-util').__state.files.set(filePath, html);
    return {filePath};
  },
}));
jest.mock('react-native-share', () => {
  const state = {shared: [], success: true};
  return {__esModule: true, __state: state, default: {open: async options => { state.shared.push(options); return {success: state.success, message: ''}; }}};
});
jest.mock('react-native-localize', () => ({getLocales: jest.fn(() => [{languageCode: 'en', languageTag: 'en-US', countryCode: 'US', isRTL: false}]), addEventListener: jest.fn(() => ({remove: jest.fn()}))}));
jest.mock('@react-native-community/netinfo', () => ({__esModule: true, default: {addEventListener: jest.fn(() => jest.fn()), fetch: jest.fn(async () => ({isConnected: true, isInternetReachable: true}))}, useNetInfo: jest.fn(() => ({isConnected: true, isInternetReachable: true}))}));
jest.mock('react-native-device-info', () => ({__esModule: true, default: {getVersion: jest.fn(() => '1.0.0'), getBuildNumber: jest.fn(() => '1')}}));
jest.mock('react-native-bootsplash', () => ({__esModule: true, default: {hide: jest.fn(async () => undefined), isVisible: jest.fn(async () => false)}}));
// Phone settings (src/services/storage/deviceSettings.ts) live in memory.
jest.mock('@react-native-async-storage/async-storage', () => require('@react-native-async-storage/async-storage/jest/async-storage-mock'));
// Plain functions (not jest.fn) so restoreMocks cannot strip them; tests read/reset `__state`.
jest.mock('react-native-notify-kit', () => {
  const state = {status: 1, afterAsk: 1, asked: 0, pending: new Map()};
  const settings = async () => ({authorizationStatus: state.status});
  return {
    __esModule: true,
    __state: state,
    AlarmType: {SET_AND_ALLOW_WHILE_IDLE: 1},
    AndroidImportance: {DEFAULT: 3},
    AuthorizationStatus: {NOT_DETERMINED: -1, DENIED: 0, AUTHORIZED: 1, PROVISIONAL: 2},
    TriggerType: {TIMESTAMP: 0, INTERVAL: 1},
    default: {
      getNotificationSettings: settings,
      requestPermission: () => { state.asked += 1; state.status = state.afterAsk; return settings(); },
      createChannel: async channel => channel.id,
      cancelTriggerNotifications: async () => state.pending.clear(),
      createTriggerNotification: async (notification, trigger) => { state.pending.set(notification.id, {notification, trigger}); return notification.id; },
      onBackgroundEvent: () => undefined,
    },
  };
});
afterEach(() => { jest.clearAllMocks(); });
jest.mock('react-native-safe-area-context', () => require('react-native-safe-area-context/jest/mock').default);
jest.mock('@react-native-community/datetimepicker', () => {
  const {View} = require('react-native');
  const Picker = props => require('react').createElement(View, {testID: 'date-picker', ...props});
  return {__esModule: true, default: Picker, DateTimePickerAndroid: {open: jest.fn(), dismiss: jest.fn()}};
});
// The Gym server is not called in tests. Gym data calls run the same functions the server runs
// (apps/server/src/gym/rpc.ts) on the test gym database (test/gymDatabase.ts), with a JSON round trip like the network.
jest.mock('../src/api/gymTransport', () => ({
  sendGymCall: async (fn, args) => {
    const {getDatabase} = require('./gymDatabase');
    const {isGymCall, runGymCall} = require('../../server/src/gym/rpc.ts');
    const {serializeError} = require('@gym/domain/gymErrors');
    const {ApiError} = require('../src/api/api-error');
    if (!isGymCall(fn)) throw new ApiError('unknown call', 400, 'unknownCall');
    try {
      const result = await runGymCall(await getDatabase(), fn, JSON.parse(JSON.stringify(args)));
      return result === undefined ? undefined : JSON.parse(JSON.stringify(result));
    } catch (error) {
      const details = serializeError(error);
      if (details) throw new ApiError(details.message, 422, 'domainError', undefined, false, {error: 'domainError', details});
      throw error;
    }
  },
}));
// Sign-in calls fail as "offline" unless a test sets `__state.impl[name]` (see loginFlow.test.tsx).
jest.mock('../src/services/auth/authApi', () => {
  const state = {impl: {}};
  const offline = () => {
    const {ApiError} = require('../src/api/api-error');
    return Promise.reject(new ApiError('offline', undefined, 'NETWORK_ERROR', undefined, true));
  };
  const call = name => (...args) => (state.impl[name] ?? offline)(...args);
  return {__state: state, authApi: {login: call('login'), logout: call('logout'), me: call('me')}};
});
afterEach(() => { require('../src/services/auth/authApi').__state.impl = {}; });
