/*
  src/services/auth/cookies.js

  The site address and the login cookie.
*/

const { shouldUseSecureCookie } = require('../../middleware/security/headers');
const { SESSION_TTL_MS, SESSION_COOKIE } = require('../../config/app/constants');

function getBaseUrl(req) {
  if (process.env.PUBLIC_BASE_URL) {
    return String(process.env.PUBLIC_BASE_URL).replace(/\/+$/, '');
  }

  const host = String(req.get('host') || '').trim();
  if (!host) return '';

  let protocol = req.protocol || 'http';
  if (req.secure) {
    protocol = 'https';
  } else {
    const forwarded = req.get('x-forwarded-proto');
    if (forwarded && String(forwarded).toLowerCase().includes('https')) {
      protocol = 'https';
    }
  }
  return `${protocol}://${host}`;
}

function setSessionCookie(res, token, req, ttlMs = SESSION_TTL_MS) {
  const secure = shouldUseSecureCookie(req);
  const maxAgeSeconds = Math.floor(
    Math.max(1, Number(ttlMs) || SESSION_TTL_MS) / 1000
  );
  const cookie = [
    `${SESSION_COOKIE}=${encodeURIComponent(token)}`,
    'Path=/',
    `Max-Age=${maxAgeSeconds}`,
    'HttpOnly',
    'SameSite=Lax'
  ];
  if (secure) cookie.push('Secure');
  res.setHeader('Set-Cookie', cookie.join('; '));
}

function clearSessionCookie(res) {
  const cookie = [
    `${SESSION_COOKIE}=`,
    'Path=/',
    'Max-Age=0',
    'HttpOnly',
    'SameSite=Lax'
  ];
  res.setHeader('Set-Cookie', cookie.join('; '));
}

module.exports = { getBaseUrl, setSessionCookie, clearSessionCookie };
