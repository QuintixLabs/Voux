/*
  src/config/app/footer.js

  The footer links. With a .env, only the links in it show. Without one
  (like in Docker) the Voux links show, and an empty value hides them.
*/

const fs = require('fs');
const path = require('path');

const HAS_ENV_FILE = fs.existsSync(path.resolve(process.cwd(), '.env'));

function readLink(name, defaultUrl = '') {
  const fallback = HAS_ENV_FILE ? '' : defaultUrl;
  const raw = String(process.env[name] ?? fallback).trim();
  if (!raw) return '';
  try {
    const url = new URL(raw);
    if (['http:', 'https:'].includes(url.protocol)) return url.href;
  } catch {
    // not a link, warn below
  }
  console.warn(`${name}="${raw}" isn't a full link, so it's hidden. It should start with https://`);
  return '';
}

const FOOTER_LINKS = {
  FOOTER_GITHUB: readLink(
    'FOOTER_GITHUB',
    'https://github.com/QuintixLabs/Voux'
  ),
  FOOTER_KOFI: readLink('FOOTER_KOFI', 'https://ko-fi.com/fr0stiwnl'),
  FOOTER_UPTIME: readLink(
    'FOOTER_UPTIME',
    'https://voux-instances.fr0st.xyz/history/voux-fr0st-xyz'
  )
};

module.exports = { FOOTER_LINKS };
