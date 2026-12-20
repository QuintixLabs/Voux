/*
  src/routes/auth/profile.js

  Logged-in profile routes.
*/

const { checkPassword } = require('../../services/auth/passwords');
const createConfirm = require('../../services/auth/confirm');

function registerProfileRoutes(app, deps) {
  const {
    // Auth middleware
    requireAuth,
    authenticateRequest,

    // User serialization + permissions
    getOwnerId,
    serializeUser,
    getEffectiveAdminPermissions,

    // User lookup + verification
    getUserByUsername,
    resolveAvatarUrl,

    // User updates
    updateUser,
    deleteUser,

    // Sessions
    deleteUserSessions,
    getSessionToken,
    clearSessionCookie
  } = deps;
  const { confirmPassword } = createConfirm(deps);

  /* -------------------------------------------------------------------------- */
  /* Read Profile                                                               */
  /* -------------------------------------------------------------------------- */
  app.get('/api/profile', requireAuth, (req, res) => {
    const auth = authenticateRequest(req);
    if (!auth || auth.type === 'key') {
      return res.status(401).json({ error: 'unauthorized' });
    }

    const ownerId = getOwnerId();
    const user = serializeUser(auth.user, ownerId);
    const adminPermissions =
      auth.type === 'admin'
        ? getEffectiveAdminPermissions(auth.user?.id)
        : null;
    return res.json({ user, adminPermissions });
  });

  /* -------------------------------------------------------------------------- */
  /* Update Profile                                                             */
  /* -------------------------------------------------------------------------- */
  app.patch('/api/profile', requireAuth, (req, res) => {
    const auth = authenticateRequest(req);
    if (!auth || auth.type === 'key') {
      return res.status(401).json({ error: 'unauthorized' });
    }
    
    const { displayName, avatarUrl, currentPassword, newPassword, username } =
      req.body || {};
    if (username !== undefined && !String(username || '').trim()) {
      return res.status(400).json({ error: 'username_required' });
    }

    if (
      username !== undefined &&
      String(username).trim().toLowerCase() === auth.user.username
    ) {
      return res.status(400).json({ error: 'username_unchanged' });
    }

    let password = null;
    const userRow = getUserByUsername(auth.user.username);
    const usernameChange =
      username !== undefined &&
      String(username).trim().toLowerCase() !== auth.user.username;
    if (
      (usernameChange || newPassword) &&
      !confirmPassword(req, res, userRow, currentPassword)
    ) {
      return undefined;
    }

    if (newPassword) {
      const problem = checkPassword(
        newPassword,
        username !== undefined ? username : auth.user.username
      );
      if (problem) {
        return res.status(400).json({ error: problem });
      }
      password = String(newPassword);
    }

    const avatarResult = resolveAvatarUrl(
      auth.user.id,
      avatarUrl,
      userRow?.avatar_url
    );
    if (avatarResult.error) {
      return res.status(400).json({ error: avatarResult.error });
    }
    
    try {
      const updated = updateUser(auth.user.id, {
        displayName,
        avatarUrl: avatarResult.value,
        password,
        username
      });
      if (!updated) {
        return res.status(404).json({ error: 'user_not_found' });
      }
      // logs out every other browser
      if (password) deleteUserSessions(auth.user.id, getSessionToken(req));
      const ownerId = getOwnerId();
      return res.json({ user: serializeUser(updated, ownerId) });
    } catch (error) {
      if (error.message === 'username_exists') {
        return res.status(409).json({ error: 'username_exists' });
      }
      if (error.message === 'invalid_username') {
        return res.status(400).json({ error: 'invalid_username' });
      }
      if (error.message === 'username_required') {
        return res.status(400).json({ error: 'username_required' });
      }
      return res.status(400).json({ error: 'failed_to_update_user' });
    }
  });

  /* -------------------------------------------------------------------------- */
  /* Delete Account                                                             */
  /* -------------------------------------------------------------------------- */
  app.delete('/api/profile', requireAuth, (req, res) => {
    const auth = authenticateRequest(req);
    if (!auth || auth.type === 'key') {
      return res.status(401).json({ error: 'unauthorized' });
    }
    if (auth.user.id === getOwnerId()) {
      return res.status(403).json({ error: 'owner_locked' });
    }

    const userRow = getUserByUsername(auth.user.username);
    if (!confirmPassword(req, res, userRow, req.body?.currentPassword)) {
      return undefined;
    }
    if (!deleteUser(auth.user.id)) {
      return res.status(404).json({ error: 'user_not_found' });
    }
    // removes their picture file
    resolveAvatarUrl(auth.user.id, '', userRow.avatar_url);
    clearSessionCookie(res);
    return res.json({ ok: true });
  });
}

module.exports = registerProfileRoutes;
