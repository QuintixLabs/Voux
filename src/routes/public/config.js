/*
  src/routes/public/config.js

  Health check and public settings.
*/

function registerPublicRoutes(app, deps) {
  const {
    // Config
    getConfig,
    getDefaultMode,
    getAppVersion,
    describeModeLabel,

    // Pagination + inactivity
    DEFAULT_PAGE_SIZE,
    DEFAULT_USERS_PAGE_SIZE,
    INACTIVE_THRESHOLD_DAYS
  } = deps;

  app.get('/api/health', (req, res) => {
    res.json({ ok: true, timestamp: Date.now() });
  });

  app.get('/api/config', (req, res) => {
    const runtimeConfig = getConfig();
    const defaultMode = getDefaultMode(runtimeConfig);
    res.json({
      // Public-safe config only.
      // Admin permissions/overrides should never be exposed here.
      // even tho its nun harmful there's no reason to expose admin-related data publicly :/
      privateMode: Boolean(runtimeConfig.privateMode),
      showGuides: Boolean(runtimeConfig.showGuides),
      allowedModes: runtimeConfig.allowedModes || {
        unique: true,
        unlimited: true
      },
      brandName: runtimeConfig.brandName || 'Voux',
      homeTitle: runtimeConfig.homeTitle || '',
      unlimitedThrottleSeconds:
        Number(runtimeConfig.unlimitedThrottleSeconds) || 0,
      theme: runtimeConfig.theme || 'default',
      version: getAppVersion(),
      adminPageSize: DEFAULT_PAGE_SIZE,
      usersPageSize: DEFAULT_USERS_PAGE_SIZE,
      inactiveDaysThreshold: INACTIVE_THRESHOLD_DAYS,
      defaultMode,
      defaultCooldownLabel: describeModeLabel(defaultMode)
    });
  });
}

module.exports = registerPublicRoutes;
