/*
  src/db/security/visitors.js

  Turns a visitor's IP into the key a hit is saved under. The IP is scrambled
  with a secret that stays on this server, so the database never holds real
  IPs, and IPv6 addresses from one connection (the same /64) count as one
  visitor.
*/

const crypto = require('crypto');
const fs = require('fs');
const path = require('path');

const KEY_PREFIX = 'v1:';

// Values saved by Voux itself, not IPs
const MARKERS = new Set(['import']);

// Kept in the database. An old secret file is moved in and deleted
function loadSecret(db, dataDir) {
  const row = db
    .prepare("SELECT value FROM app_meta WHERE key = 'visitor_secret'")
    .get();
  if (row && /^[0-9a-f]{64}$/.test(row.value)) return row.value;

  const oldFile = path.join(dataDir, 'visitor-secret');
  let secret = '';
  try {
    const existing = fs.readFileSync(oldFile, 'utf8').trim();
    if (/^[0-9a-f]{64}$/.test(existing)) secret = existing;
  } catch {
    // no old file
  }
  if (!secret) secret = crypto.randomBytes(32).toString('hex');
  db.prepare(
    "INSERT OR REPLACE INTO app_meta (key, value) VALUES ('visitor_secret', ?)"
  ).run(secret);
  try {
    fs.unlinkSync(oldFile);
  } catch {
    // no old file
  }
  return secret;
}
// 2001:db8:1:2:3:4:5:6 and 2001:db8:1:2::9 both become 2001:db8:1:2
function ipv6Network(ip) {
  const address = ip.split('%')[0].toLowerCase();
  const [head, tail = ''] = address.split('::');
  const headParts = head ? head.split(':') : [];
  const tailParts = address.includes('::') && tail ? tail.split(':') : [];
  const missing = Math.max(0, 8 - headParts.length - tailParts.length);
  const parts = [...headParts, ...Array(missing).fill('0'), ...tailParts];
  return parts
    .slice(0, 4)
    .map((part) => (parseInt(part, 16) || 0).toString(16))
    .join(':');
}

function createVisitorKeys(db, dataDir) {
  const secret = loadSecret(db, dataDir);

  function visitorKey(ip) {
    const raw = String(ip || 'unknown').trim();
    if (MARKERS.has(raw) || isVisitorKey(raw)) return raw;
    const visitor = visitorNetwork(raw);
    const hash = crypto
      .createHmac('sha256', secret)
      .update(visitor)
      .digest('hex')
      .slice(0, 32);
    return `${KEY_PREFIX}${hash}`;
  }

  return { visitorKey };
}

function isVisitorKey(value) {
  return typeof value === 'string' && value.startsWith(KEY_PREFIX);
}

// Older versions saved plain IPs: scramble those once
function migrateStoredIps(db, visitorKey) {
  const rows = db
    .prepare(
      `SELECT counter_id, ip, last_hit FROM hits WHERE ip NOT LIKE '${KEY_PREFIX}%' AND ip NOT IN ('import')`
    )
    .all();
  if (!rows.length) return 0;
  const upsert = db.prepare(`
    INSERT INTO hits (counter_id, ip, last_hit) VALUES (?, ?, ?)
    ON CONFLICT(counter_id, ip) DO UPDATE SET last_hit = MAX(last_hit, excluded.last_hit)
  `);
  const remove = db.prepare('DELETE FROM hits WHERE counter_id = ? AND ip = ?');
  db.transaction(() => {
    rows.forEach((row) => {
      remove.run(row.counter_id, row.ip);
      upsert.run(row.counter_id, visitorKey(row.ip), row.last_hit);
    });
  })();
  return rows.length;
}

// One visitor for limits: the IP, or the /64 for IPv6
function visitorNetwork(ip) {
  const raw = String(ip || 'unknown').trim();
  return raw.includes(':') ? `ipv6:${ipv6Network(raw)}` : raw;
}

module.exports = { createVisitorKeys, migrateStoredIps, visitorNetwork };
