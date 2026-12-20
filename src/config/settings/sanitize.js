/*
  src/config/settings/sanitize.js

  Checks each setting, with a safe fallback.
*/

const fs = require('fs');
const path = require('path');

/* -------------------------------------------------------------------------- */
/* Themes                                                                     */
/* -------------------------------------------------------------------------- */
// Theme names come from the frontend
const THEME_HELPER_PATH = resolveThemeHelperPath();
const ALLOWED_THEMES = loadAllowedThemesFromThemeHelper();

function resolveThemeHelperPath() {
  const candidates = [
    path.resolve(__dirname, '..', '..', '..', 'public', 'js', 'layout', 'appearance', 'theme.js'),
    path.resolve(__dirname, '..', '..', '..', 'public', 'js', 'theme.js')
  ];
  for (const candidate of candidates) {
    if (fs.existsSync(candidate)) {
      return candidate;
    }
  }
  return candidates[0];
}

function loadAllowedThemesFromThemeHelper() {
  const fallback = new Set(['default']);
  try {
    const source = fs.readFileSync(THEME_HELPER_PATH, 'utf8');
    const match = source.match(/const\s+THEMES\s*=\s*\[([\s\S]*?)\];/);
    if (!match) return fallback;

    const entries = [];
    const valueRegex = /['"]([a-z0-9_-]+)['"]/gi;
    let next = valueRegex.exec(match[1]);
    while (next) {
      entries.push(next[1].toLowerCase());
      next = valueRegex.exec(match[1]);
    }

    if (!entries.length) return fallback;
    return new Set(entries);
  } catch {
    return fallback;
  }
}

function sanitizeTheme(value) {
  const key = String(value || '')
    .trim()
    .toLowerCase();
  return ALLOWED_THEMES.has(key) ? key : 'default';
}

/* -------------------------------------------------------------------------- */
/* Runtime + branding                                                         */
/* -------------------------------------------------------------------------- */
function normalizeAllowedModes(envValue) {
  const normalized = String(envValue || '')
    .trim()
    .toLowerCase();
  if (!normalized) {
    return { unique: true, unlimited: true };
  }

  const parts = normalized
    .split(',')
    .map((part) => part.trim())
    .filter(Boolean);
  const allowed = {
    unique: parts.includes('unique'),
    unlimited: parts.includes('unlimited')
  };
  if (!allowed.unique && !allowed.unlimited) {
    allowed.unique = true;
  }
  return allowed;
}

function sanitizeText(value, fallback, limit) {
  const source = typeof value === 'string' ? value : fallback || '';
  return source.trim().slice(0, limit || 120);
}

function sanitizeThrottle(value) {
  const num = Number(value);
  if (!Number.isFinite(num) || num <= 0) {
    return 0;
  }
  return Math.min(60, Math.max(1, Math.round(num)));
}

function toBoolean(value, fallback = false) {
  if (typeof value === 'boolean') return value;
  if (typeof value === 'string') {
    const normalized = value.trim().toLowerCase();
    if (
      normalized === 'true' ||
      normalized === '1' ||
      normalized === 'yes' ||
      normalized === 'on'
    )
      return true;
    if (
      normalized === 'false' ||
      normalized === '0' ||
      normalized === 'no' ||
      normalized === 'off'
    )
      return false;
  }
  return fallback;
}

/* -------------------------------------------------------------------------- */
/* Backups                                                                    */
/* -------------------------------------------------------------------------- */
function sanitizeAutoBackup(input) {
  const raw = input && typeof input === 'object' ? input : {};
  const frequency = ['off', 'daily', 'weekly'].includes(
    String(raw.frequency || '').toLowerCase()
  )
    ? String(raw.frequency || '').toLowerCase()
    : 'off';
  const time = sanitizeBackupTime(raw.time);
  const weekdayRaw = Number(raw.weekday);
  const weekday = Number.isFinite(weekdayRaw)
    ? Math.max(0, Math.min(6, Math.floor(weekdayRaw)))
    : 0;
  const retentionRaw = Number(raw.retention);
  const retention = Number.isFinite(retentionRaw)
    ? Math.max(1, Math.min(30, Math.round(retentionRaw)))
    : 7;
  return {
    frequency,
    time,
    weekday,
    retention,
    includeJson: toBoolean(raw.includeJson, false)
  };
}

function sanitizeBackupTime(value) {
  const raw = String(value || '').trim();
  if (!/^\d{2}:\d{2}$/.test(raw)) {
    return '03:00';
  }
  const [h, m] = raw.split(':').map((part) => Number(part));
  if (!Number.isFinite(h) || !Number.isFinite(m)) {
    return '03:00';
  }
  const hour = Math.max(0, Math.min(23, Math.floor(h)));
  const minute = Math.max(0, Math.min(59, Math.floor(m)));
  return `${String(hour).padStart(2, '0')}:${String(minute).padStart(2, '0')}`;
}

/* -------------------------------------------------------------------------- */
/* Old tag list (tags live in the database now)                               */
/* -------------------------------------------------------------------------- */
function sanitizeTagCatalog(list) {
  const seen = new Set();
  const sanitized = [];

  list.forEach((entry) => {
    const id = typeof entry.id === 'string' ? entry.id.trim() : '';
    const name = typeof entry.name === 'string' ? entry.name.trim() : '';
    if (!id || !name || seen.has(id)) return;
    sanitized.push({
      id,
      name: name.slice(0, 40),
      color: sanitizeColor(entry.color)
    });
    seen.add(id);
  });
  return sanitized;
}

function sanitizeColor(value) {
  if (typeof value !== 'string') return '#4c6ef5';
  const normalized = value.trim().startsWith('#')
    ? value.trim()
    : `#${value.trim()}`;
  if (/^#[0-9a-fA-F]{6}$/.test(normalized)) {
    return normalized.toLowerCase();
  }
  return '#4c6ef5';
}

/* -------------------------------------------------------------------------- */
/* Admin permissions                                                          */
/* -------------------------------------------------------------------------- */
function sanitizeAdminPermissions(input, fallback = {}) {
  const safe = {};
  const keys = Object.keys(fallback || {});
  keys.forEach((key) => {
    const raw =
      input && Object.prototype.hasOwnProperty.call(input, key)
        ? input[key]
        : fallback[key];
    safe[key] = raw !== false;
  });
  return safe;
}

function sanitizeAdminPermissionOverrides(overrides = {}, fallback = {}) {
  const safe = {};
  Object.entries(overrides || {}).forEach(([userId, perms]) => {
    if (!userId || typeof perms !== 'object') return;
    safe[userId] = sanitizeAdminPermissions(perms, fallback);
  });
  return safe;
}

module.exports = {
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
};
