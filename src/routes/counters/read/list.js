/*
  src/routes/counters/read/list.js

  Counter read/list endpoints.
*/

function registerCounterReadRoutes(app, deps) {
  const {
    // Auth middleware
    requireAuth,
    requireAuthOrKey,
    authenticateRequest,
    hasAdminPermission,

    // Filter normalization
    normalizeModeFilter,
    normalizeSort,
    normalizeInactiveFilter,
    normalizeTagFilter,
    extractSearchQuery,

    // Pagination + inactivity
    DEFAULT_PAGE_SIZE,
    INACTIVE_THRESHOLD_DAYS,
    DAY_MS,

    // Counter data
    countCounters,
    listCountersPage,
    listCounterIds,
    getUserById,
    isKnownOwner,

    // Counter serialization
    serializeCounterWithStats
  } = deps;

  /* -------------------------------------------------------------------------- */
  /* Filters                                                                    */
  /* -------------------------------------------------------------------------- */
  // Search, mode, tags, owner and sort from the query string
  function readFilters(req) {
    const auth = authenticateRequest(req);
    const key = auth?.type === 'key' ? auth.key : null;
    let ownerId = auth?.type === 'user' ? auth.user.id : key?.ownerId || null;
    const tagOwnerId = key ? key.ownerId : auth?.user?.id || null;
    const keyCounters = key?.scope === 'limited' ? key.allowedCounters : null;
    if (
      auth?.type === 'admin' &&
      String(req.query.owner || '').toLowerCase() === 'me'
    ) {
      ownerId = auth.user.id;
    }

    const modeFilter = normalizeModeFilter(req.query.mode);
    if (req.query.mode !== undefined && !modeFilter) {
      return { error: 'invalid_mode' };
    }
    const sort = normalizeSort(req.query.sort);
    if (req.query.sort !== undefined && !sort) {
      return { error: 'invalid_sort' };
    }
    const inactiveOnly = normalizeInactiveFilter(req.query.inactive);
    if (req.query.inactive !== undefined && inactiveOnly === null) {
      return { error: 'invalid_inactive' };
    }

    const tagFilter = normalizeTagFilter(req.query.tags, tagOwnerId);
    const searchQuery = extractSearchQuery(req.query.q ?? req.query.search);
    const inactiveBefore = inactiveOnly
      ? Date.now() - INACTIVE_THRESHOLD_DAYS * DAY_MS
      : null;

    return {
      auth,
      ownerId,
      tagOwnerId,
      keyCounters,
      modeFilter,
      sort,
      inactiveOnly,
      tagFilter,
      searchQuery,
      inactiveBefore,
      // not for keys, they don't show owners
      searchOwners: auth?.type === 'admin'
    };
  }

  /* -------------------------------------------------------------------------- */
  /* List Counters                                                              */
  /* -------------------------------------------------------------------------- */
  app.get('/api/counters', requireAuthOrKey, (req, res) => {
    const filters = readFilters(req);
    if (filters.error) return res.status(400).json({ error: filters.error });
    const {
      auth,
      ownerId,
      tagOwnerId,
      keyCounters,
      modeFilter,
      sort,
      inactiveOnly,
      tagFilter,
      searchQuery,
      inactiveBefore,
      searchOwners
    } = filters;
    const page = Math.max(parseInt(req.query.page, 10) || 1, 1);
    const pageSizeRaw = parseInt(req.query.pageSize, 10);
    const pageSize = Math.max(
      1,
      Math.min(pageSizeRaw || DEFAULT_PAGE_SIZE, 100)
    );

    const totalOverall = countCounters(
      null,
      null,
      null,
      null,
      ownerId,
      keyCounters
    );
    const totalMatching =
      searchQuery || modeFilter || tagFilter.length || inactiveOnly
        ? countCounters(
            searchQuery,
            modeFilter,
            tagFilter,
            inactiveBefore,
            ownerId,
            keyCounters,
            searchOwners
          )
        : totalOverall;
    const totalPages = Math.max(
      1,
      Math.ceil(Math.max(totalMatching, 1) / pageSize)
    );
    const safePage = Math.min(page, totalPages);
    const offset = (safePage - 1) * pageSize;

    const ownerLabelCache = new Map();
    const resolveOwnerLabel = (id) => {
      if (!id) return '';
      if (ownerLabelCache.has(id)) return ownerLabelCache.get(id);
      const user = getUserById(id);
      const label = user?.username || '';
      ownerLabelCache.set(id, label);
      return label;
    };

    const counters = listCountersPage(
      pageSize,
      offset,
      searchQuery,
      modeFilter,
      tagFilter,
      sort || 'newest',
      inactiveBefore,
      ownerId,
      keyCounters,
      searchOwners
    ).map((counter) => {
      const ownerKnown = isKnownOwner(counter.owner_id);
      const isAdmin = auth?.type === 'admin';
      const isOwner = Boolean(
        counter.owner_id && auth?.user?.id === counter.owner_id
      );
      const canAdminTag = isAdmin && (!counter.owner_id || !ownerKnown);
      const canEditTags = Boolean(isOwner || canAdminTag);
      const canShowTags = Boolean(
        tagOwnerId &&
        ((counter.owner_id && counter.owner_id === tagOwnerId) ||
          (isAdmin && (!counter.owner_id || !ownerKnown)))
      );
      const payload = serializeCounterWithStats(counter, {
        includeNote: true,
        includeTags: canShowTags,
        includeOwner: auth.type !== 'key',
        tagOwnerId: canShowTags ? tagOwnerId : null
      });
      // a key can't change tags, and may be shared with someone
      if (auth.type === 'key') return payload;
      return {
        ...payload,
        canEditTags,
        ownerUsername: counter.owner_id
          ? resolveOwnerLabel(counter.owner_id)
          : ''
      };
    });

    return res.json({
      counters,
      pagination: {
        page: safePage,
        pageSize,
        total: totalMatching,
        totalPages
      },
      query: searchQuery || '',
      totals: {
        overall: totalOverall
      },
      filters: {
        tags: tagFilter
      }
    });
  });

  /* -------------------------------------------------------------------------- */
  /* List Counter IDs                                                           */
  /* -------------------------------------------------------------------------- */
  // Same filters as above, but every page. Only counters the user may change
  app.get('/api/counters/ids', requireAuth, (req, res) => {
    const filters = readFilters(req);
    if (filters.error) return res.status(400).json({ error: filters.error });
    const {
      auth,
      searchQuery,
      modeFilter,
      tagFilter,
      inactiveBefore,
      searchOwners
    } = filters;
    const ownOnly =
      auth?.type === 'admin' && !hasAdminPermission(auth, 'danger');
    const list = (ownerId) =>
      listCounterIds(
        searchQuery,
        modeFilter,
        tagFilter,
        inactiveBefore,
        ownerId,
        searchOwners
      );
    return res.json({ ids: list(ownOnly ? auth.user.id : filters.ownerId) });
  });
}

module.exports = registerCounterReadRoutes;
