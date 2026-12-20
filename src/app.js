/*
  src/app.js

  Express app wiring helpers.
*/

const fs = require('fs');
const path = require('path');
const { inlineIcons } = require('./utils/build/assets');

function configureApp(app, deps) {
  const {
    // Express
    express,
    compression,

    // Security
    applyTrustProxy,
    createSecurityHeadersMiddleware,
    createCsrfGuard,

    // Request info
    getSessionToken,
    getBaseUrl
  } = deps;

  applyTrustProxy(app, process.env.TRUST_PROXY);
  app.use(compression());
  app.use(express.json({ limit: '3mb' }));
  app.use(createSecurityHeadersMiddleware());
  app.use(createCsrfGuard({ getSessionToken, getBaseUrl }));
}

/* -------------------------------------------------------------------------- */
/* Page Routes                                                                */
/* -------------------------------------------------------------------------- */
// Only paths on this site, so a link can't send people somewhere else
function safeNextPath(value) {
  const next = typeof value === 'string' ? value : '';
  const ok =
    next.startsWith('/') &&
    !next.startsWith('//') &&
    !next.startsWith('/\\') &&
    !next.startsWith('/login') &&
    next.length < 500 &&
    ![...next].some((char) => char < ' '); // no line breaks or tabs
  return ok ? next : '/dashboard';
}

function registerPageRoutes(app, serveHtml, deps = {}) {
  const { countUsers, isSignedIn } = deps;
  const setupRequired = () =>
    typeof countUsers === 'function' && countUsers() === 0;
  const redirectToSetupIfNeeded = (filename) => (req, res) => {
    if (setupRequired()) {
      return res.redirect('/setup');
    }
    return serveHtml(filename)(req, res);
  };
  // Logged out: to /login first, which sends you back here afterwards
  const loginFirst = (filename) => (req, res) => {
    if (setupRequired()) {
      return res.redirect('/setup');
    }
    if (!isSignedIn(req)) {
      return res.redirect(`/login?next=${encodeURIComponent(req.originalUrl)}`);
    }
    return serveHtml(filename)(req, res);
  };
  const loginPage = (req, res) => {
    if (setupRequired()) {
      return res.redirect('/setup');
    }
    if (isSignedIn(req)) {
      return res.redirect(safeNextPath(req.query.next));
    }
    return serveHtml('login.html')(req, res);
  };
  const redirectSetupIfReady = (req, res) => {
    if (!setupRequired()) {
      return res.redirect('/dashboard');
    }
    return serveHtml('setup.html')(req, res);
  };

  // yay! routes! ._.
  app.get('/', redirectToSetupIfNeeded('index.html'));
  app.get('/index.html', redirectToSetupIfNeeded('index.html'));
  app.get('/login', loginPage);
  app.get('/dashboard', loginFirst('dashboard.html'));
  app.get('/settings', loginFirst('settings.html'));
  // Each section has its own address, see public/js/settings/core/tabs.js
  app.get(
    ['runtime', 'branding', 'backup', 'api-keys', 'users'].map(
      (section) => `/settings/${section}`
    ),
    loginFirst('settings.html')
  );
  app.get('/profile', loginFirst('profile.html'));
  app.get('/setup', redirectSetupIfReady);
  app.get('/about', serveHtml('about.html'));
  app.get('/privacy', serveHtml('privacy.html'));
  app.get('/terms', serveHtml('terms.html'));
  // Loaded by footer.js, served from here so its icons get inlined too
  app.get('/footer.html', serveHtml('shared/footer.html'));
}

/* -------------------------------------------------------------------------- */
/* Static Assets + Fallbacks                                                  */
/* -------------------------------------------------------------------------- */
function registerStaticAndErrorHandlers(app, deps) {
  const {
    // Express
    express,

    // Folders
    uploadsDir,
    staticDir,
    distDir,

    // Pages
    isDev,
    hasBuild,
    serveHtml
  } = deps;

  app.use(
    '/uploads',
    express.static(uploadsDir, {
      setHeaders: (res, filePath) => {
        if (
          filePath.endsWith('.png') ||
          filePath.endsWith('.jpg') ||
          filePath.endsWith('.jpeg') ||
          filePath.endsWith('.webp') ||
          filePath.endsWith('.gif')
        ) {
          if (isDev) {
            res.setHeader('Cache-Control', 'no-store');
          } else {
            res.setHeader(
              'Cache-Control',
              'public, max-age=31536000, immutable'
            );
          }
        }
      }
    })
  );

  // Built files have a hash in their name, so they can be cached forever
  app.use(
    '/dist',
    express.static(distDir, {
      index: false,
      setHeaders: (res, filePath) => {
        if (filePath.endsWith('.js') || filePath.endsWith('.css')) {
          res.setHeader('Cache-Control', 'public, max-age=31536000, immutable');
        }
      }
    })
  );

  // npm run dev: icons go in the files too, so they don't flash
  if (!hasBuild) {
    app.get(/^\/(?:js|css)\/.+\.(?:js|css)$/, (req, res, next) => {
      const filePath = path.join(staticDir, req.path);
      if (!filePath.startsWith(staticDir + path.sep)) return next();
      return fs.readFile(filePath, 'utf8', (error, source) => {
        if (error) return next();
        res.set('Cache-Control', isDev ? 'no-store' : 'public, no-cache');
        return res.type(path.extname(filePath)).send(inlineIcons(source));
      });
    });
  }

  const serveStatic = express.static(staticDir, {
    setHeaders: (res, filePath) => {
      if (filePath.endsWith('.js')) {
        if (isDev) {
          res.setHeader('Cache-Control', 'no-store');
        } else {
          // revalidate JS modules so nested ESM imports update after deploys
          res.setHeader('Cache-Control', 'public, no-cache');
        }
      } else if (filePath.endsWith('.css')) {
        if (isDev) {
          res.setHeader('Cache-Control', 'no-store');
        } else {
          res.setHeader(
            'Cache-Control',
            'public, max-age=31536000, immutable'
          );
        }
      } else if (filePath.endsWith('.woff2') && !isDev) {
        res.setHeader('Cache-Control', 'public, max-age=2592000');
      } else if (filePath.endsWith('.svg') && !isDev) {
        // Only used when there is no build
        res.setHeader('Cache-Control', 'public, max-age=86400');
      }
    }
  });

  // the page files only open at their own addresses, like /dashboard
  app.use((req, res, next) =>
    req.path === '/html' || req.path.startsWith('/html/')
      ? next()
      : serveStatic(req, res, next)
  );

  app.use((req, res, next) => {
    if (req.accepts('html')) {
      return serveHtml('404.html', 404)(req, res);
    }
    return next();
  });

  app.use((req, res) => {
    res.status(404).json({ error: 'not_found' });
  });

  app.use((err, req, res, _next) => {
    // broken or too big, so nothing is wrong here
    if (err.status >= 400 && err.status < 500) {
      return res.status(err.status).json({ error: 'bad_request' });
    }
    console.error(err);
    return res.status(500).json({ error: 'internal_error' });
  });
}

module.exports = {
  configureApp,
  registerPageRoutes,
  registerStaticAndErrorHandlers
};
