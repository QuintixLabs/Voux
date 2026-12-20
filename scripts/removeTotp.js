/*
  removeTotp.js

  Turns off the authenticator app for someone.
  Run `npm run totp-off -- username`.
*/

require('dotenv').config({ quiet: true });

const fs = require('fs');
const path = require('path');
const Database = require('better-sqlite3');

const username = String(process.argv[2] || '')
  .trim()
  .toLowerCase();
const dataDir = process.env.VOUX_DATA_DIR
  ? path.resolve(process.env.VOUX_DATA_DIR)
  : path.resolve(__dirname, '..', 'data');
const dbPath = path.join(dataDir, 'counters.db');

function fail(message) {
  console.error(message);
  process.exit(1);
}

if (!username) fail('Say who: npm run totp-off -- username');
if (!fs.existsSync(dbPath)) fail(`No database found in ${dataDir}`);

const db = new Database(dbPath, { timeout: 5000 });
const user = db
  .prepare('SELECT id FROM users WHERE username = ?')
  .get(username);
if (!user) fail(`There's no user called ${username}`);
const { changes } = db
  .prepare('DELETE FROM user_totp WHERE user_id = ?')
  .run(user.id);
console.log(
  changes
    ? `Authenticator app is off for ${username}.`
    : `${username} didn't use an authenticator app.`
);
db.close();
