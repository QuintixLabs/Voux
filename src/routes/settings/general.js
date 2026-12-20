/*
  src/routes/settings/general.js

  Runtime and branding settings, and running a backup.
*/

function registerSettingsRoutes(app, deps) {
  const {
    // Auth guards
    requireAdmin,
    authenticateRequest,
    hasAdminPermission,
    getOwnerId,
    getEffectiveAdminPermissions,

    // Config state
    getConfig,
    updateConfig,
    normalizeAllowedModesPatch,
    htmlCache,
    setUnlimitedThrottle,
    getVersion,
    DEFAULT_USERS_PAGE_SIZE,
    INACTIVE_THRESHOLD_DAYS,

    // Backup services
    backupService
  } = deps;

  /* -------------------------------------------------------------------------- */
  /* Settings                                                                   */
  /* -------------------------------------------------------------------------- */
  app.get('/api/settings', requireAdmin, (req, res) => {
    const auth = authenticateRequest(req);
    const ownerId = getOwnerId();
    const isOwner = Boolean(ownerId && auth?.user?.id === ownerId);
    const runtimeConfig = getConfig();
    const visibleConfig = isOwner
      ? runtimeConfig
      : { ...runtimeConfig, autoBackup: undefined };
    const adminPermissions =
      auth?.type === 'admin'
        ? {
            effective: getEffectiveAdminPermissions(auth.user?.id),
            defaults: isOwner ? runtimeConfig.adminPermissions || {} : null
          }
        : null;
    const payload = {
      config: visibleConfig,
      version: getVersion(),
      usersPageSize: DEFAULT_USERS_PAGE_SIZE,
      inactiveDaysThreshold: INACTIVE_THRESHOLD_DAYS,
      adminPermissions
    };
    if (isOwner) {
      payload.backupDirectory = backupService.getBackupDirectory();
    }
    return res.json(payload);
  });

  /* -------------------------------------------------------------------------- */
  /* Update settings                                                            */
  /* -------------------------------------------------------------------------- */
  app.post('/api/settings', requireAdmin, (req, res) => {
    const auth = authenticateRequest(req);
    const ownerId = getOwnerId();
    const wantsAutoBackup = Boolean(
      req.body && Object.prototype.hasOwnProperty.call(req.body, 'autoBackup')
    );
    
    if (auth?.type === 'admin') {
      const wantsRuntime =
        req.body &&
        ('privateMode' in req.body ||
          'showGuides' in req.body ||
          'allowedModes' in req.body ||
          'unlimitedThrottleSeconds' in req.body ||
          wantsAutoBackup);
      const wantsBranding =
        req.body &&
        ('homeTitle' in req.body ||
          'brandName' in req.body ||
          'theme' in req.body);
      if (wantsRuntime && !hasAdminPermission(auth, 'runtime')) {
        return res.status(403).json({ error: 'admin_permission_denied' });
      }

      if (wantsBranding && !hasAdminPermission(auth, 'branding')) {
        return res.status(403).json({ error: 'admin_permission_denied' });
      }

      if (wantsAutoBackup && (!ownerId || auth.user?.id !== ownerId)) {
        return res.status(403).json({ error: 'owner_only' });
      }
    }

    const {
      privateMode,
      showGuides,
      homeTitle,
      brandName,
      allowedModes,
      unlimitedThrottleSeconds,
      theme,
      autoBackup
    } = req.body || {};

    const patch = {};
    if (typeof privateMode === 'boolean') patch.privateMode = privateMode;
    if (typeof showGuides === 'boolean') patch.showGuides = showGuides;
    if (typeof homeTitle === 'string') {
      patch.homeTitle = homeTitle.trim().slice(0, 120);
    }
    if (typeof brandName === 'string') {
      patch.brandName = brandName.trim().slice(0, 80);
    }

    if (Number.isFinite(Number(unlimitedThrottleSeconds))) {
      const value = Math.max(0, Math.round(Number(unlimitedThrottleSeconds)));
      patch.unlimitedThrottleSeconds = value;
    }

    if (allowedModes && typeof allowedModes === 'object') {
      const normalizedModes = normalizeAllowedModesPatch(allowedModes);
      if (!normalizedModes) {
        return res.status(400).json({ error: 'at_least_one_mode' });
      }
      patch.allowedModes = normalizedModes;
    }

    if (typeof theme === 'string') {
      patch.theme = theme.trim().toLowerCase();
    }

    if (wantsAutoBackup && autoBackup && typeof autoBackup === 'object') {
      patch.autoBackup = autoBackup;
    }

    if (Object.keys(patch).length === 0) {
      return res.status(400).json({ error: 'no_valid_settings' });
    }

    const updated = updateConfig(patch);
    if (patch.autoBackup) {
      backupService.restartScheduler();
    }

    // both are in the saved pages
    if (patch.theme || patch.brandName !== undefined) {
      htmlCache.clear();
    }

    setUnlimitedThrottle((updated.unlimitedThrottleSeconds || 0) * 1000);
    const isOwner = Boolean(ownerId && auth?.user?.id === ownerId);
    const visibleConfig = isOwner
      ? updated
      : { ...updated, autoBackup: undefined };
    return res.json({ config: visibleConfig, version: getVersion() });
  });

  /* -------------------------------------------------------------------------- */
  /* Backups                                                                    */
  /* -------------------------------------------------------------------------- */
  app.post('/api/backups/run', requireAdmin, async (req, res) => {
    const auth = authenticateRequest(req);
    const ownerId = getOwnerId();
    const isOwner = Boolean(ownerId && auth?.user?.id === ownerId);

    if (!isOwner) {
      return res.status(403).json({ error: 'owner_only' });
    }

    if (backupService.isBusy()) {
      return res.status(409).json({ error: 'backup_busy' });
    }
    try {
      const created = await backupService.createNow('manual');
      return res.status(201).json({
        ok: true,
        backup: created.dbBackup,
        jsonBackup: created.jsonBackup || null
      });
    } catch (error) {
      console.error('Manual backup failed', error);
      return res.status(500).json({ error: 'backup_failed' });
    }
  });
}

module.exports = registerSettingsRoutes;
