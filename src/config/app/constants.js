/*
  src/config/app/constants.js

  Limits, timeouts, page sizes and folders.
*/

const path = require('path');

// Reads a number from the environment, or uses the fallback
function envNumber(name, fallback) {
  const value = Number(process.env[name]);
  return Number.isFinite(value) ? value : fallback;
}

/* -------------------------------------------------------------------------- */
/* Server                                                                     */
/* -------------------------------------------------------------------------- */
const PORT = process.env.PORT || 8787;
const IS_DEV =
  process.argv.includes('--dev') ||
  String(process.env.DEV_MODE || process.env.NODE_ENV || '').toLowerCase() ===
    'development';

/* -------------------------------------------------------------------------- */
/* Folders                                                                    */
/* -------------------------------------------------------------------------- */
const ROOT_DIR = path.join(__dirname, '..', '..', '..');
// Web-served static root
const STATIC_DIR = path.join(ROOT_DIR, 'public');
const DATA_DIR = process.env.VOUX_DATA_DIR
  ? path.resolve(process.env.VOUX_DATA_DIR)
  : path.join(ROOT_DIR, 'data');
// User-uploaded files root
const UPLOADS_DIR = path.join(DATA_DIR, 'uploads');
const AVATAR_UPLOADS_DIR = path.join(UPLOADS_DIR, 'avatars');
// the pages, served at their own addresses (see app.js)
const HTML_DIR = path.join(STATIC_DIR, 'html');
const NOT_FOUND_PAGE = path.join(HTML_DIR, '404.html');

/* -------------------------------------------------------------------------- */
/* Pagination                                                                 */
/* -------------------------------------------------------------------------- */
const DEFAULT_PAGE_SIZE = Number(process.env.ADMIN_PAGE_SIZE) || 5;
const DEFAULT_USERS_PAGE_SIZE = Math.max(
  1,
  Math.min(Number(process.env.USERS_PAGE_SIZE) || 4, 50)
);

/* -------------------------------------------------------------------------- */
/* Counter creation rate limiting                                             */
/* -------------------------------------------------------------------------- */
const CREATION_LIMIT_COUNT = Math.max(1, envNumber('COUNTER_CREATE_LIMIT', 5));
const CREATION_LIMIT_WINDOW_MS = Math.max(
  1000,
  envNumber('COUNTER_CREATE_WINDOW_MS', 60 * 1000)
);

/* -------------------------------------------------------------------------- */
/* API keys of members                                                        */
/* -------------------------------------------------------------------------- */
const MEMBER_KEYS_LIMIT = 25;
const MEMBER_KEY_REQUESTS_PER_MINUTE = 120;

/* -------------------------------------------------------------------------- */
/* Activity and cleanup                                                       */
/* -------------------------------------------------------------------------- */
const DAY_MS = 24 * 60 * 60 * 1000;
// older hits per day get deleted, the total stays
const DAILY_KEEP_DAYS = 365;
const ACTIVITY_WINDOW_DAYS = 30;
const INACTIVE_THRESHOLD_DAYS = Math.max(
  1,
  envNumber('INACTIVE_DAYS_THRESHOLD', 30)
);
const WEEKDAY_LABELS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];

/* -------------------------------------------------------------------------- */
/* Validation limits                                                          */
/* -------------------------------------------------------------------------- */
const LABEL_LIMIT = 80;
const NOTE_LIMIT = 200;
const START_VALUE_DIGIT_LIMIT = 18;
// the dashboard has the same number in js/dashboard/shared/state.js
const TAG_LIMIT = 20;
// the browser crops to 256 x 256 first, which always fits
const AVATAR_MAX_BYTES = 300 * 1024;

/* -------------------------------------------------------------------------- */
/* Sessions                                                                   */
/* -------------------------------------------------------------------------- */
// starts over whenever someone uses Voux
const SESSION_TTL_MS = 30 * DAY_MS;
const SESSION_COOKIE = 'voux_session';
// right or wrong, per visitor. Checking a password is slow on purpose
const PASSWORD_CHECKS_PER_MINUTE = 10;

module.exports = {
  // Server
  PORT,
  IS_DEV,

  // Folders
  ROOT_DIR,
  STATIC_DIR,
  HTML_DIR,
  DATA_DIR,
  UPLOADS_DIR,
  AVATAR_UPLOADS_DIR,
  NOT_FOUND_PAGE,

  // Pagination
  DEFAULT_PAGE_SIZE,
  DEFAULT_USERS_PAGE_SIZE,

  // Counter creation rate limiting
  CREATION_LIMIT_COUNT,
  CREATION_LIMIT_WINDOW_MS,

  // API keys of members
  MEMBER_KEYS_LIMIT,
  MEMBER_KEY_REQUESTS_PER_MINUTE,

  // Activity and cleanup
  DAY_MS,
  DAILY_KEEP_DAYS,
  ACTIVITY_WINDOW_DAYS,
  INACTIVE_THRESHOLD_DAYS,
  WEEKDAY_LABELS,

  // Validation limits
  LABEL_LIMIT,
  NOTE_LIMIT,
  START_VALUE_DIGIT_LIMIT,
  TAG_LIMIT,
  AVATAR_MAX_BYTES,

  // Sessions
  SESSION_TTL_MS,
  SESSION_COOKIE,
  PASSWORD_CHECKS_PER_MINUTE
};
