/*
  src/config/app/runtime.js

  The app version and helpers that read the saved settings.
*/

const fs = require('fs');
const path = require('path');
const { getConfig } = require('../settings/store');

/* -------------------------------------------------------------------------- */
/* Version                                                                    */
/* -------------------------------------------------------------------------- */
function getVersion() {
  try {
    const pkgPath = path.join(__dirname, '..', '..', '..', 'package.json');
    const pkg = JSON.parse(fs.readFileSync(pkgPath, 'utf8'));
    return pkg.version || '0.0.0';
  } catch {
    return '0.0.0';
  }
}

// Public-facing version string for cache-busting in HTML
function getAppVersion() {
  return String(getVersion() || '0.0.0');
}

/* -------------------------------------------------------------------------- */
/* Settings helpers                                                           */
/* -------------------------------------------------------------------------- */
function isPrivateMode() {
  return Boolean(getConfig().privateMode);
}

function getDefaultMode(runtimeConfig = getConfig()) {
  const allowed = runtimeConfig?.allowedModes || {};
  return allowed.unique !== false ? 'unique' : 'unlimited';
}

function isModeAllowed(mode, runtimeConfig = getConfig()) {
  const allowed = runtimeConfig?.allowedModes || {};
  if (mode === 'unlimited') {
    return allowed.unlimited !== false;
  }
  return allowed.unique !== false;
}

module.exports = {
  // Version
  getVersion,
  getAppVersion,

  // Settings helpers
  isPrivateMode,
  getDefaultMode,
  isModeAllowed
};
