/*
  src/db/auth/sessions.js

  Session create/find/delete helpers and user session cleanup.
*/

const crypto = require('crypto');

function createSessionsApi(db, helpers, cryptoApi, usersApi) {
  const { generateId, DAY_MS } = helpers;
  const { hashToken } = cryptoApi;

  /* -------------------------------------------------------------------------- */
  /* Session queries                                                            */
  /* -------------------------------------------------------------------------- */
  const insertSessionStmt = db.prepare(`
    INSERT INTO sessions (id, user_id, token_hash, created_at, expires_at)
    VALUES (@id, @user_id, @token_hash, @created_at, @expires_at)
  `);
  const getSessionByHashStmt = db.prepare(
    'SELECT id, user_id, token_hash, created_at, expires_at FROM sessions WHERE token_hash = ?'
  );
  const deleteSessionByHashStmt = db.prepare(
    'DELETE FROM sessions WHERE token_hash = ?'
  );
  const deleteSessionsByUserStmt = db.prepare(
    'DELETE FROM sessions WHERE user_id = ?'
  );
  const clearUserCountersStmt = db.prepare(
    'UPDATE counters SET owner_id = NULL WHERE owner_id = ?'
  );
  const clearUserCounterTagsStmt = db.prepare(
    'DELETE FROM counter_tags WHERE tag_id IN (SELECT id FROM tags WHERE owner_id = ?)'
  );
  const deleteUserTagsStmt = db.prepare('DELETE FROM tags WHERE owner_id = ?');
  const deleteUserApiKeysStmt = db.prepare(
    'DELETE FROM api_keys WHERE owner_id = @id OR created_by = @id'
  );

  /* -------------------------------------------------------------------------- */
  /* User cleanup                                                               */
  /* -------------------------------------------------------------------------- */
  // Their counters stay, without an owner
  const deleteUser = db.transaction((id) => {
    const result = usersApi._stmts.deleteUserStmt.run(id);
    if (!result.changes) return false;
    clearUserCountersStmt.run(id);
    clearUserCounterTagsStmt.run(id);
    deleteUserTagsStmt.run(id);
    deleteUserApiKeysStmt.run({ id });
    deleteSessionsByUserStmt.run(id);
    return true;
  });

  /* -------------------------------------------------------------------------- */
  /* Session CRUD                                                               */
  /* -------------------------------------------------------------------------- */
  // clears expired sessions on each login
  const deleteExpiredSessionsStmt = db.prepare(
    'DELETE FROM sessions WHERE expires_at < ?'
  );

  function createSession(userId, ttlMs) {
    deleteExpiredSessionsStmt.run(Date.now());
    const token = crypto.randomBytes(24).toString('hex');
    const now = Date.now();
    const session = {
      id: generateId(16),
      user_id: userId,
      token_hash: hashToken(token),
      created_at: now,
      expires_at: now + Math.max(1, Number(ttlMs) || 0)
    };
    insertSessionStmt.run(session);
    return { token, session };
  }

  function findSession(token) {
    if (!token) return null;
    const row = getSessionByHashStmt.get(hashToken(token));
    if (!row) return null;
    const expiresAt =
      typeof row.expires_at === 'bigint'
        ? Number(row.expires_at)
        : row.expires_at;
    if (expiresAt && expiresAt < Date.now()) {
      deleteSessionByHashStmt.run(hashToken(token));
      return null;
    }
    return row;
  }

  // Starts the time over, at most once a day. True when it did
  const renewSessionStmt = db.prepare(
    'UPDATE sessions SET expires_at = ? WHERE token_hash = ? AND expires_at < ?'
  );
  function renewSession(token, ttlMs) {
    if (!token) return false;
    const next = Date.now() + ttlMs;
    const result = renewSessionStmt.run(next, hashToken(token), next - DAY_MS);
    return result.changes > 0;
  }

  // Logs a user out everywhere, or everywhere but this browser
  const deleteOtherSessionsStmt = db.prepare(
    'DELETE FROM sessions WHERE user_id = ? AND token_hash != ?'
  );
  function deleteUserSessions(userId, exceptToken = '') {
    if (!userId) return 0;
    return exceptToken
      ? deleteOtherSessionsStmt.run(userId, hashToken(exceptToken)).changes
      : deleteSessionsByUserStmt.run(userId).changes;
  }

  function deleteSession(token) {
    if (!token) return false;
    const result = deleteSessionByHashStmt.run(hashToken(token));
    return result.changes > 0;
  }

  /* -------------------------------------------------------------------------- */
  /* User login bookkeeping                                                     */
  /* -------------------------------------------------------------------------- */
  function recordUserLogin(userId) {
    usersApi._stmts.updateUserLoginStmt.run(Date.now(), userId);
  }

  return {
    // Session CRUD
    createSession,
    findSession,
    renewSession,
    deleteSession,
    deleteUserSessions,

    // User login bookkeeping
    recordUserLogin,

    // User cleanup
    deleteUser
  };
}

module.exports = createSessionsApi;
