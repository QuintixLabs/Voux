/*
  src/routes/settings/apiKeys.js

  Creating, listing and deleting API keys.
*/

function registerApiKeysRoutes(app, deps) {
  const {
    // Auth guards
    requireAuth,
    authenticateRequest,
    hasAdminPermission,
    getOwnerId,
    getCounter,

    // API keys
    listApiKeys,
    listMemberApiKeys,
    MEMBER_KEYS_LIMIT,
    createApiKey,
    deleteApiKey
  } = deps;

  /* -------------------------------------------------------------------------- */
  /* API keys                                                                   */
  /* -------------------------------------------------------------------------- */
  app.get('/api/api-keys', requireAuth, (req, res) => {
    const auth = authenticateRequest(req);
    if (auth?.type === 'admin' && !hasAdminPermission(auth, 'apiKeys')) {
      return res.status(403).json({ error: 'admin_permission_denied' });
    }
    const keys =
      auth.type === 'admin'
        ? listApiKeys(auth.user.id)
        : listMemberApiKeys(auth.user.id);
    return res.json({ keys });
  });

  app.post('/api/api-keys', requireAuth, (req, res) => {
    const auth = authenticateRequest(req);
    if (auth?.type === 'admin' && !hasAdminPermission(auth, 'apiKeys')) {
      return res.status(403).json({ error: 'admin_permission_denied' });
    }

    const isMember = auth.type === 'user';
    if (
      isMember &&
      listMemberApiKeys(auth.user.id).length >= MEMBER_KEYS_LIMIT
    ) {
      return res.status(400).json({
        error: `You can have up to ${MEMBER_KEYS_LIMIT} API keys. Delete one you don't use.`
      });
    }

    // without danger access, only limited keys for their own counters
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
        scope === 'limited' &&
        (isMember ||
          (!requesterIsOwner && !hasAdminPermission(auth, 'danger')))
      ) {
        const hasForbiddenCounter = [...new Set(allowed)].some((counterId) => {
          const counter = getCounter(counterId);
          return !counter || counter.owner_id !== auth.user?.id;
        });
        if (hasForbiddenCounter) {
          return res.status(403).json({ error: 'forbidden_counter_scope' });
        }
      }

      const result = createApiKey({
        name,
        scope,
        counters: [...new Set(allowed)],
        ownerId: isMember ? auth.user.id : null,
        createdBy: auth.user.id
      });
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

  app.delete('/api/api-keys/:id', requireAuth, (req, res) => {
    const auth = authenticateRequest(req);
    if (auth?.type === 'admin' && !hasAdminPermission(auth, 'apiKeys')) {
      return res.status(403).json({ error: 'admin_permission_denied' });
    }

    // the same keys they see in the list
    const keys =
      auth.type === 'admin'
        ? listApiKeys(auth.user.id)
        : listMemberApiKeys(auth.user.id);
    const key = keys.find((item) => item.id === req.params.id);
    if (!key) return res.status(404).json({ error: 'api_key_not_found' });

    // without danger access, only their own limited keys
    const ownerId = getOwnerId();
    const requesterIsOwner = Boolean(ownerId && auth?.user?.id === ownerId);
    if (
      auth?.type === 'admin' &&
      !key.ownerId &&
      !requesterIsOwner &&
      !hasAdminPermission(auth, 'danger')
    ) {
      const ownsAll =
        key.scope === 'limited' &&
        (key.allowedCounters || []).every(
          (counterId) => getCounter(counterId)?.owner_id === auth.user?.id
        );
      if (!ownsAll) {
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
