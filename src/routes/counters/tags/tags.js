/*
  src/routes/counters/tags/tags.js

  Each user's own tags.
*/

function registerTagsRoutes(app, deps) {
  const {
    // Auth guards
    requireAuth,
    authenticateRequest,

    // Tags
    TAG_LIMIT,
    listTagCatalog,
    addTagToCatalog,
    updateTagInCatalog,
    removeTagFromCatalog,
    removeTagAssignments
  } = deps;

  /* -------------------------------------------------------------------------- */
  /* Tags                                                                       */
  /* -------------------------------------------------------------------------- */
  app.get('/api/tags', requireAuth, (req, res) => {
    const auth = authenticateRequest(req);

    if (!auth || auth.type === 'key') {
      return res.status(401).json({ error: 'unauthorized' });
    }
    
    return res.json({ tags: listTagCatalog(auth.user.id) });
  });

  app.post('/api/tags', requireAuth, (req, res) => {
    const auth = authenticateRequest(req);
    if (!auth || auth.type === 'key') {
      return res.status(401).json({ error: 'unauthorized' });
    }
    
    const { name, color } = req.body || {};
    try {
      const tag = addTagToCatalog({ name, color, ownerId: auth.user.id });
      return res.status(201).json({ tag });
    } catch (error) {
      if (error.message === 'tag_exists') {
        return res.status(409).json({ error: 'Tag already exists.' });
      }

      if (error.message === 'name_required') {
        return res.status(400).json({ error: 'Tag name required.' });
      }

      if (error.message === 'tag_limit') {
        return res.status(400).json({
          error: `You can only create up to ${TAG_LIMIT} tags. Delete an existing tag first.`
        });
      }
      
      return res.status(400).json({
        error: error.message || 'Failed to create tag.'
      });
    }
  });

  app.patch('/api/tags/:id', requireAuth, (req, res) => {
    const auth = authenticateRequest(req);
    if (!auth || auth.type === 'key') {
      return res.status(401).json({ error: 'unauthorized' });
    }

    const tagId = String(req.params.id || '').trim();
    if (!tagId) {
      return res.status(400).json({ error: 'tag_id_required' });
    }
    
    const { name, color } = req.body || {};
    try {
      const updated = updateTagInCatalog(tagId, { name, color }, auth.user.id);
      if (!updated) {
        return res.status(404).json({ error: 'tag_not_found' });
      }
      return res.json({ tag: updated });
    } catch (error) {
      if (error.message === 'tag_exists') {
        return res.status(409).json({ error: 'Tag already exists.' });
      }

      if (error.message === 'name_required') {
        return res.status(400).json({ error: 'Tag name required.' });
      }

      return res.status(400).json({
        error: error.message || 'Failed to update tag.'
      });
    }
  });

  app.delete('/api/tags/:id', requireAuth, (req, res) => {
    const auth = authenticateRequest(req);
    if (!auth || auth.type === 'key') {
      return res.status(401).json({ error: 'unauthorized' });
    }

    const tagId = String(req.params.id || '').trim();
    if (!tagId) {
      return res.status(400).json({ error: 'tag_id_required' });
    }

    const removed = removeTagFromCatalog(tagId, auth.user.id);
    if (!removed) {
      return res.status(404).json({ error: 'tag_not_found' });
    }
    
    const cleared = removeTagAssignments(tagId);
    return res.json({ ok: true, removed, cleared });
  });
}

module.exports = registerTagsRoutes;
