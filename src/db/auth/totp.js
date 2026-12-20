/*
  src/db/auth/totp.js

  Saves the authenticator app and backup codes of each user.
*/

const {
  findStep,
  isClockOff,
  createBackupCodes,
  cleanBackupCode
} = require('../../services/auth/totp');

function createTotpApi(db, cryptoApi) {
  const { hashToken } = cryptoApi;

  const getStmt = db.prepare('SELECT * FROM user_totp WHERE user_id = ?');
  const startStmt = db.prepare(`
    INSERT INTO user_totp (user_id, secret) VALUES (?, ?)
    ON CONFLICT (user_id) DO UPDATE SET secret = excluded.secret
    WHERE enabled = 0
  `);
  const enableStmt = db.prepare(
    'UPDATE user_totp SET enabled = 1, last_step = ?, backup_codes = ? WHERE user_id = ?'
  );
  const setStepStmt = db.prepare(
    'UPDATE user_totp SET last_step = ? WHERE user_id = ?'
  );
  const setCodesStmt = db.prepare(
    'UPDATE user_totp SET backup_codes = ? WHERE user_id = ?'
  );
  const removeStmt = db.prepare('DELETE FROM user_totp WHERE user_id = ?');

  function getTotp(userId) {
    const row = getStmt.get(userId);
    if (!row) return null;
    return {
      secret: row.secret,
      enabled: Number(row.enabled) === 1,
      lastStep: Number(row.last_step),
      backupCodes: JSON.parse(row.backup_codes)
    };
  }

  const hasTotp = (userId) => Boolean(getTotp(userId)?.enabled);
  // the ones that weren't used yet. Saved readable, like the secret next to them
  const getBackupCodes = (userId) => getTotp(userId)?.backupCodes || [];

  // Not on yet, that's after the first right code
  function startTotp(userId, secret) {
    return startStmt.run(userId, secret).changes > 0;
  }

  // The backup codes, or null when the code is wrong
  function enableTotp(userId, code) {
    const totp = getTotp(userId);
    if (!totp || totp.enabled) return null;
    const step = findStep(totp.secret, code, totp.lastStep);
    if (step === null) return null;
    const codes = createBackupCodes();
    enableStmt.run(step, JSON.stringify(codes), userId);
    return codes;
  }

  // the old ones stop working
  function renewBackupCodes(userId) {
    const codes = createBackupCodes();
    setCodesStmt.run(JSON.stringify(codes), userId);
    return codes;
  }

  // why the first code didn't work
  function isTotpClockOff(userId, code) {
    const totp = getTotp(userId);
    return Boolean(totp && !totp.enabled && isClockOff(totp.secret, code));
  }

  // A code from the app or a backup code, each one works once
  function useTotpCode(userId, code) {
    const totp = getTotp(userId);
    if (!totp?.enabled) return false;
    const step = findStep(totp.secret, code, totp.lastStep);
    if (step !== null) {
      setStepStmt.run(step, userId);
      return true;
    }
    const toHash = (item) => hashToken(cleanBackupCode(item));
    const hash = toHash(code);
    const left = totp.backupCodes.filter((item) => toHash(item) !== hash);
    if (left.length === totp.backupCodes.length) return false;
    setCodesStmt.run(JSON.stringify(left), userId);
    return true;
  }

  // a right code, but it was used already
  function isTotpCodeUsed(userId, code) {
    const totp = getTotp(userId);
    if (!totp?.enabled) return false;
    const step = findStep(totp.secret, code);
    return step !== null && step <= totp.lastStep;
  }

  const removeTotp = (userId) => removeStmt.run(userId).changes > 0;

  return {
    // Authenticator app
    hasTotp,
    startTotp,
    enableTotp,
    removeTotp,

    // Codes
    useTotpCode,
    isTotpCodeUsed,
    isTotpClockOff,

    // Backup codes
    getBackupCodes,
    renewBackupCodes
  };
}

module.exports = createTotpApi;
