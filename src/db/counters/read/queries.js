/*
  src/db/counters/read/queries.js

  Counter listing, filtering, and export helpers.
*/

function createCounterReadHelpers(deps) {
  const {
    // Search + IDs
    normalizeSearch,
    normalizeIdList,

    // Database
    db,
    baseSelectFields,
    listCountersStmt,
    listCountersByOwnerStmt,
    getCounterStmt,

    // Counter helpers
    tagsApi
  } = deps;

/* -------------------------------------------------------------------------- */
/* Query builders                                                             */
/* -------------------------------------------------------------------------- */
function buildCounterQuery({
  search,
  mode,
  tags,
  limit,
  offset,
  count = false,
  idsOnly = false,
  sort = 'newest',
  inactiveBefore = null,
  ownerId = null,
  ids = null,
  searchOwners = false
}) {
  let fields = baseSelectFields;
  if (count) fields = 'COUNT(*) as total';
  else if (idsOnly) fields = 'id';
  let sql = `SELECT ${fields} FROM counters`;
  const conditions = [];
  const params = {};
  const normalized = normalizeSearch(search);
  if (normalized) {
    const places = [
      'LOWER(id) LIKE @pattern',
      'LOWER(label) LIKE @pattern',
      'LOWER(note) LIKE @pattern'
    ];
    if (searchOwners) {
      places.push(
        'owner_id IN (SELECT id FROM users WHERE LOWER(username) LIKE @pattern)'
      );
    }
    conditions.push(`(${places.join(' OR ')})`);
    params.pattern = normalized;
  }

  if (mode === 'unique') conditions.push("count_mode <> 'unlimited'");
  else if (mode === 'unlimited') conditions.push("count_mode = 'unlimited'");

  const tagFilters = Array.isArray(tags) ? tags.filter(Boolean) : [];
  if (tagFilters.length) {
    const placeholders = tagFilters.map((_, idx) => `@tag${idx}`);
    conditions.push(
      `id IN (SELECT DISTINCT counter_id FROM counter_tags WHERE tag_id IN (${placeholders.join(',')}))`
    );
    tagFilters.forEach((tag, idx) => {
      params[`tag${idx}`] = tag;
    });
  }

  if (Number.isFinite(inactiveBefore)) {
    conditions.push(
      'COALESCE((SELECT MAX(last_hit) FROM hits WHERE counter_id = counters.id), created_at) < @inactiveBefore'
    );
    params.inactiveBefore = inactiveBefore;
  }

  if (ownerId) {
    conditions.push('owner_id = @ownerId');
    params.ownerId = ownerId;
  }

  // a key that only works on some counters
  if (ids) {
    conditions.push('id IN (SELECT value FROM json_each(@ids))');
    params.ids = JSON.stringify(ids);
  }
  
  if (conditions.length) sql += ` WHERE ${conditions.join(' AND ')}`;

  if (!count && !idsOnly) {
    let orderBy = 'created_at DESC';
    if (sort === 'oldest') orderBy = 'created_at ASC';
    else if (sort === 'views') orderBy = 'value DESC, created_at DESC';
    else if (sort === 'views_asc') orderBy = 'value ASC, created_at ASC';
    else if (sort === 'last_hit')
      orderBy =
        'COALESCE((SELECT MAX(last_hit) FROM hits WHERE counter_id = counters.id), 0) DESC, created_at DESC';
    sql += ` ORDER BY ${orderBy} LIMIT @limit OFFSET @offset`;
    params.limit = limit;
    params.offset = offset;
  }
  return { sql, params };
}

/* -------------------------------------------------------------------------- */
/* Counter listing                                                            */
/* -------------------------------------------------------------------------- */
function listCounters() {
  return tagsApi.attachTagsToCounters(listCountersStmt.all());
}

function listCountersForOwner(ownerId) {
  if (!ownerId) return [];
  return tagsApi.attachTagsToCounters(listCountersByOwnerStmt.all(ownerId));
}

function listCountersPage(
  limit,
  offset,
  search,
  mode,
  tags,
  sort,
  inactiveBefore,
  ownerId,
  ids,
  searchOwners
) {
  const { sql, params } = buildCounterQuery({
    search,
    mode,
    tags,
    limit,
    offset,
    sort,
    inactiveBefore,
    ownerId,
    ids,
    searchOwners
  });
  const rows = db.prepare(sql).all(params);
  return tagsApi.attachTagsToCounters(rows);
}

function countCounters(
  search,
  mode,
  tags,
  inactiveBefore,
  ownerId,
  ids,
  searchOwners
) {
  const { sql, params } = buildCounterQuery({
    search,
    mode,
    tags,
    count: true,
    inactiveBefore,
    ownerId,
    ids,
    searchOwners
  });
  const { total } = db.prepare(sql).get(params);
  const normalized = typeof total === 'bigint' ? Number(total) : total;
  return Number.isFinite(normalized) ? normalized : 0;
}

// Every match on every page, for "Select all"
function listCounterIds(
  search,
  mode,
  tags,
  inactiveBefore,
  ownerId,
  searchOwners
) {
  const { sql, params } = buildCounterQuery({
    search,
    mode,
    tags,
    idsOnly: true,
    inactiveBefore,
    ownerId,
    searchOwners
  });
  return db.prepare(sql).pluck().all(params);
}

function getCounter(id) {
  const row = getCounterStmt.get(id);
  if (!row) return null;
  const [withTags] = tagsApi.attachTagsToCounters([row]);
  return withTags;
}

/* -------------------------------------------------------------------------- */
/* Counter export                                                             */
/* -------------------------------------------------------------------------- */
function exportCounters(ownerId = null) {
  if (!ownerId) return listCounters();
  return tagsApi.attachTagsToCounters(listCountersByOwnerStmt.all(ownerId));
}

function exportCountersByIds(ids = [], ownerId = null) {
  const normalized = normalizeIdList(ids);
  if (!normalized.length) return [];
  // one JSON list instead of a "?" for each ID, SQLite limits how many fit
  let sql = `SELECT ${baseSelectFields} FROM counters WHERE id IN (SELECT value FROM json_each(?))`;
  const params = [JSON.stringify(normalized)];
  if (ownerId) {
    sql += ' AND owner_id = ?';
    params.push(ownerId);
  }
  sql += ' ORDER BY created_at DESC';
  const rows = db.prepare(sql).all(params);
  return tagsApi.attachTagsToCounters(rows);
}

return {
  // Counter reads
  listCounters,
  listCountersForOwner,
  listCountersPage,
  countCounters,
  listCounterIds,
  getCounter,

  // Counter export
  exportCounters,
  exportCountersByIds
  };
}

module.exports = createCounterReadHelpers;
