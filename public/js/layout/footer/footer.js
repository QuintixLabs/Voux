/*
  public/js/layout/footer/footer.js

  Injects footer markup and sets year, version, branding text.
*/

/* -------------------------------------------------------------------------- */
/* Variables                                                                  */
/* -------------------------------------------------------------------------- */
const RELEASES_URL = 'https://github.com/QuintixLabs/Voux/releases/latest';
const RELEASES_API_URL = 'https://api.github.com/repos/QuintixLabs/Voux/releases/latest'; // prettier-ignore

let footerRoots = [];
let footerConfig = null;
let footerSessionUser = null;

/* -------------------------------------------------------------------------- */
/* Footer bootstrap                                                           */
/* -------------------------------------------------------------------------- */
async function injectFooter() {
  const roots = document.querySelectorAll('[data-footer-root]');
  if (!roots.length) return;
  footerRoots = Array.from(roots);
  footerSessionUser = window.VouxState?.peekSession?.()?.user || null;

  try {
    const configPromise = window.VouxState?.getConfig
      ? window.VouxState.getConfig()
      : fetch('/api/config').then((res) => (res.ok ? res.json() : null));
    const sessionPromise = Promise.resolve(
      window.VouxState?.peekSession ? window.VouxState.peekSession() : null
    );

    const footerMarkup = await fetch('/footer.html').then((res) => {
      if (!res.ok) throw new Error('footer_load_failed');
      return res.text();
    });

    footerRoots.forEach((root) => {
      root.innerHTML = footerMarkup;
      hydrateFooter(root, null, null);
    });

    const [config, session] = await Promise.all([
      configPromise,
      sessionPromise
    ]);
    footerConfig = config || null;
    footerSessionUser = session?.user || footerSessionUser || null;
    footerRoots.forEach((root) => {
      hydrateFooter(root, footerConfig, footerSessionUser);
    });
  } catch (error) {
    if (error?.name !== 'AbortError') {
      console.warn('Footer failed to load', error);
    }
  }
}

/* -------------------------------------------------------------------------- */
/* Footer render                                                              */
/* -------------------------------------------------------------------------- */
function hydrateFooter(root, config, user) {
  const yearEl = root.querySelector('[data-footer-year]');
  if (yearEl) {
    yearEl.textContent = new Date().getFullYear();
  }
  const versionEl = root.querySelector('[data-footer-version]');
  if (versionEl) {
    const version = config?.version;
    versionEl.textContent = version ? `v${version}` : 'v?.?.?';
  }
  const updateEl = root.querySelector('[data-footer-update]');
  if (updateEl) {
    updateEl.classList.add('hidden');
  }
  
  const brandName = (config?.brandName || 'Voux').trim() || 'Voux';
  const brandHeading = root.querySelector('[data-brand-name]');
  if (brandHeading) {
    brandHeading.textContent = `About ${brandName}`;
  }
  const brandDesc = root.querySelector('[data-brand-description]');
  if (brandDesc) {
    brandDesc.textContent = `${brandName} is a free and open source counter for blogs and websites.`;
  }
  if (user?.isAdmin) {
    checkForUpdates(updateEl, config?.version);
  }
}

/* -------------------------------------------------------------------------- */
/* Update checks                                                              */
/* -------------------------------------------------------------------------- */
function normalizeVersionLabel(version) {
  if (!version) return '';
  return String(version).startsWith('v') ? String(version) : `v${version}`;
}

function compareVersions(a, b) {
  const strip = (value) => String(value || '').replace(/^v/i, '');
  const partsA = strip(a)
    .split('.')
    .map((part) => parseInt(part, 10) || 0);

  const partsB = strip(b)
    .split('.')
    .map((part) => parseInt(part, 10) || 0);

  const maxLen = Math.max(partsA.length, partsB.length);
  for (let i = 0; i < maxLen; i += 1) {
    const left = partsA[i] || 0;
    const right = partsB[i] || 0;
    if (left > right) return 1;
    if (left < right) return -1;
  }
  return 0;
}

// GitHub only answers 60 times an hour, so the answer is kept for 6 hours
// (a failed check for 1 hour) instead of asking on every page
const UPDATE_CACHE_KEY = 'voux_latest_release';
const UPDATE_CACHE_MS = 6 * 60 * 60 * 1000;
const UPDATE_RETRY_MS = 60 * 60 * 1000;
let latestReleaseRequest = null;

function readLatestRelease() {
  try {
    const saved = JSON.parse(localStorage.getItem(UPDATE_CACHE_KEY) || 'null');
    if (!saved || typeof saved.at !== 'number') return null;
    const age = Date.now() - saved.at;
    const maxAge = saved.latest ? UPDATE_CACHE_MS : UPDATE_RETRY_MS;
    return age >= 0 && age < maxAge ? saved : null;
  } catch {
    return null;
  }
}

function saveLatestRelease(latest) {
  try {
    localStorage.setItem(
      UPDATE_CACHE_KEY,
      JSON.stringify({ latest: latest || '', at: Date.now() })
    );
  } catch {}
}

function getLatestRelease() {
  const saved = readLatestRelease();
  if (saved) return Promise.resolve(saved.latest);
  if (!latestReleaseRequest) {
    latestReleaseRequest = fetch(RELEASES_API_URL)
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => data?.tag_name || data?.name || '')
      .catch(() => '')
      .then((latest) => {
        saveLatestRelease(latest);
        return latest;
      });
  }
  return latestReleaseRequest;
}

async function checkForUpdates(updateEl, currentVersion) {
  if (!updateEl || !currentVersion) return;
  try {
    const latest = await getLatestRelease();
    if (!latest) return;
    if (compareVersions(latest, currentVersion) > 0) {
      const label = `New version available · ${normalizeVersionLabel(latest)}`;
      updateEl.dataset.tooltip = label;
      updateEl.dataset.updateUrl = RELEASES_URL;
      updateEl.classList.remove('hidden');
      setupUpdateTooltip(updateEl);
    }
  } catch {}
}

function setupUpdateTooltip(updateEl) {
  if (!updateEl || updateEl.dataset.updateReady) return;
  updateEl.dataset.updateReady = 'true';

  const trigger = updateEl.querySelector('.footer__update');
  let tooltip = updateEl.querySelector('.footer__update-tooltip');
  if (!tooltip) {
    tooltip = document.createElement('a');
    tooltip.className = 'footer__update-tooltip';
    updateEl.appendChild(tooltip);
  }
  tooltip.href = updateEl.dataset.updateUrl || RELEASES_URL;
  tooltip.target = '_blank';
  tooltip.rel = 'noopener';
  tooltip.textContent = updateEl.dataset.tooltip || 'New version available';

  // minimal js animation for footer__update-tooltip
  //
  // footer__update-tooltip: close flow
  const closeTooltip = () => {
    if (!updateEl.classList.contains('is-open')) return;
    updateEl.classList.remove('is-open');
    updateEl.classList.add('is-closing');
    window.setTimeout(() => {
      updateEl.classList.remove('is-closing');
    }, 200);
  };

  trigger?.addEventListener('click', (event) => {
    event.stopPropagation();
    // footer__update-tooltip: toggle open/close
    if (updateEl.classList.contains('is-open')) {
      closeTooltip();
      return;
    }
    updateEl.classList.remove('is-closing');
    updateEl.classList.add('is-open');
  });

  document.addEventListener('click', () => {
    // footer__update-tooltip: close on outside click
    closeTooltip();
  });
}

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', injectFooter);
} else {
  injectFooter();
}

document.addEventListener('voux:session-updated', (event) => {
  footerSessionUser = event.detail?.user || null;
  if (!footerRoots.length) return;
  footerRoots.forEach((root) => {
    hydrateFooter(root, footerConfig, footerSessionUser);
  });
});
