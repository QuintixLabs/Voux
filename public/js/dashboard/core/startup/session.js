/*
  public/js/dashboard/core/startup/session.js

  Dashboard auth, session, and login-card state.
*/

/* -------------------------------------------------------------------------- */
/* Session manager                                                            */
/* -------------------------------------------------------------------------- */
function createDashboardSession(deps) {
  const {
    // State
    state,

    // Session requests
    hasSessionHint,
    loadOwnerFilterPreference,
    saveOwnerFilterPreference,
    fetchRuntimeConfig,
    fetchSession,

    // Theme
    themeHelper,

    // Dashboard shell
    dashboardCard,
    adminControls,
    paginationEl,
    deleteAllBtn,

    // Tag state sync
    renderTagFilterList,
    updateTagFilterButton,
    refreshTagSelectors,
    closeTagFilterMenu,

    // Dashboard state sync
    syncOwnerFilterToggle,
    refreshCounters,
    fetchTags,
    updateAdminVisibility,
    updateCreateCardVisibility,
    refreshAdminModeControls,
    updateDeleteFilteredState,
    cancelAutoRefresh,
    setSessionEventUser
  } = deps;

  let sessionRetryCount = 0;
  let sessionGraceUntil = 0;

  /* -------------------------------------------------------------------------- */
  /* Config + session checks                                                    */
  /* -------------------------------------------------------------------------- */
  async function fetchConfig() {
    try {
      const data = await fetchRuntimeConfig();
      if (!data) return;
      if (data.adminPageSize) {
        state.pageSize = Number(data.adminPageSize) || state.pageSize;
      }
      document.documentElement.style.setProperty(
        '--admin-page-size',
        state.pageSize
      );
      state.privateMode = Boolean(data.privateMode);
      state.allowedModes = normalizeAllowedModes(data.allowedModes);
      state.throttleSeconds = Number(data.unlimitedThrottleSeconds) || 0;
      themeHelper?.apply(data.theme);
      updateCreateCardVisibility();
      refreshAdminModeControls();
      updateDeleteFilteredState();
    } catch (error) {
      if (error?.name !== 'AbortError') {
        console.warn('Failed to fetch config', error);
      }
    }
  }

  async function checkSession() {
    try {
      const data = await fetchSession(false).catch(() => null);
      if (!data || !data.user) {
        if (hasSessionHint()) {
          if (!sessionGraceUntil) {
            sessionGraceUntil = Date.now() + 1000;
          }
          if (sessionRetryCount < 2 && Date.now() < sessionGraceUntil) {
            sessionRetryCount += 1;
            setTimeout(() => checkSession(), 250);
            return;
          }
        }
        sessionRetryCount = 0;
        sessionGraceUntil = 0;
        revealLoginCard();
        return;
      }
      sessionRetryCount = 0;
      sessionGraceUntil = 0;
      await setUserSession(data?.user || null, data?.adminPermissions || null);
      showDashboard();
    } catch (error) {
      console.warn('Session check failed', error);
      sessionRetryCount = 0;
      sessionGraceUntil = 0;
      revealLoginCard();
    }
  }

  /* -------------------------------------------------------------------------- */
  /* Dashboard visibility                                                       */
  /* -------------------------------------------------------------------------- */
  function finishDashboardInit() {
    document.body.classList.remove('dashboard-initializing');
  }

  function showDashboard() {
    finishDashboardInit();
    dashboardCard?.classList.remove('hidden');
    if (adminControls) {
      adminControls.classList.remove('hidden');
      adminControls.classList.remove('is-loading');
    }
  }

  function hideDashboard() {
    finishDashboardInit();
    cancelAutoRefresh();
    dashboardCard?.classList.add('hidden');
    adminControls?.classList.add('hidden');
    adminControls?.classList.remove('is-loading');
    paginationEl?.classList.add('hidden');
    deleteAllBtn.disabled = true;
    state.tags = [];
    state.tagFilter = [];
    state.createTags = [];
    renderTagFilterList();
    updateTagFilterButton();
    refreshTagSelectors();
    closeTagFilterMenu();
  }

  async function setUserSession(user, adminPermissions) {
    if (user && adminPermissions) {
      state.user = { ...user, adminPermissions };
    } else {
      state.user = user || null;
    }
    state.isAdmin = Boolean(user?.isAdmin || user?.role === 'admin');
    if (!state.user) {
      window.VouxState?.clearSession?.();
      if (window.VouxErrors?.cacheNavUser) {
        window.VouxErrors.cacheNavUser(null);
      }
      setSessionEventUser(null);
      state.ownerOnly = false;
      syncOwnerFilterToggle();
      hideDashboard();
      revealLoginCard();
      return;
    }
    window.VouxState?.setSession?.({
      user: state.user,
      adminPermissions: adminPermissions || state.user?.adminPermissions || null
    });
    state.ownerOnly = state.isAdmin ? loadOwnerFilterPreference() : false;
    if (state.isAdmin && state.user?.adminPermissions?.danger === false) {
      state.ownerOnly = true;
      state.ownerOnlyForced = true;
      saveOwnerFilterPreference(true);
    } else if (state.isAdmin && state.ownerOnlyForced) {
      state.ownerOnly = false;
      state.ownerOnlyForced = false;
      saveOwnerFilterPreference(false);
    }
    syncOwnerFilterToggle();
    setSessionEventUser(state.user);
    updateCreateCardVisibility();
    try {
      await refreshCounters(1);
      await fetchTags();
      updateAdminVisibility();
    } catch {
      hideDashboard();
      revealLoginCard();
    }
  }

  /* -------------------------------------------------------------------------- */
  /* Logged out                                                                 */
  /* -------------------------------------------------------------------------- */

  // Logged out (or the session ran out): the log in page brings you back here
  function revealLoginCard() {
    cancelAutoRefresh();
    const next = encodeURIComponent(
      window.location.pathname + window.location.search
    );
    const expired = state.user ? '&expired=1' : '';
    window.location.replace(`/login?next=${next}${expired}`);
  }

  function normalizeAllowedModes(raw) {
    if (!raw || typeof raw !== 'object') {
      return { unique: true, unlimited: true };
    }
    return {
      unique: raw.unique !== false,
      unlimited: raw.unlimited !== false
    };
  }

  return {
    // Config + session checks
    fetchConfig,
    checkSession,

    // Dashboard visibility
    showDashboard,
    hideDashboard,
    setUserSession,

    // Logged out
    revealLoginCard
  };
}

export { createDashboardSession };
