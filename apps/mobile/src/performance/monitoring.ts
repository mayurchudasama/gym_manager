import {DeviceEventEmitter} from 'react-native'; import {startupStartedAt} from './startup'; import {logger} from '../shared/logging/logger';
const STARTUP_BUDGET_MS = 2500;
export function markAppInteractive() { const now = globalThis.performance?.now?.() ?? Date.now(); const durationMs = now - startupStartedAt; if (durationMs > STARTUP_BUDGET_MS) logger.warn('Startup performance budget exceeded', {durationMs, budgetMs: STARTUP_BUDGET_MS}); else logger.info('App interactive', {durationMs}); return durationMs; }
export function observeMemoryWarnings() { const subscription = DeviceEventEmitter.addListener('memoryWarning', () => logger.warn('Native memory warning received')); return () => subscription.remove(); }
export function isHermesRuntime() { return Boolean((globalThis as typeof globalThis & {HermesInternal?: unknown}).HermesInternal); }
