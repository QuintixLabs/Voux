/*
  src/services/system/pageData.js

  Puts the first answers of the API into a page.
*/

const { IncomingMessage, ServerResponse } = require('http');
const { Socket } = require('net');

// bigger ones would slow the page down, the browser asks for those itself
const MAX_SIZE = 100 * 1024;
const SKIP_MS = 10 * 60 * 1000;

function createPageData({ app, pageSize, getExtra }) {
  const tooBig = new Map();

  // Asks our own API like the browser would, without a trip over the network
  function ask(original, url) {
    return new Promise((resolve) => {
      const { host, cookie, 'x-forwarded-proto': proto } = original.headers;
      const req = new IncomingMessage(new Socket());
      req.method = 'GET';
      req.url = url;
      req.headers = { host, cookie, ...(proto && { 'x-forwarded-proto': proto }) };
      req.push(null);

      const res = new ServerResponse(req);
      const parts = [];
      res.write = (part) => Boolean(parts.push(Buffer.from(part)));
      res.end = (part) => {
        if (part) parts.push(Buffer.from(part));
        resolve({
          ok: res.statusCode === 200,
          body: Buffer.concat(parts).toString(),
          cookies: [res.getHeader('set-cookie') || []].flat()
        });
        return res;
      };
      app(req, res);
    });
  }

  // What each page asks for first
  function listUrls(path, isAdmin) {
    const urls = ['/api/session', '/api/config'];
    if (path === '/dashboard') {
      const page = `page=1&pageSize=${pageSize}`;
      urls.push(`/api/counters?${page}`, '/api/tags');
      if (isAdmin) urls.push(`/api/counters?owner=me&${page}`);
    }
    if (path.startsWith('/settings') && isAdmin) urls.push('/api/settings');
    if (path === '/settings/api-keys') urls.push('/api/api-keys');
    if (path === '/settings/users' && isAdmin) {
      urls.push('/api/users', '/api/admin-permissions');
    }
    return [...urls, ...getExtra(path)];
  }

  // The <script> with the answers, read by js/utils/data/pageData.js
  async function build(req, res, auth) {
    const now = Date.now();
    const path = req.path.replace(/\/+$/, '');
    const answers = [];
    for (const url of listUrls(path, auth.type === 'admin')) {
      const key = `${auth.user.id} ${url}`;
      if (tooBig.get(key) > now) continue;
      const { ok, body, cookies } = await ask(req, url);
      cookies.forEach((cookie) => res.append('Set-Cookie', cookie));
      if (body.length > MAX_SIZE) {
        if (tooBig.size > 1000) tooBig.clear();
        tooBig.set(key, now + SKIP_MS);
      } else if (ok) {
        answers.push(`${JSON.stringify(url)}:${body}`);
      }
    }
    const json = `{${answers.join(',')}}`.replace(/</g, '\\u003c');
    return `<script type="application/json" id="pageData">${json}</script>`;
  }

  return { build };
}

module.exports = createPageData;
