import NetInfo from '@react-native-community/netinfo';
let online = true; const listeners = new Set<(value: boolean) => void>();
export function initializeNetworkMonitoring() { return NetInfo.addEventListener(state => { online = state.isConnected === true && state.isInternetReachable !== false;  for (const listener of listeners) listener(online); }); }
export function isOnline() { return online; }
export function onNetworkChange(listener: (value: boolean) => void) { listeners.add(listener); return () => listeners.delete(listener); }
