/*
  src/routes/auth/totp.js

  Turning the authenticator app on and off.
*/

const crypto = require('crypto');
const qrcode = require('qrcode-generator');
const { createSecret } = require('../../services/auth/totp');
const createConfirm = require('../../services/auth/confirm');

const PATH = '/api/profile/totp';
// after the password and a code, for making new backup codes
const PASS_MS = 10 * 60 * 1000;

function makeQrCode(text) {
  const code = qrcode(0, 'M');
  code.addData(text);
  code.make();
  const svg = code.createSvgTag({ cellSize: 4, margin: 16, scalable: true });
  return `data:image/svg+xml;base64,${Buffer.from(svg).toString('base64')}`;
}

function registerTotpRoutes(app, deps) {
  const {
    // Auth guards
    requireAuth,
    requireAdmin,
    authenticateRequest,
    hasAdminPermission,

    // Users
    getOwnerId,
    getUserById,
    getUserByUsername,

    // Config
    getConfig,

    // Sessions
    deleteUserSessions,
    getSessionToken,

    // Authenticator app
    hasTotp,
    startTotp,
    enableTotp,
    removeTotp,
    isTotpClockOff,

    // Backup codes
    getBackupCodes,
    renewBackupCodes,

    // Rate limit
    checkLoginBlock,
    setRetryAfter,
    rateLimitPayload
  } = deps;
  const { confirmPassword, confirmCode } = createConfirm(deps);
  const passes = new Map();

  function createPass(userId) {
    const token = crypto.randomBytes(24).toString('hex');
    passes.set(userId, { token, until: Date.now() + PASS_MS });
    return token;
  }

  function hasPass(userId, token) {
    const pass = passes.get(userId);
    if (pass && pass.until < Date.now()) passes.delete(userId);
    return passes.has(userId) && passes.get(userId).token === token;
  }

  app.use(PATH, requireAuth, (_req, res, next) => {
    res.set('Cache-Control', 'no-store');
    next();
  });

  app.get(PATH, (req, res) => {
    const { user } = authenticateRequest(req);
    return res.json({
      enabled: hasTotp(user.id),
      backupCodesLeft: getBackupCodes(user.id).length
    });
  });

  // A new secret. It's not on before a code from it worked
  app.post(PATH, (req, res) => {
    const { user } = authenticateRequest(req);
    const row = getUserByUsername(user.username);
    if (!confirmPassword(req, res, row, req.body?.currentPassword)) return;
    const secret = createSecret();
    if (!startTotp(user.id, secret)) {
      res.status(409).json({ error: 'totp_already_on' });
      return;
    }
    const site = String(getConfig().brandName || 'Voux').replace(/:/g, '');
    const label = encodeURIComponent(`${site}:${user.username}`);
    const url = `otpauth://totp/${label}?secret=${secret}&issuer=${encodeURIComponent(site)}`;
    res.json({ secret, qr: makeQrCode(url) });
  });

  app.post(`${PATH}/enable`, (req, res) => {
    const { user } = authenticateRequest(req);
    const block = checkLoginBlock(`totp:${user.id}`);
    if (block.blocked) {
      setRetryAfter(res, block.retryAfterSeconds);
      return res.status(429).json(rateLimitPayload(block.retryAfterSeconds));
    }
    const backupCodes = enableTotp(user.id, req.body?.code);
    if (!backupCodes) {
      const clock = isTotpClockOff(user.id, req.body?.code);
      return res
        .status(400)
        .json({ error: clock ? 'totp_clock' : 'totp_invalid' });
    }
    // other browsers logged in without a code
    deleteUserSessions(user.id, getSessionToken(req));
    return res.json({ backupCodes });
  });

  app.post(`${PATH}/backup-codes`, (req, res) => {
    const { user } = authenticateRequest(req);
    const row = getUserByUsername(user.username);
    if (!confirmPassword(req, res, row, req.body?.currentPassword)) return;
    if (!confirmCode(res, user.id, req.body?.code)) return;
    res.json({
      backupCodes: getBackupCodes(user.id),
      pass: createPass(user.id)
    });
  });

  app.post(`${PATH}/backup-codes/new`, (req, res) => {
    const { user } = authenticateRequest(req);
    if (!hasTotp(user.id) || !hasPass(user.id, req.body?.pass)) {
      return res.status(401).json({ error: 'totp_expired' });
    }
    return res.json({ backupCodes: renewBackupCodes(user.id) });
  });

  app.delete(PATH, (req, res) => {
    const { user } = authenticateRequest(req);
    const row = getUserByUsername(user.username);
    if (!confirmPassword(req, res, row, req.body?.currentPassword)) return;
    if (hasTotp(user.id) && !confirmCode(res, user.id, req.body?.code)) return;
    removeTotp(user.id);
    passes.delete(user.id);
    res.json({ ok: true });
  });

  // The same people who can edit this user
  app.delete('/api/users/:id/totp', requireAdmin, (req, res) => {
    const auth = authenticateRequest(req);
    if (!hasAdminPermission(auth, 'users')) {
      return res.status(403).json({ error: 'admin_permission_denied' });
    }
    const target = getUserById(req.params.id);
    if (!target) return res.status(404).json({ error: 'user_not_found' });
    // your own needs a code, in your profile
    if (target.id === auth.user.id) {
      return res.status(400).json({ error: 'use_profile' });
    }
    if (target.role === 'admin' && auth.user.id !== getOwnerId()) {
      return res.status(403).json({ error: 'admin_edit_forbidden' });
    }
    removeTotp(target.id);
    return res.json({ ok: true });
  });
}

module.exports = registerTotpRoutes;
