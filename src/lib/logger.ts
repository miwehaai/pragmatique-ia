// Prod-aware logger. In production builds (import.meta.env.PROD === true),
// `debug` and `info` become no-ops so chatty traces stay out of user consoles
// and don't show up in error-tracking noise. `warn` and `error` always log.

const isProd = import.meta.env.PROD;

type LogArgs = unknown[];

export const logger = {
  debug: (...args: LogArgs) => {
    if (!isProd) console.log(...args);
  },
  info: (...args: LogArgs) => {
    if (!isProd) console.info(...args);
  },
  warn: (...args: LogArgs) => {
    console.warn(...args);
  },
  error: (...args: LogArgs) => {
    console.error(...args);
  },
};
