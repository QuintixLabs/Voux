/*
  src/routes/counters/write/bulk.js

  Actions on many counters at once: delete, tags, delete all and inactive cleanup.
*/

function registerCounterBulkRoutes(app, deps) {
  const {
    // Auth + access
    requireAuth,
    requireAdmin,
    authenticateRequest,
    hasAdminPermission,
    hasCounterAccess,
    getOwnerId,
    isKnownOwner,

    // Counter reads + validation
    normalizeModeFilter,
    normalizeIdsInput,
    exportCountersByIds,
    INACTIVE_THRESHOLD_DAYS,

    // Counter writes
    deleteCountersByIds,
    replaceTagsByIds,
    addTagsByIds,
    removeTagsByIds,
    deleteCountersByOwnerAndMode,
    deleteCountersByOwner,
    deleteCountersByMode,
    deleteAllCounters,
    deleteInactiveCountersOlderThan,
    deleteInactiveCountersOlderThanForOwner
  } = deps;

  /* -------------------------------------------------------------------------- */
  /* Shared check                                                               */
  /* -------------------------------------------------------------------------- */
  function canChangeCounter(auth, counter) {
    if (
      auth?.type === 'admin' &&
      !hasAdminPermission(auth, 'danger') &&
      counter.owner_id !== auth.user?.id
    ) {
      return false;
    }
    return hasCounterAccess(auth, counter);
  }

  /* -------------------------------------------------------------------------- */
  /* Bulk Delete                                                                */
  /* -------------------------------------------------------------------------- */
  app.post('/api/counters/bulk-delete', requireAuth, (req, res) => {
    const auth = authenticateRequest(req);
    const ids = normalizeIdsInput(req.body?.ids);
    if (!ids.length) {
      return res.status(400).json({ error: 'ids_required' });
    }

    const allowedIds = exportCountersByIds(ids)
      .filter((counter) => canChangeCounter(auth, counter))
      .map((counter) => counter.id);
    return res.json({ ok: true, deleted: deleteCountersByIds(allowedIds) });
  });

  /* -------------------------------------------------------------------------- */
  /* Bulk Tags                                                                  */
  /* -------------------------------------------------------------------------- */
  // Replaces the tags. Sends back the old ones, so the dashboard can undo it
  app.post('/api/counters/bulk-tags', requireAuth, (req, res) => {
    const auth = authenticateRequest(req);
    const ids = normalizeIdsInput(req.body?.ids);
    if (!ids.length) {
      return res.status(400).json({ error: 'ids_required' });
    }
    if (!Array.isArray(req.body?.tags)) {
      return res.status(400).json({ error: 'tags_required' });
    }

    // admins can also tag counters that have no owner
    const ownerKnown = new Map();
    const canEditTags = (ownerId) => {
      if (ownerId && ownerId === auth.user?.id) return true;
      if (auth.type !== 'admin') return false;
      if (!ownerId) return true;
      if (!ownerKnown.has(ownerId))
        ownerKnown.set(ownerId, isKnownOwner(ownerId));
      return !ownerKnown.get(ownerId);
    };
    const counters = exportCountersByIds(ids).filter(
      (counter) =>
        canChangeCounter(auth, counter) && canEditTags(counter.owner_id)
    );
    // "add" keeps the tags they already have, "remove" takes only these off,
    // anything else replaces them
    const mode = req.body?.mode;
    const applyTags =
      mode === 'add'
        ? addTagsByIds
        : mode === 'remove'
          ? removeTagsByIds
          : replaceTagsByIds;
    applyTags(
      counters.map((counter) => counter.id),
      req.body.tags,
      auth.user.id
    );
    return res.json({
      ok: true,
      updated: counters.length,
      previous: counters.map(({ id, tags }) => ({ id, tags }))
    });
  });

  /* -------------------------------------------------------------------------- */
  /* Delete All / Filtered Counters                                             */
  /* -------------------------------------------------------------------------- */
  app.delete('/api/counters', requireAuth, (req, res) => {
    const auth = authenticateRequest(req);
    const modeFilter = normalizeModeFilter(req.query.mode);
    if (req.query.mode !== undefined && !modeFilter) {
      return res.status(400).json({ error: 'invalid_mode' });
    }

    const ownerOnly =
      auth?.type === 'admin' &&
      String(req.query.owner || '').toLowerCase() === 'me';
    if (
      auth?.type === 'admin' &&
      !hasAdminPermission(auth, 'danger') &&
      !ownerOnly
    ) {
      return res.status(403).json({ error: 'admin_permission_denied' });
    }

    if (auth?.type === 'user' || ownerOnly) {
      const ownerId = auth.user.id;
      if (modeFilter) {
        const deletedFiltered = deleteCountersByOwnerAndMode(
          ownerId,
          modeFilter
        );
        return res.json({
          ok: true,
          deleted: deletedFiltered,
          mode: modeFilter
        });
      }
      const deletedCount = deleteCountersByOwner(ownerId);
      return res.json({ ok: true, deleted: deletedCount });
    }
    
    if (modeFilter) {
      const deletedFiltered = deleteCountersByMode(modeFilter);
      return res.json({ ok: true, deleted: deletedFiltered, mode: modeFilter });
    }

    const deletedCount = deleteAllCounters();
    return res.json({ ok: true, deleted: deletedCount });
  });

  /* -------------------------------------------------------------------------- */
  /* Counter cleanup                                                            */
  /* -------------------------------------------------------------------------- */
  app.post('/api/counters/purge-inactive', requireAdmin, (req, res) => {
    const auth = authenticateRequest(req);

    const requestedDays = Number(req.body?.days);
    const safeDays = Math.max(
      1,
      Number.isFinite(requestedDays)
        ? Math.round(requestedDays)
        : INACTIVE_THRESHOLD_DAYS
    );
    const ownerId = getOwnerId();
    const requesterIsOwner = Boolean(ownerId && auth?.user?.id === ownerId);
    const canDanger = auth?.type === 'admin' && hasAdminPermission(auth, 'danger');
    const removed =
      requesterIsOwner || canDanger
        ? deleteInactiveCountersOlderThan(safeDays)
        : deleteInactiveCountersOlderThanForOwner(safeDays, auth?.user?.id);
    return res.json({
      ok: true,
      removed,
      days: safeDays,
      scope: requesterIsOwner || canDanger ? 'global' : 'own'
    });
  });
}

module.exports = registerCounterBulkRoutes;
