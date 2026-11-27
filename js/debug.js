"use strict";

window.debug = {
  log(...args) {
    console.log('[DEBUG]', ...args);
  },
  warn(...args) {
    console.warn('[WARN]', ...args);
  },
  error(...args) {
    console.error('[ERROR]', ...args);
  },
  info(...args) {
    console.info('[INFO]', ...args);
  },
  group(label) {
    console.group(label || 'DEBUG GROUP');
  },
  groupEnd() {
    console.groupEnd();
  },
  time(label) {
    console.time(label);
  },
  timeEnd(label) {
    console.timeEnd(label);
  },
};
