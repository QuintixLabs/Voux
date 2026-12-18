/*
  src/db/security/crypto.js

  Token/password hashing and verification helpers.
*/

const crypto = require('crypto');

function generateApiKeyToken() {
  return `voux_${crypto.randomBytes(10).toString('hex')}`;
}

function hashToken(token) {
  return crypto.createHash('sha256').update(String(token)).digest('hex');
}

// OWASP's number for PBKDF2-SHA256. Older passwords used 120,000 and get
// saved again with this the next time that person logs in
const PASSWORD_ITERATIONS = 600000;

function hashPassword(password, salt = null) {
  const safePassword = String(password || '');
  const saltBytes = salt ? Buffer.from(salt, 'hex') : crypto.randomBytes(16);
  const iterations = PASSWORD_ITERATIONS;
  const hash = crypto.pbkdf2Sync(
    safePassword,
    saltBytes,
    iterations,
    32,
    'sha256'
  );
  return `pbkdf2$${iterations}$${saltBytes.toString('hex')}$${hash.toString('hex')}`;
}

function verifyPassword(storedHash, password) {
  if (!storedHash || typeof storedHash !== 'string') return false;
  const parts = storedHash.split('$');
  if (parts.length !== 4 || parts[0] !== 'pbkdf2') return false;
  const iterations = Number(parts[1]);
  const salt = parts[2];
  const expected = parts[3];
  if (!Number.isFinite(iterations) || !salt || !expected) return false;
  const hash = crypto.pbkdf2Sync(
    String(password || ''),
    Buffer.from(salt, 'hex'),
    iterations,
    expected.length / 2,
    'sha256'
  );
  const expectedBuf = Buffer.from(expected, 'hex');
  return (
    expectedBuf.length === hash.length &&
    crypto.timingSafeEqual(expectedBuf, hash)
  );
}

// true when it was saved with fewer rounds than now
function needsRehash(storedHash) {
  const iterations = Number(String(storedHash || '').split('$')[1]);
  return Number.isFinite(iterations) && iterations < PASSWORD_ITERATIONS;
}

// The rounds an old password skipped, so checking it takes as long as a new
// one and the time doesn't tell which names exist
function padPasswordCheck(storedHash) {
  const iterations = Number(String(storedHash || '').split('$')[1]);
  if (!Number.isFinite(iterations) || iterations >= PASSWORD_ITERATIONS) return;
  crypto.pbkdf2Sync('pad', 'pad', PASSWORD_ITERATIONS - iterations, 32, 'sha256');
}

module.exports = {
  needsRehash,
  padPasswordCheck,
  generateApiKeyToken,
  hashToken,
  hashPassword,
  verifyPassword
};
