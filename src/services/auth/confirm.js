/*
  src/services/auth/confirm.js

  Checks the password or code again.
*/

const createLimiter = require('../limits/creation');

// per account, so many computers together can't guess a code either
const codeLimiter = createLimiter({
  limitCount: 10,
  limitWindowMs: 60 * 60 * 1000,
  idleTtlMs: 60 * 60 * 1000
});

function createConfirm(deps) {
  const {
    // Credentials
    authenticateRequest,
    verifyPassword,
    useTotpCode,
    isTotpCodeUsed,

    // Rate limit
    checkLoginBlock,
    recordLoginFailure,
    setRetryAfter,
    rateLimitPayload
  } = deps;

  // The same limit as logging in, but per account
  function confirmPassword(req, res, userRow, password) {
    const limitKey = `profile:${authenticateRequest(req)?.user?.id}`;
    const block = checkLoginBlock(limitKey);
    if (block.blocked) {
      setRetryAfter(res, block.retryAfterSeconds);
      res.status(429).json(rateLimitPayload(block.retryAfterSeconds));
      return false;
    }
    if (!userRow || !verifyPassword(userRow.password_hash, password || '')) {
      const result = recordLoginFailure(limitKey);
      if (result.blocked) {
        setRetryAfter(res, result.retryAfterSeconds);
        res.status(429).json(rateLimitPayload(result.retryAfterSeconds));
        return false;
      }
      res.status(401).json({ error: 'invalid_credentials' });
      return false;
    }
    return true;
  }

  function confirmCode(res, userId, code) {
    const limit = codeLimiter.check(userId);
    if (!limit.allowed) {
      setRetryAfter(res, limit.retryAfterSeconds);
      res.status(429).json({
        error: 'totp_rate_limited',
        message: 'Too many wrong codes. Try again in an hour.'
      });
      return false;
    }
    if (useTotpCode(userId, code)) return true;
    if (isTotpCodeUsed(userId, code)) {
      res.status(401).json({
        error: 'totp_used',
        message: 'You already used that code. Wait for the next one.'
      });
      return false;
    }
    codeLimiter.record(userId);
    res.status(401).json({ error: 'totp_invalid' });
    return false;
  }

  return { confirmPassword, confirmCode };
}

module.exports = createConfirm;
