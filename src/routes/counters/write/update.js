/*
  src/routes/counters/write/update.js

  Changing or deleting one counter.
*/

function registerCounterUpdateRoutes(app, deps) {
  const {
    // Auth + access
    requireAuthOrKey,
    authenticateRequest,
    hasAdminPermission,
    hasCounterAccess,
    isKnownOwner,

    // Counter reads + validation
    getCounter,
    validateCounterValue,
    filterTagIds,
    serializeCounterWithStats,
    LABEL_LIMIT,
    NOTE_LIMIT,

    // Counter writes
    deleteCounter,
    updateCounterValue,
    updateCounterMetadata
  } = deps;

  /* -------------------------------------------------------------------------- */
  /* Delete Counter                                                             */
  /* -------------------------------------------------------------------------- */
  app.delete('/api/counters/:id', requireAuthOrKey, (req, res) => {
    const counter = getCounter(req.params.id);
    if (!counter) {
      return res.status(404).json({ error: 'counter_not_found' });
    }

    if (
      req.auth?.type === 'admin' &&
      !hasAdminPermission(req.auth, 'danger') &&
      counter.owner_id !== req.auth.user?.id
    ) {
      return res.status(403).json({ error: 'admin_permission_denied' });
    }

    if (!hasCounterAccess(req.auth, counter)) {
      return res.status(403).json({ error: 'forbidden' });
    }
    
    const removed = deleteCounter(req.params.id);
    if (!removed) {
      return res.status(404).json({ error: 'counter_not_found' });
    }
    return res.json({ ok: true });
  });

  /* -------------------------------------------------------------------------- */
  /* Set Counter Value                                                          */
  /* -------------------------------------------------------------------------- */
  app.post('/api/counters/:id/value', requireAuthOrKey, (req, res) => {
    const { value } = req.body || {};
    const validation = validateCounterValue(value);
    if (validation.error) {
      return res
        .status(400)
        .json({ error: validation.error, message: validation.message });
    }

    const counter = getCounter(req.params.id);
    if (!counter) {
      return res.status(404).json({ error: 'counter_not_found' });
    }

    if (
      req.auth?.type === 'admin' &&
      !hasAdminPermission(req.auth, 'danger') &&
      counter.owner_id !== req.auth.user?.id
    ) {
      return res.status(403).json({ error: 'admin_permission_denied' });
    }

    if (!hasCounterAccess(req.auth, counter)) {
      return res.status(403).json({ error: 'forbidden' });
    }

    const updated = updateCounterValue(req.params.id, validation.value);
    if (!updated) {
      return res.status(404).json({ error: 'counter_not_found' });
    }
    return res.json({ ok: true });
  });

  /* -------------------------------------------------------------------------- */
  /* Update Counter Metadata                                                    */
  /* -------------------------------------------------------------------------- */
  app.patch('/api/counters/:id', requireAuthOrKey, (req, res) => {
    const counter = getCounter(req.params.id);
    if (!counter) {
      return res.status(404).json({ error: 'counter_not_found' });
    }

    if (
      req.auth?.type === 'admin' &&
      !hasAdminPermission(req.auth, 'danger') &&
      counter.owner_id !== req.auth.user?.id
    ) {
      return res.status(403).json({ error: 'admin_permission_denied' });
    }

    if (!hasCounterAccess(req.auth, counter)) {
      return res.status(403).json({ error: 'forbidden' });
    }

    const auth = authenticateRequest(req);
    const isAdmin = auth?.type === 'admin';
    const ownerKnown = isKnownOwner(counter.owner_id);
    const isOwner = Boolean(
      counter.owner_id && auth?.user?.id === counter.owner_id
    );
    const canAdminTag = isAdmin && (!counter.owner_id || !ownerKnown);
    const tagOwnerId = isOwner
      ? counter.owner_id
      : canAdminTag
        ? auth.user.id
        : null;
    const canEditTags = Boolean(isOwner || canAdminTag);
    const { label, value, note, tags } = req.body || {};
    const nextLabel =
      typeof label === 'string'
        ? label.trim().slice(0, LABEL_LIMIT)
        : typeof counter.label === 'string'
          ? counter.label.trim().slice(0, LABEL_LIMIT)
          : '';
    let nextValue = counter.value;
    if (value !== undefined) {
      const validation = validateCounterValue(value);
      if (validation.error) {
        return res
          .status(400)
          .json({ error: validation.error, message: validation.message });
      }
      nextValue = validation.value;
    }

    let nextNote = note;
    if (typeof nextNote === 'string') {
      nextNote = nextNote.trim().slice(0, NOTE_LIMIT);
    } else if (nextNote === undefined || nextNote === null) {
      nextNote = counter.note || '';
    } else {
      nextNote = '';
    }

    let nextTagIds = Array.isArray(counter.tags) ? [...counter.tags] : [];
    let includeTagsPatch = false;
    if (tags !== undefined && canEditTags) {
      nextTagIds = filterTagIds(Array.isArray(tags) ? tags : [], tagOwnerId);
      includeTagsPatch = true;
    }

    const stored = updateCounterMetadata(req.params.id, {
      label: nextLabel,
      value: nextValue,
      note: nextNote || null,
      tags: includeTagsPatch ? nextTagIds : undefined,
      ownerId: tagOwnerId
    });
    if (!stored) {
      return res.status(500).json({ error: 'update_failed' });
    }

    const updated = getCounter(req.params.id);
    const canShowTags = Boolean(
      tagOwnerId &&
      ((counter.owner_id && auth?.type && auth.user?.id === tagOwnerId) ||
        (isAdmin && (!counter.owner_id || !ownerKnown)))
    );
    return res.json({
      counter: serializeCounterWithStats(updated, {
        includeNote: true,
        includeTags: canShowTags,
        tagOwnerId: canShowTags ? tagOwnerId : null
      })
    });
  });
}

module.exports = registerCounterUpdateRoutes;
