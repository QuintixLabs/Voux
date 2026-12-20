/*
  src/routes/index.js

  Central route wiring.
*/

const registerPublicRoutes = require('./public/config');
const registerAuthRoutes = require('./auth/session');
const registerProfileRoutes = require('./auth/profile');
const registerTotpRoutes = require('./auth/totp');
const registerUsersRoutes = require('./auth/users');
const registerCounterReadRoutes = require('./counters/read/list');
const registerCounterImportExportRoutes = require('./counters/backup/importExport');
const registerCounterCreateRoutes = require('./counters/write/create');
const registerCounterUpdateRoutes = require('./counters/write/update');
const registerCounterBulkRoutes = require('./counters/write/bulk');
const registerSettingsRoutes = require('./settings/general');
const registerPermissionsRoutes = require('./settings/permissions');
const registerTagsRoutes = require('./counters/tags/tags');
const registerApiKeysRoutes = require('./settings/apiKeys');
const registerEmbedRoutes = require('./embeds/embeds');

function registerAllRoutes(app, deps) {
  registerPublicRoutes(app, deps);
  registerAuthRoutes(app, deps);
  registerProfileRoutes(app, deps);
  registerTotpRoutes(app, deps);
  registerUsersRoutes(app, deps);
  registerCounterReadRoutes(app, deps);
  registerCounterImportExportRoutes(app, deps);
  registerCounterCreateRoutes(app, deps);
  registerCounterUpdateRoutes(app, deps);
  registerCounterBulkRoutes(app, deps);
  registerSettingsRoutes(app, deps);
  registerPermissionsRoutes(app, deps);
  registerTagsRoutes(app, deps);
  registerApiKeysRoutes(app, deps);
  registerEmbedRoutes(app, deps);
}

module.exports = registerAllRoutes;
