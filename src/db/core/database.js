/*
  src/db/core/database.js

  Opens the database and wires all DB modules together.
*/

const fs = require('fs');
const path = require('path');
const Database = require('better-sqlite3');
const { DATA_DIR } = require('../../config/app/constants');
const { listTagCatalog: listLegacyTagCatalog } = require('../../config/settings/store');

// DB core helpers
const initializeSchema = require('./schema');
const helpers = require('./helpers');
const cryptoApi = require('../security/crypto');
const { createVisitorKeys, migrateStoredIps } = require('../security/visitors');

// DB domain APIs
const createTagsApi = require('../tags/tags');
const createCountersApi = require('../counters');
const createApiKeysApi = require('../auth/apiKeys');
const createTotpApi = require('../auth/totp');
const createUsersApi = require('../auth/users');
const createSessionsApi = require('../auth/sessions');

if (!fs.existsSync(DATA_DIR)) {
  fs.mkdirSync(DATA_DIR, { recursive: true });
}

const dbPath = path.join(DATA_DIR, 'counters.db');
const db = new Database(dbPath);
db.defaultSafeIntegers(true);
db.pragma('journal_mode = WAL');
db.pragma('foreign_keys = ON');
// Faster writes and still safe with WAL: a crash can't corrupt the database
db.pragma('synchronous = NORMAL');
// Waits a moment when a backup is writing, instead of failing with "database is locked"
db.pragma('busy_timeout = 5000');

initializeSchema(db);

const { visitorKey } = createVisitorKeys(db, DATA_DIR);
try {
  migrateStoredIps(db, visitorKey);
} catch (error) {
  console.warn('Failed to scramble stored visitor IPs', error.message);
}

const tagsApi = createTagsApi(db, helpers);
const countersApi = createCountersApi(db, { ...helpers, visitorKey }, tagsApi);
const apiKeysApi = createApiKeysApi(db, helpers, cryptoApi);
const usersApi = createUsersApi(db, helpers, cryptoApi);
const sessionsApi = createSessionsApi(db, helpers, cryptoApi, usersApi);
const totpApi = createTotpApi(db, cryptoApi);

// migrate legacy config.json tags once tags/users tables are available
try {
  tagsApi.migrateLegacyTagCatalog(listLegacyTagCatalog);
} catch (error) {
  console.warn('Failed to migrate legacy tags', error.message);
}

async function createDatabaseBackup(targetPath) {
  return countersApi.createDatabaseBackup(targetPath, dbPath);
}

module.exports = {
  // For plugins, see services/system/plugin.js
  connection: db,

  // Counter and tag APIs
  ...countersApi,
  ...tagsApi,

  // Auth APIs
  ...apiKeysApi,
  ...totpApi,
  ...cryptoApi,
  listUsers: usersApi.listUsers,
  getOwnerUser: usersApi.getOwnerUser,
  getUserById: usersApi.getUserById,
  getUserByUsername: usersApi.getUserByUsername,
  createUser: usersApi.createUser,
  updateUser: usersApi.updateUser,
  deleteUser: sessionsApi.deleteUser,
  countUsers: usersApi.countUsers,
  countAdmins: usersApi.countAdmins,
  createSession: sessionsApi.createSession,
  findSession: sessionsApi.findSession,
  renewSession: sessionsApi.renewSession,
  deleteSession: sessionsApi.deleteSession,
  deleteUserSessions: sessionsApi.deleteUserSessions,
  recordUserLogin: sessionsApi.recordUserLogin,

  // Backup API
  createDatabaseBackup
};
