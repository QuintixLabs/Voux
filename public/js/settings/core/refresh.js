/*
  public/js/settings/core/refresh.js

  Gets the newest settings when you open a section or come back to the tab.
*/

function createSettingsRefresh(deps) {
  const {
    authFetch,
    saveBar,

    // Lists
    usersPager,
    apiKeyPager,
    renderUsersPage,
    renderApiKeys,

    // Forms + permissions
    formManager,
    togglesManager,
    adminPermissionsManager,
    applyConfigUpdate,
    getActiveUser,
    setActiveUser
  } = deps;

  let lastConfig = '';

  const isOpen = (id) =>
    !document.getElementById(id).classList.contains('hidden');

  // Not in the middle of a popup or a dropdown
  function canRefresh() {
    return (
      !document.hidden &&
      !document.querySelector(
        '.modal-overlay--open, .ui-select[aria-expanded="true"]'
      )
    );
  }

  /* -------------------------------------------------------------------------- */
  /* Lists                                                                      */
  /* -------------------------------------------------------------------------- */
  // Keeps the search, filter and page
  async function refreshList(url, key, pager, render) {
    const before = pager.list;
    const res = await authFetch(url);
    if (!res.ok) return;
    const next = (await res.json())[key];
    // a newer list loaded in the meantime
    if (!Array.isArray(next) || pager.list !== before || !canRefresh()) return;
    if (JSON.stringify(next) === JSON.stringify(before)) return;
    pager.list = next;
    render();
  }

  /* -------------------------------------------------------------------------- */
  /* Forms                                                                      */
  /* -------------------------------------------------------------------------- */
  function readFields() {
    const fields = document.querySelectorAll(
      ':is(#settingsPanel, #brandingCard, #backupCard) :is(input, select)'
    );
    return JSON.stringify(
      [...fields].map((field) => [field.value, field.checked])
    );
  }

  // Never touches unsaved changes
  async function refreshForms() {
    if (saveBar.isDirty()) return;
    const before = readFields();
    const { config, adminPermissions, backupDirectory } =
      await formManager.fetchSettings();
    // something was typed or saved in the meantime
    if (saveBar.isDirty() || readFields() !== before || !canRefresh()) return;

    if (JSON.stringify(config) !== lastConfig) {
      lastConfig = JSON.stringify(config);
      formManager.populateForm(config, { backupDirectory });
      togglesManager.markSaved();
      saveBar.update();
      applyConfigUpdate({ config });
    }
    refreshPermissions(adminPermissions?.effective || null);
  }

  // The owner changed what this admin can open
  function refreshPermissions(next) {
    const user = getActiveUser();
    if (JSON.stringify(next) === JSON.stringify(user.adminPermissions)) return;
    setActiveUser({ ...user, adminPermissions: next });
    adminPermissionsManager.applyAdminPermissionsUI(next, Boolean(user.isOwner));
  }

  /* -------------------------------------------------------------------------- */
  /* Refresh                                                                    */
  /* -------------------------------------------------------------------------- */
  function refresh() {
    if (!canRefresh()) return;
    const jobs = [refreshForms()];
    if (isOpen('usersCard')) {
      jobs.push(
        refreshList('/api/users', 'users', usersPager, renderUsersPage),
        adminPermissionsManager.loadAdminPermissions()
      );
    }
    if (isOpen('apiKeysCard')) {
      jobs.push(refreshList('/api/api-keys', 'keys', apiKeyPager, renderApiKeys));
    }
    // when it fails, everything stays as it was
    Promise.allSettled(jobs);
  }

  function start() {
    document.addEventListener('visibilitychange', refresh);
    document.addEventListener('voux:settings-section', refresh);
  }

  return { start };
}

export { createSettingsRefresh };
