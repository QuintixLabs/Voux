/*
  src/utils/build/assets.js

  Helpers for the built frontend files in dist/.
  Shared by scripts/build.js (writes them) and the server (serves them).
*/

const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

const ROOT_DIR = path.resolve(__dirname, '..', '..', '..');
const PUBLIC_DIR = path.join(ROOT_DIR, 'public');
const DIST_DIR = path.join(ROOT_DIR, 'dist');
const MANIFEST_PATH = path.join(DIST_DIR, 'manifest.json');

function listFiles(dir) {
  return fs.readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const fullPath = path.join(dir, entry.name);
    return entry.isDirectory() ? listFiles(fullPath) : [fullPath];
  });
}

// Fingerprint of everything that affects the build output
function computeSourceHash() {
  const files = [
    ...listFiles(path.join(PUBLIC_DIR, 'js')),
    ...listFiles(path.join(PUBLIC_DIR, 'css')),
    ...listFiles(path.join(PUBLIC_DIR, 'assets', 'icons')),
    path.join(ROOT_DIR, 'scripts', 'build.js')
  ]
    .map((file) => ({
      file,
      name: path.relative(ROOT_DIR, file).split(path.sep).join('/')
    }))
    .sort((a, b) => (a.name < b.name ? -1 : 1));

  const hash = crypto.createHash('sha256');
  files.forEach(({ file, name }) => {
    hash.update(`${name}\0`);
    hash.update(fs.readFileSync(file));
    hash.update('\0');
  });
  return hash.digest('hex');
}

// Put icons directly in the file so they never load late and flash.
// Every quote and bracket is escaped, so this is safe in HTML, JS and CSS.
function inlineIcons(text) {
  return text.replace(
    /url\('(\/assets\/icons\/[\w/-]+\.svg)'\)/g,
    (original, url) => {
      const file = path.join(PUBLIC_DIR, url);
      if (!fs.existsSync(file)) return original;
      const svg = encodeURIComponent(fs.readFileSync(file, 'utf8').trim())
        .replace(/'/g, '%27')
        .replace(/\(/g, '%28')
        .replace(/\)/g, '%29');
      return `url('data:image/svg+xml,${svg}')`;
    }
  );
}

// Returns { '/js/x.js': '/dist/x-HASH.js' }, or null when the build is
// missing or was made from different source files.
function loadBuiltAssets() {
  try {
    const manifest = JSON.parse(fs.readFileSync(MANIFEST_PATH, 'utf8'));
    if (manifest.sourceHash !== computeSourceHash()) return null;
    const complete = Object.values(manifest.files).every((url) =>
      fs.existsSync(path.join(ROOT_DIR, url))
    );
    return complete ? manifest.files : null;
  } catch {
    return null;
  }
}

module.exports = {
  ROOT_DIR,
  PUBLIC_DIR,
  DIST_DIR,
  MANIFEST_PATH,
  computeSourceHash,
  inlineIcons,
  loadBuiltAssets
};
