/*
  src/config/settings/store.js

  Loads and saves the settings in data/config.json.
*/

/* -------------------------------------------------------------------------- */
/* Dependencies                                                               */
/* -------------------------------------------------------------------------- */
const fs = require('fs');
const path = require('path');
const { DATA_DIR } = require('../app/constants');
const {
  // Themes
  sanitizeTheme,

  // Runtime + branding
  normalizeAllowedModes,
  sanitizeText,
  sanitizeThrottle,

  // Backups
  sanitizeAutoBackup,

  // Old tag list
  sanitizeTagCatalog,

  // Admin permissions
  sanitizeAdminPermissions,
  sanitizeAdminPermissionOverrides
} = require('./sanitize');

/* -------------------------------------------------------------------------- */
/* Paths + defaults                                                           */
/* -------------------------------------------------------------------------- */
const CONFIG_PATH = path.join(DATA_DIR, 'config.json');

const defaultConfig = {
  // Runtime
  privateMode: String(process.env.PRIVATE_MODE || '').toLowerCase() === 'true',
  showGuides:
    process.env.SHOW_PUBLIC_GUIDES === undefined
      ? true
      : String(process.env.SHOW_PUBLIC_GUIDES).toLowerCase() === 'true',
  allowedModes: normalizeAllowedModes(process.env.DEFAULT_ALLOWED_MODES),
  unlimitedThrottleSeconds: sanitizeThrottle(
    process.env.UNLIMITED_THROTTLE_SECONDS
  ),
  theme: sanitizeTheme(process.env.THEME || 'default'),

  // Branding
  brandName: sanitizeText(process.env.BRAND_NAME, 'Voux', 80),
  homeTitle: sanitizeText(
    process.env.HOME_TITLE,
    'Voux · Simple Free & Open Source Hit Counter for Blogs and Websites',
    120
  ),

  // Backups
  autoBackup: sanitizeAutoBackup({
    frequency: process.env.AUTO_BACKUP_FREQUENCY || 'off',
    time: process.env.AUTO_BACKUP_TIME || '03:00',
    weekday: process.env.AUTO_BACKUP_WEEKDAY,
    retention: process.env.AUTO_BACKUP_RETENTION,
    includeJson: process.env.AUTO_BACKUP_INCLUDE_JSON
  }),

  // Tags
  tagCatalog: [],

  // Default admin permissions
  adminPermissions: {
    runtime: true,
    branding: true,
    apiKeys: true,
    users: true,
    danger: false
  },
  adminPermissionOverrides: {}
};

let config = loadConfig();

/* -------------------------------------------------------------------------- */
/* Config lifecycle                                                           */
/* -------------------------------------------------------------------------- */
function loadConfig() {
  try {
    if (fs.existsSync(CONFIG_PATH)) {
      const parsed = JSON.parse(fs.readFileSync(CONFIG_PATH, 'utf8'));
      return sanitizeConfig(parsed);
    }
  } catch (error) {
    console.warn('Failed to load config.json, using defaults', error);
  }
  return { ...defaultConfig };
}

function sanitizeConfig(raw) {
  const safe = { ...defaultConfig };
  if (typeof raw.privateMode === 'boolean') {
    safe.privateMode = raw.privateMode;
  }

  if (typeof raw.showGuides === 'boolean') {
    safe.showGuides = raw.showGuides;
  }

  if (raw && typeof raw.allowedModes === 'object') {
    const normalized = {
      unique: raw.allowedModes.unique !== false,
      unlimited: raw.allowedModes.unlimited !== false
    };
    
    if (!normalized.unique && !normalized.unlimited) {
      normalized.unique = true;
    }
    safe.allowedModes = normalized;
  }

  if (typeof raw.brandName === 'string') {
    safe.brandName = sanitizeText(raw.brandName, defaultConfig.brandName, 80);
  }

  if (typeof raw.homeTitle === 'string') {
    safe.homeTitle = sanitizeText(raw.homeTitle, defaultConfig.homeTitle, 120);
  }

  if (Number.isFinite(Number(raw.unlimitedThrottleSeconds))) {
    safe.unlimitedThrottleSeconds = sanitizeThrottle(
      raw.unlimitedThrottleSeconds
    );
  }
  
  if (typeof raw.theme === 'string') {
    safe.theme = sanitizeTheme(raw.theme);
  }
  safe.autoBackup = sanitizeAutoBackup(raw.autoBackup || safe.autoBackup);
  safe.tagCatalog = Array.isArray(raw.tagCatalog)
    ? sanitizeTagCatalog(raw.tagCatalog)
    : [];
  if (raw && typeof raw.adminPermissions === 'object') {
    safe.adminPermissions = sanitizeAdminPermissions(
      raw.adminPermissions,
      defaultConfig.adminPermissions
    );
  }

  if (raw && typeof raw.adminPermissionOverrides === 'object') {
    safe.adminPermissionOverrides = sanitizeAdminPermissionOverrides(
      raw.adminPermissionOverrides,
      defaultConfig.adminPermissions
    );
  }
  return safe;
}

function persistConfig() {
  try {
    if (!fs.existsSync(DATA_DIR)) {
      fs.mkdirSync(DATA_DIR, { recursive: true });
    }
    fs.writeFileSync(CONFIG_PATH, JSON.stringify(config, null, 2));
  } catch (error) {
    console.error('Failed to write config.json', error);
  }
}

function getConfig() {
  return { ...config };
}

function updateConfig(patch = {}) {
  config = sanitizeConfig({ ...config, ...patch });
  persistConfig();
  return getConfig();
}

/* -------------------------------------------------------------------------- */
/* Old tag list                                                               */
/* -------------------------------------------------------------------------- */
// Old tags, moved into the database on startup
function listTagCatalog() {
  return Array.isArray(config.tagCatalog)
    ? config.tagCatalog.map((tag) => ({ ...tag }))
    : [];
}

module.exports = {
  getConfig,
  updateConfig,
  listTagCatalog
};