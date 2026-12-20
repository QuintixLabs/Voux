/*
  src/services/system/html.js

  Loads and serves the HTML pages.
*/

const fs = require('fs');
const path = require('path');
const { inlineIcons } = require('../../utils/build/assets');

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

  // Read and cache HTML templates with version tokens applied
  function loadHtmlTemplate(filename) {
    if (!isDev && htmlCache.has(filename)) {
      return htmlCache.get(filename);
    }
    try {
      const filePath = path.join(staticDir, filename);
      const raw = getPage(filename, () => fs.readFileSync(filePath, 'utf8'));
      const compiled = inlineIcons(
        injectFooterLinks(injectTheme(injectVersion(raw)))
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
    return (req, res) => {
      const html = loadHtmlTemplate(filename);
      if (!html) {
        return res.status(404).sendFile(notFoundPage);
      }
      res.set('Cache-Control', 'no-store'); // always fetch fresh HTML so versioned assets update
      // tells nav.js you're logged in, even when the browser saved nothing yet
      const page = isSignedIn(req)
        ? html.replace('<html', '<html data-signed-in')
        : html;
      res.status(status).send(page);
    };
  }

  return { htmlCache, loadHtmlTemplate, serveHtml };
}

module.exports = createHtmlService;
