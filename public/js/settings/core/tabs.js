/*
  public/js/settings/core/tabs.js

  Settings pages. /settings lists every section the user can open, and each
  section has its own address like /settings/branding.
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
    allowedTargets = new Set(allowedIds);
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

    // Esc goes back to the list, after it closed whatever is open first.
    // Runs before the other Esc handlers, so it still sees what is open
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
