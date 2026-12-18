/*
  src/routes/settings/permissions.js

  What each admin is allowed to do. Only the owner can change it.
*/

function registerPermissionsRoutes(app, deps) {
  const {
    // Auth guards
    requireAdmin,
    authenticateRequest,
    getOwnerId,

    // Config state
    getConfig,
    updateConfig
  } = deps;

  /* -------------------------------------------------------------------------- */
  /* Admin permissions                                                          */
  /* -------------------------------------------------------------------------- */
  app.get('/api/admin-permissions', requireAdmin, (req, res) => {
    const auth = authenticateRequest(req);
    const ownerId = getOwnerId();

    if (!ownerId || auth?.user?.id !== ownerId) {
      return res.status(403).json({ error: 'owner_only' });
    }

    const cfg = getConfig();
    return res.json({
      defaults: cfg.adminPermissions || {},
      overrides: cfg.adminPermissionOverrides || {}
    });
  });

  app.post('/api/admin-permissions', requireAdmin, (req, res) => {
    const auth = authenticateRequest(req);
    const ownerId = getOwnerId();

    if (!ownerId || auth?.user?.id !== ownerId) {
      return res.status(403).json({ error: 'owner_only' });
    }

    const { defaults } = req.body || {};
    if (!defaults || typeof defaults !== 'object') {
      return res.status(400).json({ error: 'invalid_permissions' });
    }

    const updated = updateConfig({ adminPermissions: defaults });
    return res.json({ defaults: updated.adminPermissions || {} });
  });

  app.post('/api/admin-permissions/:id', requireAdmin, (req, res) => {
    const auth = authenticateRequest(req);
    const ownerId = getOwnerId();

    if (!ownerId || auth?.user?.id !== ownerId) {
      return res.status(403).json({ error: 'owner_only' });
    }

    const userId = String(req.params.id || '').trim();
    if (!userId) {
      return res.status(400).json({ error: 'user_id_required' });
    }

    const { override } = req.body || {};
    const cfg = getConfig();
    const overrides = { ...(cfg.adminPermissionOverrides || {}) };
    if (
      !override ||
      typeof override !== 'object' ||
      !Object.keys(override).length
    ) {
      delete overrides[userId];
    } else {
      overrides[userId] = override;
    }

    const updated = updateConfig({ adminPermissionOverrides: overrides });
    return res.json({ overrides: updated.adminPermissionOverrides || {} });
  });
}

module.exports = registerPermissionsRoutes;
