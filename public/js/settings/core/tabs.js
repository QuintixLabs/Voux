/*
  public/js/settings/core/tabs.js

  Switching between the settings pages.
*/

/* -------------------------------------------------------------------------- */
/* Pages manager                                                              */
/* -------------------------------------------------------------------------- */
function createSettingsTabsManager(deps) {
  const { settingsTabs, settingsTabButtons } = deps;
  const backLink = document.getElementById('settingsBack');
  let allowedTargets = new Set();
  let ready = false;

  function findLink(pathname) {
    const current = pathname.replace(/\/+$/, '');
    return settingsTabButtons.find(
      (link) =>
        link.getAttribute('href') === current &&
        allowedTargets.has(link.dataset.target)
    );
  }

  // Show the page for the current address, or the list when there is none
  function render() {
    const active = findLink(window.location.pathname);
    // a section they can't open: the address goes back to the list too
    if (!active && window.location.pathname !== '/settings') {
      window.history.replaceState(null, '', '/settings');
    }
    settingsTabs.hidden = Boolean(active);
    backLink.hidden = !active;
    document.querySelectorAll('.settings-card').forEach((card) => {
      card.classList.toggle('hidden', card.id !== active?.dataset.target);
    });
    if (active) {
      document.dispatchEvent(
        new CustomEvent('voux:settings-section', { detail: active.dataset.target })
      );
    }
  }

  function navigate(event) {
    // let the browser handle new tabs and windows
    if (
      event.defaultPrevented ||
      event.button !== 0 ||
      event.metaKey ||
      event.ctrlKey ||
      event.shiftKey ||
      event.altKey
    ) {
      return;
    }
    event.preventDefault();
    window.history.pushState(null, '', event.currentTarget.href);
    render();
    window.scrollTo(0, 0);
  }

  function initSettingsTabs(allowedIds = []) {
    if (!settingsTabs || !backLink) return;
    // a plugin's own sections, it only puts them in the page for who may open them
    const extra = settingsTabButtons
      .filter((link) => link.hasAttribute('data-extra'))
      .map((link) => link.dataset.target);
    allowedTargets = new Set([...allowedIds, ...extra]);
    settingsTabButtons.forEach((link) => {
      link.classList.toggle('hidden', !allowedTargets.has(link.dataset.target));
    });
    render();

    if (ready) return;
    ready = true;
    [...settingsTabButtons, backLink].forEach((link) =>
      link.addEventListener('click', navigate)
    );
    window.addEventListener('popstate', render);

    // Esc goes back to the list, when nothing else is open
    window.addEventListener(
      'keydown',
      (event) => {
        if (event.key !== 'Escape' || event.repeat || backLink.hidden) return;
        const somethingIsOpen = document.querySelector(
          '.modal-overlay--open, .account-menu--open, .ui-select[aria-expanded="true"], :popover-open, .pcr-app.visible'
        );
        if (somethingIsOpen) return;
        // typing in a field: the first Esc leaves the field
        const field = document.activeElement;
        if (
          field?.matches(
            'textarea, select, input:not([type="checkbox"], [type="radio"])'
          )
        ) {
          field.blur();
          return;
        }
        // a click, so unsaved changes still stop it like the Back link does
        backLink.click();
      },
      true
    );
  }

  return { initSettingsTabs };
}

export { createSettingsTabsManager };
