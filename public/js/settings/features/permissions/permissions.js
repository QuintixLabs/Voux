/*
  public/js/settings/features/permissions/permissions.js

  Owner/admin permissions UI and modal flows.
*/

/* -------------------------------------------------------------------------- */
/* Permissions manager                                                        */
/* -------------------------------------------------------------------------- */
function createAdminPermissionsManager(deps) {
  const {
    // Permissions modal controls
    adminDefaultsOpen,
    adminPermModal,
    adminPermTitle,
    adminPermGrid,
    adminPermSave,
    adminPermCancel,
    adminPermReset,
    purgeInactiveButton,

    // Permissions config
    ADMIN_PERMISSION_ITEMS,

    // Requests + feedback
    authFetch,
    showToast,
    showAlert,
    normalizeAuthMessage,

    // Settings shell
    initSettingsTabs,
    getActiveUser,
    onUsersChanged,
    fetchSettings
  } = deps;

  let adminPermissionsDefaults = null;
  let adminPermissionsOverrides = null;
  let adminPermMode = null;
  let adminDefaultsSaving = false;
  let adminDefaultsPending = false;
  let activeAdminPermUser = null;
  let listenersBound = false;

  /* -------------------------------------------------------------------------- */
  /* Permissions UI visibility                                                  */
  /* -------------------------------------------------------------------------- */
  function getAllowedSettingsCards(perms) {
    if (!perms) {
      return [
        'settingsPanel',
        'brandingCard',
        'backupCard',
        'apiKeysCard',
        'usersCard'
      ];
    }
    const allowed = [];
    if (perms.runtime) allowed.push('settingsPanel');
    if (perms.branding) allowed.push('brandingCard');
    allowed.push('backupCard');
    if (perms.apiKeys) allowed.push('apiKeysCard');
    if (perms.users) allowed.push('usersCard');
    return allowed;
  }

  function applyAdminPermissionsUI(perms, isOwner) {
    if (adminDefaultsOpen) {
      adminDefaultsOpen.classList.toggle('hidden', !isOwner);
    }

    const allowedIds = isOwner
      ? getAllowedSettingsCards(null)
      : getAllowedSettingsCards(perms);
    initSettingsTabs(allowedIds);
    if (purgeInactiveButton) {
      const canPurgeInactive = isOwner || (perms && perms.runtime);
      purgeInactiveButton.disabled = !canPurgeInactive;
      purgeInactiveButton.classList.toggle('disabled', !canPurgeInactive);
    }
  }

  function renderPermissionsGrid(container, values) {
    if (!container) return;
    container.innerHTML = '';
    ADMIN_PERMISSION_ITEMS.forEach((item) => {
      const row = document.createElement('label');
      row.className = 'ui-permission';
      const text = document.createElement('span');
      text.textContent = item.label;
      const hint = document.createElement('small');
      hint.textContent = item.hint;
      text.append(hint);

      const toggle = document.createElement('input');
      toggle.type = 'checkbox';
      toggle.className = 'ui-switch';
      toggle.setAttribute('role', 'switch');
      toggle.dataset.perm = item.key;
      toggle.checked = Boolean(values[item.key]);
      row.append(text, toggle);
      container.appendChild(row);
    });
  }

  /* -------------------------------------------------------------------------- */
  /* Permissions API                                                            */
  /* -------------------------------------------------------------------------- */
  async function loadAdminPermissions() {
    if (!getActiveUser()?.isOwner) return;
    try {
      const res = await authFetch('/api/admin-permissions');
      if (!res.ok) throw new Error('Unable to load permissions');
      const data = await res.json();
      adminPermissionsDefaults = data.defaults || {};
      adminPermissionsOverrides = data.overrides || {};
    } catch (error) {
      console.warn(error);
    }
  }

  async function saveAdminDefaults(values) {
    if (!adminPermissionsDefaults) return;
    if (values && typeof values === 'object') {
      adminPermissionsDefaults = { ...adminPermissionsDefaults, ...values };
    }

    if (adminDefaultsSaving) {
      adminDefaultsPending = true;
      return;
    }
    adminDefaultsSaving = true;
    const res = await authFetch('/api/admin-permissions', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ defaults: adminPermissionsDefaults })
    });

    if (!res.ok) {
      adminDefaultsSaving = false;
      if (adminDefaultsPending) {
        adminDefaultsPending = false;
        saveAdminDefaults();
      }
      await showAlert(
        normalizeAuthMessage(null, 'Failed to update admin permissions.')
      );
      return;
    }
    
    await res.json().catch(() => ({}));
    adminDefaultsSaving = false;
    if (adminDefaultsPending) {
      adminDefaultsPending = false;
      saveAdminDefaults();
      return;
    }
    showToast('Admin permissions updated.');
  }

  /* -------------------------------------------------------------------------- */
  /* Permissions modals                                                         */
  /* -------------------------------------------------------------------------- */
  async function openAdminDefaults() {
    if (!adminPermModal || !adminPermGrid || !getActiveUser()?.isOwner) return;
    if (!adminPermissionsDefaults) {
      await loadAdminPermissions();
    }
    adminPermMode = 'defaults';
    activeAdminPermUser = null;

    if (adminPermTitle)
      adminPermTitle.textContent = 'Default admin permissions';
    if (adminPermReset) adminPermReset.classList.add('hidden');
    const defaults = adminPermissionsDefaults || {};
    renderPermissionsGrid(adminPermGrid, { ...defaults });
    adminPermModal.classList.add('modal-overlay--open');
    adminPermModal.setAttribute('aria-hidden', 'false');
    document.body.classList.add('modal-open');
  }

  async function openAdminPermissions(user) {
    if (!adminPermModal || !adminPermGrid) return;
    // changing someone's role resets theirs
    await loadAdminPermissions();
    adminPermMode = 'user';
    activeAdminPermUser = user;
    const label = user.displayName
      ? `${user.displayName} (${user.username})`
      : user.username;
    if (adminPermTitle) adminPermTitle.textContent = `Permissions for ${label}`;
    if (adminPermReset) adminPermReset.classList.remove('hidden');
    const defaults = adminPermissionsDefaults || {};
    const override =
      (adminPermissionsOverrides && adminPermissionsOverrides[user.id]) || null;
    const current = { ...defaults, ...(override || {}) };
    renderPermissionsGrid(adminPermGrid, current);
    adminPermModal.classList.add('modal-overlay--open');
    adminPermModal.setAttribute('aria-hidden', 'false');
    document.body.classList.add('modal-open');
  }

  function closeAdminPermissions() {
    if (!adminPermModal) return;
    adminPermModal.classList.remove('modal-overlay--open');
    adminPermModal.setAttribute('aria-hidden', 'true');
    document.body.classList.remove('modal-open');
    adminPermMode = null;
    activeAdminPermUser = null;
  }

  /* -------------------------------------------------------------------------- */
  /* Save/reset handlers                                                        */
  /* -------------------------------------------------------------------------- */
  async function handleReset() {
    if (!activeAdminPermUser) return;
    const res = await authFetch(
      `/api/admin-permissions/${activeAdminPermUser.id}`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ override: {} })
      }
    );
    if (!res.ok) {
      await showAlert(
        normalizeAuthMessage(null, 'Failed to reset permissions.')
      );
      return;
    }
    adminPermissionsOverrides = (await res.json()).overrides || {};
    try {
      const data = await fetchSettings();
      if (data?.adminPermissions?.defaults) {
        adminPermissionsDefaults = data.adminPermissions.defaults;
      }
    } catch {
      // ignore: keep current defaults if refresh fails
    }
    const label =
      activeAdminPermUser.displayName || activeAdminPermUser.username || 'user';
    closeAdminPermissions();
    onUsersChanged?.();
    showToast(`Permissions reset for ${label}`);
  }

  async function handleSave() {
    if (!adminPermGrid) return;
    const values = {};
    adminPermGrid.querySelectorAll('[data-perm]').forEach((toggle) => {
      values[toggle.dataset.perm] = toggle.checked;
    });

    if (adminPermMode === 'defaults') {
      await saveAdminDefaults(values);
      closeAdminPermissions();
      return;
    }

    if (!activeAdminPermUser) return;
    const res = await authFetch(
      `/api/admin-permissions/${activeAdminPermUser.id}`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ override: values })
      }
    );

    if (!res.ok) {
      await showAlert(
        normalizeAuthMessage(null, 'Failed to update permissions.')
      );
      return;
    }

    adminPermissionsOverrides = (await res.json()).overrides || {};
    closeAdminPermissions();
    onUsersChanged?.();
    showToast('Permissions updated.');
  }

  /* -------------------------------------------------------------------------- */
  /* Event wiring                                                               */
  /* -------------------------------------------------------------------------- */
  function setup() {
    if (listenersBound) return;
    listenersBound = true;
    adminDefaultsOpen?.addEventListener('click', () => {
      openAdminDefaults();
    });

    adminPermCancel?.addEventListener('click', closeAdminPermissions);
    adminPermModal?.addEventListener('click', (event) => {
      if (event.target === adminPermModal) closeAdminPermissions();
    });

    adminPermReset?.addEventListener('click', () => {
      handleReset();
    });

    adminPermSave?.addEventListener('click', () => {
      handleSave();
    });
  }

  return {
    // Lifecycle
    setup,

    // Permissions UI
    applyAdminPermissionsUI,

    // Permissions data
    loadAdminPermissions,
    openAdminPermissions
  };
}

export { createAdminPermissionsManager };
