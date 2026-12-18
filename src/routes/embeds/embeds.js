/*
  src/routes/embeds/embeds.js

  Counter embeds: the script, the SVG and the embed codes.
*/

const createEmbedLimiter = require('../../services/limits/embeds');
const {
  renderCounterScript,
  renderNotFoundScript
} = require('../../services/embeds/script');
const {
  renderCounterSvg,
  renderErrorSvg
} = require('../../services/embeds/svg');

function registerEmbedRoutes(app, deps) {
  const {
    // Counter data
    getCounter,
    getBaseUrl,
    serializeCounterWithStats,

    // Embed hit handling
    isPreviewRequest,
    recordHit,
    getClientIp,

    // Counter formatting
    normalizeCounterValue
  } = deps;

  // spam limit for every /embed request
  app.use('/embed', createEmbedLimiter({ isPreviewRequest, getClientIp }));

  /* -------------------------------------------------------------------------- */
  /* Counter Details + Snippets                                                 */
  /* -------------------------------------------------------------------------- */
  app.get('/api/counters/:id', (req, res) => {
    const counter = getCounter(req.params.id);
    if (!counter) {
      return res.status(404).json({ error: 'counter_not_found' });
    }
    const baseUrl = getBaseUrl(req);
    const embedUrl = `${baseUrl}/embed/${counter.id}.js`;
    const embedCode = `<script async src="${embedUrl}"></script>`;
    const embedSvgUrl = `${baseUrl}/embed/${counter.id}.svg`;
    const embedSvgCode = `<img src="${embedSvgUrl}" alt="Voux counter">`;
    return res.json({
      counter: serializeCounterWithStats(counter, { includeTags: false }),
      embedCode,
      embedUrl,
      embedSvgCode,
      embedSvgUrl
    });
  });

  /* -------------------------------------------------------------------------- */
  /* Embed Script (.js)                                                         */
  /* -------------------------------------------------------------------------- */
  app.get('/embed/:id.js', (req, res) => {
    res.type('application/javascript');
    res.set('Cache-Control', 'no-store');

    const isPreview = isPreviewRequest(req);
    let result = null;
    if (isPreview) {
      const counter = getCounter(req.params.id);
      if (!counter) {
        return res.send(renderNotFoundScript(req.params.id));
      }
      result = { counter, incremented: false };
    } else {
      result = recordHit(req.params.id, getClientIp(req));
      if (!result) {
        return res.send(renderNotFoundScript(req.params.id));
      }
    }

    const { counter } = result;
    const data = {
      id: counter.id,
      value: normalizeCounterValue(counter.value),
      label: counter.label
    };

    return res.send(renderCounterScript(data));
  });

  /* -------------------------------------------------------------------------- */
  /* Embed SVG (.svg)                                                           */
  /* -------------------------------------------------------------------------- */
  app.get('/embed/:id.svg', (req, res) => {
    res.type('image/svg+xml');

    const isPreview = isPreviewRequest(req);
    const ua = String(req.get('user-agent') || '').toLowerCase();
    const isGitHubCamo = ua.includes('github-camo') || ua.includes('github');

    let result = null;
    if (isPreview) {
      const counter = getCounter(req.params.id);
      if (!counter) {
        return res.status(200).send(renderErrorSvg('Counter not found'));
      }
      result = { counter, incremented: false };
    } else {
      const counter = getCounter(req.params.id);
      if (!counter) {
        return res.status(200).send(renderErrorSvg('Counter not found'));
      }

      let hitIp = isGitHubCamo ? 'github-camo' : getClientIp(req);
      if (!hitIp) {
        hitIp = 'unknown-svg';
      }

      result = recordHit(req.params.id, hitIp);
      if (!result) {
        return res.status(404).send('Counter not found');
      }
    }

    const { counter } = result;
    const svg = renderCounterSvg(
      {
        label: typeof counter.label === 'string' ? counter.label.trim() : '',
        value: normalizeCounterValue(counter.value)
      },
      req.query
    );

    if (isGitHubCamo && counter.count_mode === 'unlimited') {
      res.set(
        'Cache-Control',
        'max-age=0, no-cache, no-store, must-revalidate'
      );
    } else if (!isGitHubCamo) {
      res.set('Cache-Control', 'no-store');
    }
    return res.send(svg);
  });
}

module.exports = registerEmbedRoutes;
