import {redact} from '../../security/redaction';
import {appEnvironment} from '../../config/environment';

export const logger = {
  debug: (...values: unknown[]) => {
    if (appEnvironment.loggingEnabled) console.debug(...values.map(value => redact(value)));
  },
  info: (...values: unknown[]) => {
    if (appEnvironment.loggingEnabled) console.info(...values.map(value => redact(value)));
  },
  warn: (...values: unknown[]) => console.warn(...values.map(value => redact(value))),
  error: (...values: unknown[]) => console.error(...values.map(value => redact(value))),
};
