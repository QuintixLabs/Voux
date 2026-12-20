/*
  src/services/auth/totp.js

  Authenticator app codes, the QR code and backup codes.
*/

const crypto = require('crypto');

const STEP_SECONDS = 30;
const DIGITS = 6;
// one code before and after also works, phones are not always on time
const DRIFT = 1;
const BASE32 = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';
const BACKUP_CODES = 10;

function toBase32(buffer) {
  let bits = '';
  for (const byte of buffer) bits += byte.toString(2).padStart(8, '0');
  return bits
    .match(/.{1,5}/g)
    .map((part) => BASE32[parseInt(part.padEnd(5, '0'), 2)])
    .join('');
}

function fromBase32(text) {
  let bits = '';
  for (const char of text) {
    bits += BASE32.indexOf(char).toString(2).padStart(5, '0');
  }
  return Buffer.from(
    (bits.match(/.{8}/g) || []).map((part) => parseInt(part, 2))
  );
}

const createSecret = () => toBase32(crypto.randomBytes(20));

function codeAt(secret, step) {
  const counter = Buffer.alloc(8);
  counter.writeBigUInt64BE(BigInt(step));
  const hash = crypto
    .createHmac('sha1', fromBase32(secret))
    .update(counter)
    .digest();
  const offset = hash[hash.length - 1] & 15;
  const number = (hash.readUInt32BE(offset) & 0x7fffffff) % 10 ** DIGITS;
  return String(number).padStart(DIGITS, '0');
}

// Each code only works once
function findStep(secret, code, lastStep = 0, now = Date.now()) {
  const given = String(code || '').replace(/\s/g, '');
  if (!/^\d{6}$/.test(given)) return null;
  const current = Math.floor(now / 1000 / STEP_SECONDS);
  for (let step = current - DRIFT; step <= current + DRIFT; step += 1) {
    const expected = Buffer.from(codeAt(secret, step));
    if (
      step > lastStep &&
      crypto.timingSafeEqual(expected, Buffer.from(given))
    ) {
      return step;
    }
  }
  return null;
}

// The phone's clock is wrong. Only for the message during setup
function isClockOff(secret, code, now = Date.now()) {
  const given = String(code || '').replace(/\s/g, '');
  const current = Math.floor(now / 1000 / STEP_SECONDS);
  const day = (24 * 60 * 60) / STEP_SECONDS;
  for (let step = current - day; step <= current + day; step += 1) {
    if (codeAt(secret, step) === given) return true;
  }
  return false;
}

// like "k3mp-7qxa", without letters that look the same
function createBackupCodes() {
  const alphabet = 'abcdefghjkmnpqrstuvwxyz23456789';
  return Array.from({ length: BACKUP_CODES }, () => {
    const code = [...crypto.randomBytes(8)]
      .map((byte) => alphabet[byte % alphabet.length])
      .join('');
    return `${code.slice(0, 4)}-${code.slice(4)}`;
  });
}

const cleanBackupCode = (code) =>
  String(code || '')
    .toLowerCase()
    .replace(/[^a-z0-9]/g, '');

module.exports = {
  // Authenticator codes
  createSecret,
  codeAt,
  findStep,
  isClockOff,

  // Backup codes
  createBackupCodes,
  cleanBackupCode
};
