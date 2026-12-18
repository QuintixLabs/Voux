/*
  src/db/counters/write/mutations.js

  Counter create, hit, update, and delete helpers.
*/

function createCounterMutationHelpers(deps) {
  const {
    // IDs + modes
    generateId,
    parseRequestedMode,

    // Database
    db,
    getCounterStmt,
    insertCounterStmt,
    incrementCounterStmt,
    getHitStmt,
    upsertHitStmt,
    updateCounterValueStmt,
    updateCounterMetaStmt,
    deleteCounterStmt,

    // Counter helpers
    recordDailyHit,
    visitorKey,
    tagsApi
  } = deps;

  let unlimitedThrottleMs = 0;

/* -------------------------------------------------------------------------- */
/* Counter hit transactions                                                   */
/* -------------------------------------------------------------------------- */
const recordHitTx = db.transaction((counterId, ip, now) => {
  const counter = getCounterStmt.get(counterId);
  if (!counter) return null;
  const effectiveCooldownMs =
    counter.count_mode === 'unlimited' ? unlimitedThrottleMs : null;

  let shouldIncrement = true;
  if (ip) {
    const existingHit = getHitStmt.get(counterId, ip);
    if (existingHit) {
      const lastHitTs =
        typeof existingHit.last_hit === 'bigint'
          ? Number(existingHit.last_hit)
          : existingHit.last_hit;
      if (effectiveCooldownMs === null) shouldIncrement = false;
      else if (effectiveCooldownMs > 0)
        shouldIncrement = now - lastHitTs >= effectiveCooldownMs;
    }
  }

  if (shouldIncrement) {
    incrementCounterStmt.run(counterId);
    if (ip) upsertHitStmt.run(counterId, ip, now);
    recordDailyHit(counterId, now);
  }

  const updated = getCounterStmt.get(counterId);
  return { counter: updated, incremented: shouldIncrement };
});

/* -------------------------------------------------------------------------- */
/* Counter create/update/delete                                               */
/* -------------------------------------------------------------------------- */
function createCounter({
  label,
  theme = 'plain',
  note = null,
  startValue,
  mode,
  tags = [],
  ownerId = null
}) {
  let initialValue = 0n;
  if (typeof startValue === 'bigint')
    initialValue = startValue >= 0n ? startValue : 0n;
  else if (
    typeof startValue === 'number' &&
    Number.isFinite(startValue) &&
    startValue >= 0
  )
    initialValue = BigInt(Math.floor(startValue));

  const modeResult = parseRequestedMode(mode);
  if (modeResult.error) throw new Error(modeResult.error);

  const counter = {
    id: generateId(8),
    label,
    theme,
    note: typeof note === 'string' && note.trim() ? note.trim() : null,
    value: initialValue,
    created_at: Date.now(),
    count_mode: modeResult.mode,
    owner_id: ownerId || null
  };
  insertCounterStmt.run(counter);
  counter.tags = tagsApi.replaceCounterTags(
    counter.id,
    tags,
    counter.owner_id
  );
  return counter;
}

// "Every visit" counters only need to remember a visitor until the throttle is
// over, so older rows are removed once an hour. The newest row of each counter
// stays, it's the counter's "last hit". "Unique" counters keep theirs, that's
// how they know who already counted
const PRUNE_EVERY_MS = 60 * 60 * 1000;
const PRUNE_KEEP_MS = 2 * 24 * 60 * 60 * 1000;
const pruneEveryVisitHitsStmt = db.prepare(`
  DELETE FROM hits
  WHERE last_hit < @cutoff
    AND ip != 'import'
    AND counter_id IN (SELECT id FROM counters WHERE count_mode = 'unlimited')
    AND rowid NOT IN (
      SELECT (SELECT h.rowid FROM hits h WHERE h.counter_id = c.id ORDER BY h.last_hit DESC LIMIT 1)
      FROM counters c WHERE c.count_mode = 'unlimited'
    )
`);
let nextPruneAt = 0;

function pruneEveryVisitHits(now = Date.now()) {
  nextPruneAt = now + PRUNE_EVERY_MS;
  const keepMs = Math.max(PRUNE_KEEP_MS, unlimitedThrottleMs);
  return pruneEveryVisitHitsStmt.run({ cutoff: now - keepMs }).changes;
}

function recordHit(counterId, ip) {
  const now = Date.now();
  if (now >= nextPruneAt) {
    try {
      pruneEveryVisitHits(now);
    } catch (error) {
      console.warn('Failed to clean up old hits', error.message);
    }
  }
  return recordHitTx(counterId, visitorKey(ip || 'unknown'), now);
}

function updateCounterValue(id, value) {
  return updateCounterValueStmt.run(value, id).changes > 0;
}

function updateCounterMetadata(
  id,
  { label, value, note, tags, ownerId = null }
) {
  const result = updateCounterMetaStmt.run({
    id,
    label,
    value,
    note: note || null
  });
  if (Array.isArray(tags)) {
    tagsApi.replaceCounterTags(id, tags, ownerId);
  }
  return result.changes > 0;
}

function deleteCounter(id) {
  return deleteCounterStmt.run(id).changes > 0;
}

// One transaction, so a long list is one write to the disk and not thousands
const deleteCountersByIds = db.transaction((ids) =>
  ids.reduce((deleted, id) => deleted + (deleteCounter(id) ? 1 : 0), 0)
);

const replaceTagsByIds = db.transaction((ids, tags, ownerId) => {
  ids.forEach((id) => tagsApi.replaceCounterTags(id, tags, ownerId));
});

// Only adds: the tags a counter already has stay, and one it already has
// is not added twice
const addCounterTagStmt = db.prepare(
  'INSERT OR IGNORE INTO counter_tags (counter_id, tag_id) VALUES (?, ?)'
);
// Only removes these tags, the counters keep their other ones
const removeCounterTagStmt = db.prepare(
  'DELETE FROM counter_tags WHERE counter_id = ? AND tag_id = ?'
);
const removeTagsByIds = db.transaction((ids, tags) => {
  const tagIds = (Array.isArray(tags) ? tags : []).filter(
    (tag) => typeof tag === 'string' && tag
  );
  ids.forEach((id) => {
    tagIds.forEach((tagId) => removeCounterTagStmt.run(id, tagId));
  });
});

const addTagsByIds = db.transaction((ids, tags, ownerId) => {
  const tagIds = tagsApi.filterTagIds(Array.isArray(tags) ? tags : [], ownerId);
  ids.forEach((id) => {
    tagIds.forEach((tagId) => addCounterTagStmt.run(id, tagId));
  });
});

function setUnlimitedThrottle(seconds) {
  const value = Number(seconds);
  if (!Number.isFinite(value) || value <= 0) {
    unlimitedThrottleMs = 0;
  } else {
    unlimitedThrottleMs = Math.round(value);
  }
}

return {
  // Counter CRUD
  createCounter,
  recordHit,
  updateCounterValue,
  updateCounterMetadata,
  deleteCounter,
  deleteCountersByIds,
  replaceTagsByIds,
  addTagsByIds,
  removeTagsByIds,

  // Counter mode settings
  setUnlimitedThrottle
  };
}

module.exports = createCounterMutationHelpers;
