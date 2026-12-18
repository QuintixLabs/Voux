/*
  public/js/home/features/embed/embed.js

  Embed mode toggles and live counter preview rendering.
*/

/* -------------------------------------------------------------------------- */
/* Embed manager                                                              */
/* -------------------------------------------------------------------------- */
function createHomeEmbedManager(deps) {
  const {
    embedToggles,
    embedPanels,
    embedDescs,
    previewTarget,
    previewSvgTarget
  } = deps;

  let embedMode = 'script';

  function setEmbedMode(mode) {
    const target = mode === 'svg' ? 'svg' : 'script';
    embedMode = target;
    embedToggles.forEach((toggle) => {
      toggle.setAttribute(
        'aria-pressed',
        String(toggle.dataset.embed === target)
      );
    });
    embedPanels.forEach((panel) => {
      panel.classList.toggle('hidden', panel.dataset.embedPanel !== target);
    });
    embedDescs.forEach((desc) => {
      desc.classList.toggle('hidden', desc.dataset.embedDesc !== target);
    });
  }

  function getEmbedMode() {
    return embedMode;
  }

  function bindEmbedToggleEvents() {
    embedToggles.forEach((toggle) => {
      toggle.addEventListener('click', () =>
        setEmbedMode(toggle.dataset.embed || 'script')
      );
    });
  }

  // under each code block: the script running, and the real SVG image as it is
  function renderPreview(embedUrl, embedSvgUrl) {
    if (previewSvgTarget && embedSvgUrl) {
      renderSvgPreview(appendPreviewParam(embedSvgUrl));
    }
    if (!previewTarget) return;
    previewTarget.innerHTML = '';

    const wrapper = document.createElement('span');
    wrapper.className = 'counter-widget';

    const script = document.createElement('script');
    script.async = true;
    script.src = appendPreviewParam(embedUrl);

    wrapper.appendChild(script);
    previewTarget.appendChild(wrapper);
  }

  // The real SVG, trimmed to its text so the box can center it. The SVG is
  // at least 160px wide with its text on the left, which looks off-center
  async function renderSvgPreview(url) {
    const root =
      previewSvgTarget.shadowRoot || previewSvgTarget.attachShadow({ mode: 'open' });
    try {
      const res = await fetch(url, { cache: 'no-store' });
      if (!res.ok) throw new Error('svg preview failed');
      const markup = (await res.text()).replace(/^<\?xml[^>]*>\s*/, '');
      root.innerHTML = `<style>svg{display:block;max-width:100%;max-height:56px;height:auto;pointer-events:none}</style>${markup}`;
      const svg = root.querySelector('svg');
      // measured in a copy on the page, the tab may be hidden right now
      const probe = document.createElement('div');
      probe.style.cssText = 'position:absolute;visibility:hidden;left:-9999px;top:0';
      probe.innerHTML = markup;
      document.body.appendChild(probe);
      const text = probe.querySelector('svg').getBBox();
      probe.remove();
      const height = svg.viewBox.baseVal.height;
      const width = Math.ceil(text.width) + 4;
      svg.setAttribute('viewBox', `${Math.floor(text.x) - 2} 0 ${width} ${height}`);
      svg.setAttribute('width', width);
    } catch {
      root.innerHTML = '';
    }
  }
  function appendPreviewParam(url) {
    try {
      const parsed = new URL(url, window.location.origin);
      parsed.searchParams.set('preview', '1');
      return parsed.toString();
    } catch {
      return url.includes('?') ? `${url}&preview=1` : `${url}?preview=1`;
    }
  }

  return {
    setEmbedMode,
    getEmbedMode,
    bindEmbedToggleEvents,
    renderPreview
  };
}

export { createHomeEmbedManager };
