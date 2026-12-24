import './src/performance/startup';
/**
 * @format
 */

import { AppRegistry } from 'react-native';
import notifee from 'react-native-notify-kit';
import App from './App';
import { name as appName } from './app.json';

// Tapping a summary just opens the app; the library expects a handler to exist.
notifee.onBackgroundEvent(async () => {});

AppRegistry.registerComponent(appName, () => App);
