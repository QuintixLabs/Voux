/*
  src/routes/auth/session.js

  Session/auth routes.
*/

const { visitorNetwork } = require('../../db/security/visitors');
const {
  hashPassword,
  needsRehash,
  padPasswordCheck
} = require('../../db/security/crypto');
const { checkPassword } = require('../../services/auth/passwords');
const createConfirm = require('../../services/auth/confirm');

const DUMMY_PASSWORD_HASH = hashPassword('voux-not-a-real-password');

function registerAuthRoutes(app, deps) {
  const {
    updateUser,
    // Auth serialization
    authenticateRequest,
    getOwnerId,
    serializeUser,
    getEffectiveAdminPermissions,

    // User setup + lookup
    countUsers,
    createUser,

    // Rate limit + client info
    getClientIp,
    checkLoginBlock,
    setRetryAfter,
    rateLimitPayload,

    // Credentials
    getUserByUsername,
    verifyPassword,
    recordLoginFailure,

    // Session creation
    createSession,
    renewSession,
    SESSION_TTL_MS,
    recordUserLogin,
    setSessionCookie,

    // Session cleanup
    deleteSession,
    getSessionToken,
    clearSessionCookie,

    // Second step
    hasTotp
  } = deps;
  const { confirmCode } = createConfirm(deps);

  function isLoopbackSetupRequest(req) {
    const rawHost = String(req.hostname || req.get('host') || '')
      .trim()
      .toLowerCase();
    const host = rawHost.replace(/^\[|\]$/g, '');
    const localHost =
      host === 'localhost' || host === '127.0.0.1' || host === '::1';
    // the Host header can be faked, so check the real address too
    return localHost && isLocalAddress(getClientIp(req));
  }

  function isLocalAddress(ip) {
    const value = String(ip || '').toLowerCase();
    if (value === '::1' || /^127\./.test(value)) return true;
    if (/^10\./.test(value) || /^192\.168\./.test(value)) return true;
    if (/^172\.(1[6-9]|2\d|3[01])\./.test(value)) return true;
    return /^f[cd][0-9a-f]{2}:/.test(value) || /^fe[89ab][0-9a-f]:/.test(value);
  }

  function isSameOriginSetupRequest(req) {
    const expectedHost = String(req.get('host') || '')
      .trim()
      .toLowerCase();
    if (!expectedHost) {
      return false;
    }

    const origin = String(req.get('origin') || '').trim();
    const referer = String(req.get('referer') || '').trim();
    const source = origin || referer;
    if (!source) {
      return false;
    }

    try {
      const parsed = new URL(source);
      return parsed.host.toLowerCase() === expectedHost;
    } catch {
      return false;
    }
  }

  /* -------------------------------------------------------------------------- */
  /* Session                                                                    */
  /* -------------------------------------------------------------------------- */
  app.get('/api/setup/status', (req, res) => {
    return res.json({
      setupRequired: countUsers() === 0,
      setupAllowed: isLoopbackSetupRequest(req)
    });
  });

  app.get('/api/session', (req, res) => {
    const auth = authenticateRequest(req);
    if (!auth || auth.type === 'key') {
      return res.status(401).json({ error: 'unauthorized' });
    }
    // every page asks for this, so using Voux keeps you logged in
    const token = getSessionToken(req);
    if (renewSession(token, SESSION_TTL_MS)) setSessionCookie(res, token, req);
    const ownerId = getOwnerId();
    const user = serializeUser(auth.user, ownerId);
    const adminPermissions =
      auth.type === 'admin'
        ? getEffectiveAdminPermissions(auth.user?.id)
        : null;
    return res.json({ user, adminPermissions });
  });

  /* -------------------------------------------------------------------------- */
  /* Login                                                                      */
  /* -------------------------------------------------------------------------- */
  app.post('/api/login', (req, res) => {
    if (countUsers() === 0) {
      return res.status(409).json({ error: 'setup_required' });
    }

    // IPv6 counts per network
    const ip = visitorNetwork(getClientIp(req));
    const block = checkLoginBlock(ip);
    if (block.blocked) {
      setRetryAfter(res, block.retryAfterSeconds);
      return res.status(429).json(rateLimitPayload(block.retryAfterSeconds));
    }

    const { username, password, code } = req.body || {};
    const normalizedUsername =
      typeof username === 'string' ? username.trim().toLowerCase() : '';
    if (!normalizedUsername || !password) {
      return res.status(400).json({ error: 'username_password_required' });
    }

    const user = getUserByUsername(normalizedUsername);
    // same timing for unknown names
    const passwordOk = verifyPassword(
      user ? user.password_hash : DUMMY_PASSWORD_HASH,
      password
    );
    if (user) padPasswordCheck(user.password_hash);
    if (!user || !passwordOk) {
      const result = recordLoginFailure(ip);
      if (result.blocked) {
        setRetryAfter(res, result.retryAfterSeconds);
        return res.status(429).json(rateLimitPayload(result.retryAfterSeconds));
      }
      return res.status(401).json({ error: 'invalid_credentials' });
    }

    // the page asks for the code and sends everything again
    if (hasTotp(user.id)) {
      if (!code) return res.status(401).json({ error: 'totp_required' });
      if (!confirmCode(res, user.id, code)) return undefined;
    }

    // saved again with the stronger setting
    if (needsRehash(user.password_hash)) {
      updateUser(user.id, { password });
    }
    const { token } = createSession(user.id, SESSION_TTL_MS);
    recordUserLogin(user.id);
    setSessionCookie(res, token, req);
    const ownerId = getOwnerId();
    const adminPermissions =
      user.role === 'admin' ? getEffectiveAdminPermissions(user.id) : null;
    return res.json({ user: serializeUser(user, ownerId), adminPermissions });
  });

  /* -------------------------------------------------------------------------- */
  /* First User Setup                                                           */
  /* -------------------------------------------------------------------------- */
  app.post('/api/setup/first-user', (req, res) => {
    if (countUsers() > 0) {
      return res.status(409).json({ error: 'setup_unavailable' });
    }
    if (!isLoopbackSetupRequest(req)) {
      return res.status(403).json({ error: 'setup_local_only' });
    }
    if (!isSameOriginSetupRequest(req)) {
      return res.status(403).json({ error: 'csrf_blocked' });
    }

    const { username, password, displayName } = req.body || {};
    const normalizedUsername =
      typeof username === 'string' ? username.trim().toLowerCase() : '';
    if (!normalizedUsername || !password) {
      return res.status(400).json({ error: 'username_password_required' });
    }
    const problem = checkPassword(password, normalizedUsername);
    if (problem) {
      return res.status(400).json({ error: problem });
    }

    try {
      const user = createUser({
        username: normalizedUsername,
        password,
        displayName,
        role: 'admin'
      });
      const { token } = createSession(user.id, SESSION_TTL_MS);
      recordUserLogin(user.id);
      setSessionCookie(res, token, req);
      const ownerId = getOwnerId();
      const adminPermissions = getEffectiveAdminPermissions(user.id);
      return res.status(201).json({
        user: serializeUser(user, ownerId),
        adminPermissions
      });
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
      return res.status(400).json({ error: 'setup_failed' });
    }
  });

  /* -------------------------------------------------------------------------- */
  /* Logout                                                                     */
  /* -------------------------------------------------------------------------- */
  app.post('/api/logout', (req, res) => {
    const token = getSessionToken(req);
    if (token) {
      deleteSession(token);
    }
    clearSessionCookie(res);
    return res.json({ ok: true });
  });
}

module.exports = registerAuthRoutes;
