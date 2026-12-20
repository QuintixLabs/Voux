/*
  public/js/layout/footer/height.js

  Keeps the footer at its place while the page loads.
*/

(() => {
  const getKey = () => `voux_height:${window.location.pathname}`;
  const getSize = () => `${window.innerWidth}x${window.innerHeight}`;

  try {
    const saved = JSON.parse(sessionStorage.getItem(getKey()) || 'null');
    if (saved?.size === getSize()) {
      const root = document.documentElement;
      root.style.setProperty('--page-height', `${saved.height}px`);
      root.dataset.height = '';
    }
  } catch {}

  window.addEventListener('pagehide', () => {
    // still loading, so it isn't as tall as it gets
    if (
      document.body.matches('.dashboard-initializing, .settings-footer-hidden')
    ) {
      return;
    }
    const { height } = document
      .querySelector('main.page')
      .getBoundingClientRect();
    try {
      sessionStorage.setItem(
        getKey(),
        JSON.stringify({ size: getSize(), height })
      );
    } catch {}
  });
})();
