/*
  src/routes/counters/write/create.js

  Making a new counter.
*/

const { visitorNetwork } = require('../../../db/security/visitors');

function registerCounterCreateRoutes(app, deps) {
  const {
    // Auth + access
    authenticateRequest,
    isKnownOwner,
    getUserById,
    serializeCounterWithStats,

    // Limits + runtime guards
    NOTE_LIMIT,
    isPrivateMode,
    getClientIp,
    checkCreationRate,
    recordCreationAttempt,
    CREATION_LIMIT_COUNT,
    CREATION_LIMIT_WINDOW_MS,
    getConfig,
    getDefaultMode,
    parseRequestedMode,
    isModeAllowed,
    validateCounterValue,
    filterTagIds,

    // Counter writes
    createCounter,
    checkNewCounters,
    getBaseUrl
  } = deps;

  function buildCreatedCounterPayload(counter, auth, tagOwnerId) {
    const ownerKnown = isKnownOwner(counter.owner_id);
    const isAdmin = auth?.type === 'admin';
    const isOwner = Boolean(
      counter.owner_id && auth?.user?.id === counter.owner_id
    );
    const canAdminTag = isAdmin && (!counter.owner_id || !ownerKnown);
    const canEditTags = Boolean(isOwner || canAdminTag);
    const canShowTags = Boolean(
      tagOwnerId &&
      ((counter.owner_id && counter.owner_id === tagOwnerId) ||
        (isAdmin && (!counter.owner_id || !ownerKnown)))
    );
    return {
      ...serializeCounterWithStats(counter, {
        includeNote: true,
        includeTags: canShowTags,
        includeOwner: true,
        tagOwnerId: canShowTags ? tagOwnerId : null
      }),
      canEditTags,
      ownerUsername: counter.owner_id
        ? getUserById(counter.owner_id)?.username || ''
        : ''
    };
  }

  /* -------------------------------------------------------------------------- */
  /* Create Counter                                                             */
  /* -------------------------------------------------------------------------- */
  app.post('/api/counters', (req, res) => {
    if (isPrivateMode()) {
      const auth = authenticateRequest(req);
      if (!auth || (auth.type !== 'admin' && auth.type !== 'user')) {
        return res.status(401).json({ error: 'unauthorized' });
      }
    }

    const refused = checkNewCounters({
      auth: authenticateRequest(req),
      adding: 1
    });
    if (refused) {
      return res
        .status(refused.status)
        .json({ error: refused.error, message: refused.message });
    }

    // IPv6 counts per network
    const clientIp = visitorNetwork(getClientIp(req) || 'unknown');
    if (!isPrivateMode()) {
      const rateCheck = checkCreationRate(clientIp);
      if (!rateCheck.allowed) {
        const retrySeconds = rateCheck.retryAfterSeconds;
        const prettySeconds =
          retrySeconds === 1 ? '1 second' : `${retrySeconds} seconds`;
        res.set('Retry-After', String(Math.max(1, retrySeconds || 1)));
        return res.status(429).json({
          error: 'rate_limited',
          message: `Too many new counters at once. Try again in about ${prettySeconds}.`,
          retryAfterSeconds: retrySeconds,
          limit: CREATION_LIMIT_COUNT,
          windowSeconds: Math.round(CREATION_LIMIT_WINDOW_MS / 1000)
        });
      }
    }

    const runtimeConfig = getConfig();
    const defaultMode = getDefaultMode(runtimeConfig);
    const {
      label = '',
      note = '',
      startValue = 0,
      tags = [],
      mode
    } = req.body || {};
    const requestedModeInput = typeof mode === 'string' ? mode : defaultMode;
    const normalizedLabel =
      typeof label === 'string' ? label.trim().slice(0, 80) : '';
    const normalizedNote =
      typeof note === 'string' ? note.trim().slice(0, NOTE_LIMIT) : '';
    const startValidation = validateCounterValue(startValue);
    const auth = authenticateRequest(req);
    const ownerId =
      auth && (auth.type === 'admin' || auth.type === 'user')
        ? auth.user?.id || null
        : null;
    const tagIds = filterTagIds(Array.isArray(tags) ? tags : [], ownerId);
    const modeResult = parseRequestedMode(requestedModeInput);
    if (modeResult.error) {
      return res.status(400).json({ error: modeResult.error });
    }

    const requestedMode = modeResult.mode;
    if (!isModeAllowed(requestedMode, runtimeConfig)) {
      return res.status(400).json({ error: 'mode_not_allowed' });
    }
    
    if (startValidation.error) {
      const errorPayload = { error: startValidation.error };
      if (startValidation.message) {
        errorPayload.message = startValidation.message;
      }
      return res.status(400).json(errorPayload);
    }

    const counter = createCounter({
      label: normalizedLabel,
      note: normalizedNote,
      startValue: startValidation.value,
      mode: requestedMode,
      tags: tagIds,
      ownerId
    });
    if (!isPrivateMode()) {
      recordCreationAttempt(clientIp);
    }

    const baseUrl = getBaseUrl(req);
    const embedUrl = `${baseUrl}/embed/${counter.id}.js`;
    const embedCode = `<script async src="${embedUrl}"></script>`;
    const embedSvgUrl = `${baseUrl}/embed/${counter.id}.svg`;
    const embedSvgCode = `<img src="${embedSvgUrl}" alt="Voux counter">`;
    return res.status(201).json({
      counter: buildCreatedCounterPayload(counter, auth, ownerId),
      embedCode,
      embedUrl,
      embedSvgCode,
      embedSvgUrl
    });
  });
}

module.exports = registerCounterCreateRoutes;
