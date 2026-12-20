/*
  src/server.js

  Starts the Voux server.
*/

require('dotenv').config();

/* -------------------------------------------------------------------------- */
/* Core modules                                                               */
/* -------------------------------------------------------------------------- */
const express = require('express');
const compression = require('compression');
const fs = require('fs');
const path = require('path');
const {
  configureApp,
  registerPageRoutes,
  registerStaticAndErrorHandlers
} = require('./app');

/* -------------------------------------------------------------------------- */
/* Config, database and middleware                                            */
/* -------------------------------------------------------------------------- */
const constants = require('./config/app/constants');
const runtime = require('./config/app/runtime');
const { getConfig, updateConfig } = require('./config/settings/store');
const db = require('./db');
const requireAdmin = require('./middleware/auth/guards');
const createCsrfGuard = require('./middleware/security/csrf');
const {
  createSecurityHeadersMiddleware,
  applyTrustProxy
} = require('./middleware/security/headers');

/* -------------------------------------------------------------------------- */
/* Services and route wiring                                                  */
/* -------------------------------------------------------------------------- */
const getClientIp = require('./utils/network/ip');
const { DIST_DIR, loadBuiltAssets } = require('./utils/build/assets');
const cookies = require('./services/auth/cookies');
const bootstrapAdminUser = require('./services/auth/bootstrap');
const createCounterCreationLimiter = require('./services/limits/creation');
const createBackupService = require('./services/system/backups');
const createAvatarService = require('./services/system/avatars');
const createHtmlService = require('./services/system/html');
const createPageData = require('./services/system/pageData');
const loadPlugin = require('./services/system/plugin');
const { checkPassword } = require('./services/auth/passwords');
const { FOOTER_LINKS } = require('./config/app/footer');
const createPermissionsService = require('./services/auth/permissions');
const createCounterRequestService = require('./services/counters/request');
const createCounterStatsService = require('./services/counters/stats');
const createCounterResponseService = require('./services/counters/response');
const registerAllRoutes = require('./routes');
const buildRouteDeps = require('./routes/deps');

const {
  // Server
  PORT,
  IS_DEV,

  // Folders
  STATIC_DIR,
  HTML_DIR,
  DATA_DIR,
  UPLOADS_DIR,
  AVATAR_UPLOADS_DIR,
  NOT_FOUND_PAGE
} = constants;

/* -------------------------------------------------------------------------- */
/* App                                                                        */
/* -------------------------------------------------------------------------- */
db.setUnlimitedThrottle((getConfig().unlimitedThrottleSeconds || 0) * 1000);

const app = express();
configureApp(app, {
  express,
  compression,
  applyTrustProxy,
  createSecurityHeadersMiddleware,
  createCsrfGuard,
  getSessionToken: requireAdmin.getSessionToken,
  getBaseUrl: cookies.getBaseUrl
});

/* -------------------------------------------------------------------------- */
/* Services                                                                   */
/* -------------------------------------------------------------------------- */
const creationLimiter = createCounterCreationLimiter({
  limitCount: constants.CREATION_LIMIT_COUNT,
  limitWindowMs: constants.CREATION_LIMIT_WINDOW_MS,
  idleTtlMs: Number(process.env.COUNTER_CREATE_TRACKER_IDLE_TTL_MS),
  cleanupIntervalMs: Number(
    process.env.COUNTER_CREATE_TRACKER_CLEANUP_INTERVAL_MS
  ),
  maxEntries: Number(process.env.COUNTER_CREATE_TRACKER_MAX_ENTRIES),
  evictPercent: Number(process.env.COUNTER_CREATE_TRACKER_EVICT_PERCENT)
});

const { resolveAvatarUrl } = createAvatarService({
  fs,
  path,
  avatarUploadsDir: AVATAR_UPLOADS_DIR,
  staticDir: STATIC_DIR,
  avatarMaxBytes: constants.AVATAR_MAX_BYTES
});

const requestService = createCounterRequestService({
  startValueDigitLimit: constants.START_VALUE_DIGIT_LIMIT,
  filterTagIds: db.filterTagIds
});

const statsService = createCounterStatsService({
  weekdayLabels: constants.WEEKDAY_LABELS,
  activityWindowDays: constants.ACTIVITY_WINDOW_DAYS,
  inactiveThresholdDays: constants.INACTIVE_THRESHOLD_DAYS,
  dayMs: constants.DAY_MS
});

const responseService = createCounterResponseService({
  normalizeCounterValue: requestService.normalizeCounterValue,
  describeModeLabel: db.describeModeLabel,
  listTagCatalog: db.listTagCatalog,
  toSafeNumber: statsService.toSafeNumber,
  getLastHitTimestamp: db.getLastHitTimestamp,
  getCounterDailyTrend: db.getCounterDailyTrend,
  formatActivityTrend: statsService.formatActivityTrend,
  buildInactiveStatus: statsService.buildInactiveStatus,
  activityWindowDays: constants.ACTIVITY_WINDOW_DAYS
});

const permissionsService = createPermissionsService({
  getConfig,
  getOwnerUser: db.getOwnerUser,
  getUserById: db.getUserById
});

const backupService = createBackupService({
  fs,
  path,
  dataDir: DATA_DIR,
  staticDir: STATIC_DIR,
  uploadsDir: UPLOADS_DIR,
  requestedBackupDir: process.env.BACKUP_DIR,
  getConfig,
  createDatabaseBackup: db.createDatabaseBackup,
  exportCounters: db.exportCounters,
  exportDailyActivity: db.exportDailyActivity,
  normalizeCounterForExport: requestService.normalizeCounterForExport
});

// Built frontend files. Null means serve the originals from public/
const builtAssets = IS_DEV ? null : loadBuiltAssets();
if (!IS_DEV && !builtAssets) {
  console.warn(
    'No up-to-date frontend build found, serving files from public/. Run "npm run build" to fix this.'
  );
}

const plugin = loadPlugin();

const isSignedIn = (req) => {
  const auth = requireAdmin.authenticateRequest(req);
  return Boolean(auth && auth.type !== 'key');
};

const pageData = createPageData({
  app,
  pageSize: constants.DEFAULT_PAGE_SIZE,
  getExtra: plugin.getPageData
});

const { htmlCache, serveHtml } = createHtmlService({
  staticDir: HTML_DIR,
  notFoundPage: NOT_FOUND_PAGE,
  isDev: IS_DEV,
  builtAssets,
  getConfig,
  getAppVersion: runtime.getAppVersion,
  isSignedIn,
  authenticateRequest: requireAdmin.authenticateRequest,
  getPageData: pageData.build,
  footerLinks: FOOTER_LINKS,
  getPage: plugin.getPage
});

/* -------------------------------------------------------------------------- */
/* Routes                                                                     */
/* -------------------------------------------------------------------------- */
const routeDeps = buildRouteDeps({
  ...constants,
  ...runtime,
  ...db,
  ...requireAdmin,
  ...cookies,
  ...requestService,
  ...statsService,
  ...responseService,
  ...permissionsService,
  requireAdmin,
  getConfig,
  updateConfig,
  getClientIp,
  checkCreationRate: (ip, now = Date.now()) => creationLimiter.check(ip, now),
  recordCreationAttempt: (ip, now = Date.now()) =>
    creationLimiter.record(ip, now),
  resolveAvatarUrl,
  backupService,
  htmlCache,
  checkNewCounters: plugin.checkNewCounters
});

plugin.register(app, {
  ...routeDeps,
  express,
  database: db.connection,
  hashPassword: db.hashPassword,
  checkPassword,
  isSignedIn,
  serveHtml,
  isDev: IS_DEV
});
registerAllRoutes(app, routeDeps);

registerPageRoutes(app, serveHtml, {
  countUsers: db.countUsers,
  isSignedIn
});

registerStaticAndErrorHandlers(app, {
  express,
  uploadsDir: UPLOADS_DIR,
  staticDir: STATIC_DIR,
  distDir: DIST_DIR,
  isDev: IS_DEV,
  hasBuild: Boolean(builtAssets),
  serveHtml
});

/* -------------------------------------------------------------------------- */
/* Boot                                                                       */
/* -------------------------------------------------------------------------- */
bootstrapAdminUser(db);
backupService.init();

app.listen(PORT, () => {
  // sum colors (yes i love colors sorry)
  const aqua = '\x1b[36m';
  const royalBlue = '\x1b[38;2;55;117;220m';
  const reset = '\x1b[0m';

  console.log('───────────────────────────────────────');
  console.log(
    `${royalBlue}[Voux]${reset} Running at ${aqua}http://localhost:${PORT}${reset}`
  );
});
