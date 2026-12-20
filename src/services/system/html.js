/*
  src/services/system/html.js

  Loads and serves the HTML pages.
*/

const fs = require('fs');
const path = require('path');
const {
  inlineIcons,
  inlineLogos,
  inlineScripts
} = require('../../utils/build/assets');

const PAGE_DATA = '<!-- page data -->';

const escapeHtml = (text) =>
  String(text).replace(/[&<>"']/g, (char) => `&#${char.charCodeAt(0)};`);

function createHtmlService(deps) {
  const {
    // Pages
    staticDir,
    notFoundPage,
    builtAssets,
    footerLinks,
    getPage,

    // App state
    isDev,
    getConfig,
    getAppVersion,
    authenticateRequest,
    getPageData,
    isSignedIn
  } = deps;
  const htmlCache = new Map();

  // Point asset URLs at the built files, or add ?v= when there is no build
  function injectVersion(html) {
    if (!html) return html;
    if (isDev) {
      return html.replace(/\?v=%APP_VERSION%/g, '');
    }
    const versionToken = `?v=${getAppVersion()}`;
    return html.replace(
      /([^"]+)\?v=%APP_VERSION%/g,
      (_match, url) => builtAssets?.[url] || `${url}${versionToken}`
    );
  }

  function injectTheme(html) {
    if (!html) return html;
    const rawTheme = String(getConfig()?.theme || 'default')
      .trim()
      .toLowerCase();
    const theme = rawTheme.replace(/[^a-z0-9_-]/g, '') || 'default';
    return html.replace(/<html\b([^>]*)>/i, (match, attrs) => {
      if (/data-theme=/.test(attrs)) return match;
      return `<html${attrs} data-theme="${theme}">`;
    });
  }

  // Fills in the footer links and removes the ones that aren't set
  function injectFooterLinks(html) {
    Object.entries(footerLinks).forEach(([name, url]) => {
      const link = new RegExp(`\\s*<a href="%${name}%"[\\s\\S]*?</a>`);
      html = html.replace(link, (markup) =>
        url ? markup.replace(`%${name}%`, () => url.replace(/&/g, '&amp;')) : ''
      );
    });
    // no "Social" title with nothing under it
    return html.replace(
      /\s*<section class="footer__socials">[\s\S]*?<\/section>/,
      (section) => (section.includes('<a ') ? section : '')
    );
  }

  const readPage = (filename) =>
    getPage(filename, () =>
      fs.readFileSync(path.join(staticDir, filename), 'utf8')
    );

  // The footer is in every page, footer.js only keeps it up to date
  function injectFooter(html) {
    const root = '<div data-footer-root></div>';
    if (!html.includes(root)) return html;
    const brand = escapeHtml(getConfig()?.brandName || 'Voux');
    const footer = readPage('shared/footer.html')
      .replace('About Voux', () => `About ${brand}`)
      .replace('Voux is an open source', () => `${brand} is an open source`)
      .replace('v?.?.?', () => `v${getAppVersion()}`)
      .replace('data-footer-year>', `$&${new Date().getFullYear()}`);
    return html.replace(root, () => `<div data-footer-root>${footer}</div>`);
  }

  // Read and cache HTML templates with version tokens applied
  function loadHtmlTemplate(filename) {
    if (!isDev && htmlCache.has(filename)) {
      return htmlCache.get(filename);
    }
    try {
      const raw = inlineScripts(injectFooter(readPage(filename)), builtAssets);
      const compiled = inlineLogos(
        inlineIcons(injectFooterLinks(injectTheme(injectVersion(raw))))
      );
      if (!isDev) {
        htmlCache.set(filename, compiled);
      }
      return compiled;
    } catch (error) {
      console.error(`Failed to load HTML template ${filename}`, error);
      return null;
    }
  }

  function serveHtml(filename, status = 200) {
    return async (req, res) => {
      const html = loadHtmlTemplate(filename);
      if (!html) {
        return res.status(404).sendFile(notFoundPage);
      }
      res.set('Cache-Control', 'no-store'); // always fetch fresh HTML so versioned assets update
      // tells nav.js you're logged in, even when the browser saved nothing yet
      const auth = isSignedIn(req) && authenticateRequest(req);
      let page = auth ? html.replace('<html', '<html data-signed-in') : html;
      if (auth && page.includes(PAGE_DATA)) {
        const data = await getPageData(req, res, auth);
        page = page.replace(PAGE_DATA, () => data);
      }
      res.status(status).send(page);
    };
  }

  return { htmlCache, loadHtmlTemplate, serveHtml };
}

module.exports = createHtmlService;
