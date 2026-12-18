/*
  src/routes/settings/apiKeys.js

  Creating, listing and deleting API keys.
*/

function registerApiKeysRoutes(app, deps) {
  const {
    // Auth guards
    requireAdmin,
    authenticateRequest,
    hasAdminPermission,
    getOwnerId,
    getCounter,

    // API keys
    listApiKeys,
    createApiKey,
    deleteApiKey
  } = deps;

  /* -------------------------------------------------------------------------- */
  /* API keys                                                                   */
  /* -------------------------------------------------------------------------- */
  app.get('/api/api-keys', requireAdmin, (req, res) => {
    const auth = authenticateRequest(req);
    if (auth?.type === 'admin' && !hasAdminPermission(auth, 'apiKeys')) {
      return res.status(403).json({ error: 'admin_permission_denied' });
    }
    const keys = listApiKeys();
    return res.json({ keys });
  });

  app.post('/api/api-keys', requireAdmin, (req, res) => {
    const auth = authenticateRequest(req);
    if (auth?.type === 'admin' && !hasAdminPermission(auth, 'apiKeys')) {
      return res.status(403).json({ error: 'admin_permission_denied' });
    }

    // only let admins create api limited keys for their counters
    const ownerId = getOwnerId();
    const requesterIsOwner = Boolean(ownerId && auth?.user?.id === ownerId);
    const { name, scope = 'global', counters } = req.body || {};
    if (
      auth?.type === 'admin' &&
      scope !== 'limited' &&
      !hasAdminPermission(auth, 'danger')
    ) {
      return res.status(403).json({ error: 'danger_permission_required' });
    }
    try {
      const allowed = Array.isArray(counters)
        ? counters
        : typeof counters === 'string'
          ? counters
              .split(/[\n,]/)
              .map((value) => value.trim())
              .filter(Boolean)
          : [];
      if (
        auth?.type === 'admin' &&
        scope === 'limited' &&
        !requesterIsOwner &&
        !hasAdminPermission(auth, 'danger')
      ) {
        const hasForbiddenCounter = allowed.some((counterId) => {
          const counter = getCounter(counterId);
          return !counter || counter.owner_id !== auth.user?.id;
        });
        if (hasForbiddenCounter) {
          return res.status(403).json({ error: 'forbidden_counter_scope' });
        }
      }

      const result = createApiKey({ name, scope, counters: allowed });
      return res.status(201).json({ key: result.key, token: result.token });
    } catch (error) {
      const message =
        error.message === 'counters_required'
          ? 'Provide at least one counter ID for limited keys.'
          : error.message === 'name_required'
            ? 'Name is required.'
            : error.message || 'failed_to_create_key';
      return res.status(400).json({ error: message });
    }
  });

  app.delete('/api/api-keys/:id', requireAdmin, (req, res) => {
    const auth = authenticateRequest(req);
    if (auth?.type === 'admin' && !hasAdminPermission(auth, 'apiKeys')) {
      return res.status(403).json({ error: 'admin_permission_denied' });
    }

    // without danger access, only their own limited keys
    const ownerId = getOwnerId();
    const requesterIsOwner = Boolean(ownerId && auth?.user?.id === ownerId);
    if (
      auth?.type === 'admin' &&
      !requesterIsOwner &&
      !hasAdminPermission(auth, 'danger')
    ) {
      const key = listApiKeys().find((item) => item.id === req.params.id);
      const ownsAll =
        key?.scope === 'limited' &&
        (key.allowedCounters || []).every(
          (counterId) => getCounter(counterId)?.owner_id === auth.user?.id
        );
      if (key && !ownsAll) {
        return res.status(403).json({ error: 'danger_permission_required' });
      }
    }

    const removed = deleteApiKey(req.params.id);
    if (!removed) {
      return res.status(404).json({ error: 'api_key_not_found' });
    }

    return res.json({ ok: true });
  });
}

module.exports = registerApiKeysRoutes;
