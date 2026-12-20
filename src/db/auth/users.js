/*
  src/db/auth/users.js

  User read/write helpers for auth and profile data.
*/

// up to 32 characters, no spaces or hidden characters
function isValidUsername(name) {
  return name.length <= 32 && !/[\s\p{C}]/u.test(name);
}

function createUsersApi(db, helpers, cryptoApi) {
  const { generateId, normalizeUserRow } = helpers;
  const { hashPassword } = cryptoApi;

  /* -------------------------------------------------------------------------- */
  /* User queries                                                               */
  /* -------------------------------------------------------------------------- */
  const listUsersStmt = db.prepare(
    'SELECT id, username, role, display_name, avatar_url, created_at, updated_at, last_login_at FROM users ORDER BY created_at DESC'
  );
  const getUserByIdStmt = db.prepare(
    'SELECT id, username, role, display_name, avatar_url, created_at, updated_at, last_login_at FROM users WHERE id = ?'
  );
  const getUserByUsernameStmt = db.prepare(
    'SELECT id, username, role, display_name, avatar_url, password_hash, created_at, updated_at, last_login_at FROM users WHERE username = ?'
  );
  const getOwnerUserStmt = db.prepare(
    "SELECT id, username, role, display_name, avatar_url, created_at, updated_at, last_login_at FROM users WHERE role = 'admin' ORDER BY created_at ASC LIMIT 1"
  );
  const insertUserStmt = db.prepare(`
    INSERT INTO users (id, username, password_hash, role, display_name, avatar_url, created_at, updated_at, last_login_at)
    VALUES (@id, @username, @password_hash, @role, @display_name, @avatar_url, @created_at, @updated_at, NULL)
  `);
  const updateUserStmt = db.prepare(`
    UPDATE users
    SET username = @username,
        role = @role,
        display_name = @display_name,
        avatar_url = @avatar_url,
        password_hash = COALESCE(@password_hash, password_hash),
        updated_at = @updated_at
    WHERE id = @id
  `);
  const updateUserLoginStmt = db.prepare(
    'UPDATE users SET last_login_at = ? WHERE id = ?'
  );
  // the ones for the whole instance, a member can't have those
  const deleteAdminKeysStmt = db.prepare(
    'DELETE FROM api_keys WHERE created_by = ? AND owner_id IS NULL'
  );
  const deleteUserStmt = db.prepare('DELETE FROM users WHERE id = ?');
  const countUsersStmt = db.prepare('SELECT COUNT(*) as total FROM users');
  const countAdminsStmt = db.prepare(
    "SELECT COUNT(*) as total FROM users WHERE role = 'admin'"
  );

  /* -------------------------------------------------------------------------- */
  /* User reads                                                                 */
  /* -------------------------------------------------------------------------- */
  function listUsers() {
    return listUsersStmt.all().map(normalizeUserRow);
  }

  function getOwnerUser() {
    const row = getOwnerUserStmt.get();
    return row ? normalizeUserRow(row) : null;
  }

  function getUserById(id) {
    const row = getUserByIdStmt.get(id);
    return row ? normalizeUserRow(row) : null;
  }

  function getUserByUsername(username) {
    if (!username) return null;
    return getUserByUsernameStmt.get(String(username).toLowerCase()) || null;
  }

  /* -------------------------------------------------------------------------- */
  /* User writes                                                                */
  /* -------------------------------------------------------------------------- */
  function createUser({
    username,
    password,
    role = 'user',
    displayName = '',
    avatarUrl = ''
  }) {
    const safeUsername = String(username || '')
      .trim()
      .toLowerCase();
    if (!safeUsername) throw new Error('username_required');
    if (!isValidUsername(safeUsername)) throw new Error('invalid_username');
    if (getUserByUsername(safeUsername)) throw new Error('username_exists');

    const passwordHash = hashPassword(password);
    const now = Date.now();
    const user = {
      id: generateId(12),
      username: safeUsername,
      password_hash: passwordHash,
      role: role === 'admin' ? 'admin' : 'user',
      display_name: displayName
        ? String(displayName).trim().slice(0, 80)
        : null,
      avatar_url: avatarUrl ? String(avatarUrl).trim().slice(0, 3000000) : null,
      created_at: now,
      updated_at: now
    };
    insertUserStmt.run(user);
    return normalizeUserRow(user);
  }

  function updateUser(
    id,
    { role, displayName, avatarUrl, password, username }
  ) {
    const existing = getUserByIdStmt.get(id);
    if (!existing) return null;

    const nextUsername =
      username !== undefined
        ? String(username || '')
            .trim()
            .toLowerCase()
        : existing.username;
    if (!nextUsername) throw new Error('username_required');
    if (nextUsername !== existing.username) {
      if (!isValidUsername(nextUsername)) throw new Error('invalid_username');
      const taken = getUserByUsername(nextUsername);
      if (taken && taken.id !== existing.id) throw new Error('username_exists');
    }

    const payload = {
      id,
      username: nextUsername,
      role:
        role !== undefined
          ? role === 'admin'
            ? 'admin'
            : 'user'
          : existing.role,
      display_name:
        displayName !== undefined
          ? String(displayName || '')
              .trim()
              .slice(0, 80) || null
          : existing.display_name,
      avatar_url:
        avatarUrl !== undefined
          ? String(avatarUrl || '')
              .trim()
              .slice(0, 3000000) || null
          : existing.avatar_url,
      password_hash: password ? hashPassword(password) : null,
      updated_at: Date.now()
    };
    updateUserStmt.run(payload);
    if (existing.role === 'admin' && payload.role !== 'admin') {
      deleteAdminKeysStmt.run(id);
    }
    return getUserById(id);
  }

  /* -------------------------------------------------------------------------- */
  /* User counts                                                                */
  /* -------------------------------------------------------------------------- */
  function countUsers() {
    const { total } = countUsersStmt.get();
    const normalized = typeof total === 'bigint' ? Number(total) : total;
    return Number.isFinite(normalized) ? normalized : 0;
  }

  function countAdmins() {
    const { total } = countAdminsStmt.get();
    const normalized = typeof total === 'bigint' ? Number(total) : total;
    return Number.isFinite(normalized) ? normalized : 0;
  }

  return {
    // User reads
    listUsers,
    getOwnerUser,
    getUserById,
    getUserByUsername,

    // User writes
    createUser,
    updateUser,

    // User counts
    countUsers,
    countAdmins,

    // Shared statements
    _stmts: {
      deleteUserStmt,
      updateUserLoginStmt
    }
  };
}

module.exports = createUsersApi;
