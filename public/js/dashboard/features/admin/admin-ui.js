/*
  public/js/dashboard/features/admin/admin-ui.js

  Dashboard admin-specific UI state and control helpers.
*/

/* -------------------------------------------------------------------------- */
/* Admin UI manager                                                           */
/* -------------------------------------------------------------------------- */
function createDashboardAdminUi(deps) {
  const {
    // State
    state,

    // Filter controls
    modeFilterSelect,
    sortFilterSelect,

    // Admin actions
    deleteFilteredBtn,
    deleteAllBtn,
    deleteSelectedBtn,
    ownerFilterWrap,
    tagFilterCreateBtn,
    createTagManageBtn,

    // Mode select
    adminCooldownSelect,

    // Create UI
    createCard,

    // Preferences + mode helpers
    saveOwnerFilterPreference,
    applyAllowedModesToSelect
  } = deps;

  /* -------------------------------------------------------------------------- */
  /* Owner/filter visibility                                                    */
  /* -------------------------------------------------------------------------- */
  function syncOwnerFilterToggle() {
    const toggle = document.querySelector('#ownerFilterToggle');
    if (!toggle) return;
    toggle.checked = state.ownerOnly;
  }

  function updateCreateCardVisibility() {
    if (!createCard) return;
    const canCreate = !state.privateMode || Boolean(state.user);
    if (canCreate) {
      createCard.classList.remove('hidden');
    } else {
      createCard.classList.add('hidden');
    }
  }

  function updateDeleteButtonLabels() {
    const myOnly = Boolean(state.ownerOnly);
    if (deleteAllBtn) {
      deleteAllBtn.querySelector('span').textContent = myOnly ? 'Delete all of mine' : 'Delete all';
    }
    if (deleteFilteredBtn) {
      deleteFilteredBtn.querySelector('span').textContent = myOnly
        ? 'Delete my filtered'
        : 'Delete filtered';
    }
  }

  function updateDeleteFilteredState() {
    updateDeleteButtonLabels();
    if (modeFilterSelect) {
      modeFilterSelect.value = state.modeFilter;
    }
    if (sortFilterSelect) {
      sortFilterSelect.value = state.sort || 'newest';
    }

    const dangerAllowed =
      !state.isAdmin || state.user?.adminPermissions?.danger === true;
    const allowMyDanger = dangerAllowed || (state.isAdmin && state.ownerOnly);
    const isGlobal = state.modeFilter === 'all';
    
    if (deleteFilteredBtn) {
      deleteFilteredBtn.disabled = isGlobal || !allowMyDanger;
      deleteFilteredBtn.classList.toggle('hidden', isGlobal || !allowMyDanger);
    }
    if (deleteAllBtn) {
      deleteAllBtn.classList.toggle('hidden', !isGlobal || !allowMyDanger);
      deleteAllBtn.disabled = !isGlobal || !allowMyDanger;
    }
    if (deleteSelectedBtn) {
      deleteSelectedBtn.disabled = !allowMyDanger;
      deleteSelectedBtn.classList.toggle('hidden', !allowMyDanger);
    }
  }

  function updateAdminVisibility() {
    const isAdmin = state.isAdmin;
    const hasUser = Boolean(state.user);
    tagFilterCreateBtn?.classList.toggle('hidden', !hasUser);
    createTagManageBtn?.classList.toggle('hidden', !hasUser);

    if (!isAdmin) {
      state.ownerOnly = false;
    }

    const dangerAllowed =
      !state.isAdmin || state.user?.adminPermissions?.danger === true;

    if (isAdmin && !dangerAllowed) {
      state.ownerOnly = true;
      state.ownerOnlyForced = true;
      saveOwnerFilterPreference(true);
    } else if (isAdmin && state.ownerOnlyForced) {
      state.ownerOnly = false;
      state.ownerOnlyForced = false;
      saveOwnerFilterPreference(false);
    }

    ownerFilterWrap?.classList.toggle(
      'hidden',
      !isAdmin || (isAdmin && !dangerAllowed)
    );
    
    syncOwnerFilterToggle();
    updateDeleteFilteredState();
  }

  /* -------------------------------------------------------------------------- */
  /* Mode select                                                                */
  /* -------------------------------------------------------------------------- */
  function refreshAdminModeControls() {
    if (!adminCooldownSelect) return;
    applyAllowedModesToSelect(adminCooldownSelect, state.allowedModes);
  }

  return {
    // Owner/filter visibility
    syncOwnerFilterToggle,
    updateCreateCardVisibility,
    updateDeleteFilteredState,
    updateDeleteButtonLabels,
    updateAdminVisibility,

    // Mode select
    refreshAdminModeControls
  };
}

export { createDashboardAdminUi };
