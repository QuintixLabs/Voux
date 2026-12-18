/*
  public/js/utils/ui/saveBar.js

  The bar that slides in at the bottom while there are unsaved changes.
*/

/* -------------------------------------------------------------------------- */
/* Save bar                                                                   */
/* -------------------------------------------------------------------------- */
function createSaveBar() {
  const bar = document.getElementById('saveBar');
  const saveButton = document.getElementById('saveBarSave');
  const discardButton = document.getElementById('saveBarDiscard');
  // each form adds { isDirty, save, discard }
  const forms = [];
  let saving = false;
  let warningTimer = null;

  const getChanged = () => forms.filter((form) => form.isDirty());

  function update() {
    const open = getChanged().length > 0;
    bar.classList.toggle('is-open', open);
    bar.inert = !open;
    if (!open) bar.classList.remove('is-warning');
  }

  function add(form) {
    forms.push(form);
  }

  async function save() {
    if (saving) return;
    // the buttons keep their look, saving is too quick to show it
    saving = true;
    try {
      for (const form of getChanged()) await form.save();
    } finally {
      saving = false;
      update();
    }
  }

  function discard() {
    if (saving) return;
    getChanged().forEach((form) => form.discard());
    update();
  }

  // Someone tried to leave: turn the bar red for 3 seconds and make sure it's
  // on screen. Trying again starts the 3 seconds over
  function warn() {
    bar.classList.add('is-warning');
    clearTimeout(warningTimer);
    warningTimer = setTimeout(() => bar.classList.remove('is-warning'), 3000);
    bar.scrollIntoView({ block: 'nearest' });
  }

  // Stay on the page while something is unsaved
  function handleLeave(event) {
    const target = event.target.closest?.('a[href], #navAccountLogout');
    if (!target || !getChanged().length) return;
    const opensElsewhere =
      target.target === '_blank' ||
      event.ctrlKey ||
      event.metaKey ||
      event.shiftKey;
    if (target.matches('a') && opensElsewhere) return;
    event.preventDefault();
    event.stopImmediatePropagation();
    document
      .getElementById('navAccountMenu')
      ?.classList.remove('account-menu--open');
    warn();
  }

  document.addEventListener('click', handleLeave, true);
  // Reload, close and the browser's back button: only the browser can ask here
  window.addEventListener('beforeunload', (event) => {
    if (!getChanged().length) return;
    event.preventDefault();
    warn();
  });
  // Back between settings sections keeps the changes, so just point at the bar
  window.addEventListener('popstate', () => {
    if (getChanged().length) warn();
  });

  saveButton.addEventListener('click', save);
  discardButton.addEventListener('click', discard);

  return { add, update, save, isDirty: () => getChanged().length > 0 };
}

export { createSaveBar };
