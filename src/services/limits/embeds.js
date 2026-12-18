/*
  src/services/limits/embeds.js

  Limits embed loads per visitor per minute, to stop spam.
*/

const { visitorNetwork } = require('../../db/security/visitors');

const EMBED_WINDOW_MS = 60 * 1000;
const EMBED_LIMIT = 120;
const PREVIEW_LIMIT = 600;
const GITHUB_LIMIT = 1200;

function createEmbedLimiter({ isPreviewRequest, getClientIp }) {
  const embedLoads = new Map();
  setInterval(() => embedLoads.clear(), EMBED_WINDOW_MS).unref();

  return (req, res, next) => {
    const ua = String(req.get('user-agent') || '').toLowerCase();
    const isPreview = isPreviewRequest(req);
    const isGitHub = ua.includes('github');
    const limit = isPreview ? PREVIEW_LIMIT : isGitHub ? GITHUB_LIMIT : EMBED_LIMIT;
    const key = `${isPreview ? 'p' : 'h'}:${visitorNetwork(getClientIp(req))}`;
    const loads = (embedLoads.get(key) || 0) + 1;
    embedLoads.set(key, loads);
    if (loads <= limit) return next();
    res.set('Retry-After', String(Math.ceil(EMBED_WINDOW_MS / 1000)));
    res.set('Cache-Control', 'no-store');
    return res.status(429).type('text/plain').send('Too many requests');
  };
}

module.exports = createEmbedLimiter;
