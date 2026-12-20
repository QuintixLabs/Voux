/*
  public/js/settings/core/session.js

  Session check and settings page bootstrap for admin/member views.
*/

/* -------------------------------------------------------------------------- */
/* Session manager                                                            */
/* -------------------------------------------------------------------------- */
function createSessionManager(deps) {
  const {
    // Settings shell
    usersPager,
    autoBackupSection,

    // Session state
    getActiveUser,
    setActiveUser,
    fetchSettings,

    // Feedback
    showToast,

    // Settings modules
    setupBackupControls,
    setupApiKeys,
    setupUsers,
    setupBrandingForm,
    togglesManager,
    runtimeManager,
    adminPermissionsManager,
    settingsRefresh
  } = deps;

  /* -------------------------------------------------------------------------- */
  /* Session bootstrap                                                          */
  /* -------------------------------------------------------------------------- */
  async function checkSession() {
    const revealPage = () => {
      document.documentElement.classList.remove('auth-pending');
    };
    const attempt = async () => {
      const getSession = window.VouxState?.getSession
        ? window.VouxState.getSession()
        : fetch('/api/session', { credentials: 'include', cache: 'no-store' })
            .then((res) => (res.ok ? res.json() : null))
            .catch(() => null);
      const data = await getSession;
      if (data?.unauthorized) {
        return { ok: false, unauthorized: true };
      }
      if (!data || !data.user) {
        return { ok: false, unauthorized: false };
      }
      return { ok: true, data };
    };
    try {
      const result = await attempt();
      if (!result.ok) {
        if (result.unauthorized) {
          window.location.href = `/login?next=${encodeURIComponent(window.location.pathname)}`;
          return;
        }
        revealPage();
        showToast('Unable to load settings right now.', 'danger');
        return;
      }
      setActiveUser(result.data?.user || null);
      if (!getActiveUser()) {
        window.location.href = `/login?next=${encodeURIComponent(window.location.pathname)}`;
        return;
      }
      if (getActiveUser().isAdmin) {
        initAdmin();
      } else {
        await initMember();
      }
      revealPage();
    } catch {
      revealPage();
      showToast('Unable to load settings right now.', 'danger');
    }
  }

  /* -------------------------------------------------------------------------- */
  /* Admin page init                                                            */
  /* -------------------------------------------------------------------------- */
  function initAdmin() {
    fetchSettings()
      .then(
        async ({
          config,
          usersPageSize,
          inactiveDaysThreshold: inactiveDays,
          adminPermissions,
          backupDirectory
        }) => {
          // sync form values before listeners
          deps.populateForm(config, { backupDirectory });
          runtimeManager.setInactiveDaysThreshold(Number(inactiveDays));
          runtimeManager.updateInactiveButtonLabel();
          if (Number.isFinite(usersPageSize) && usersPageSize > 0) {
            usersPager.pageSize = usersPageSize;
          }
          const effectiveAdminPermissions = adminPermissions?.effective || null;
          setActiveUser({
            ...(getActiveUser() || {}),
            adminPermissions: effectiveAdminPermissions
          });
          togglesManager.setup();
          setupBackupControls(Boolean(getActiveUser()?.isOwner));
          const lists = {
            '/settings/api-keys': setupApiKeys(),
            '/settings/users': setupUsers()
          };
          setupBrandingForm();
          runtimeManager.setupRuntimeActions();
          // wait for the list on this page, so its card opens at the right height
          await lists[window.location.pathname.replace(/\/+$/, '')];
          adminPermissionsManager.applyAdminPermissionsUI(
            effectiveAdminPermissions,
            Boolean(getActiveUser()?.isOwner)
          );
          document.body.classList.remove('settings-footer-hidden');
          if (getActiveUser()?.isOwner) {
            adminPermissionsManager.loadAdminPermissions();
          }
          settingsRefresh.start();
        }
      )
      .catch(() => {
        showToast('Unable to load settings right now.', 'danger');
        document.body.classList.remove('settings-footer-hidden');
      });
  }

  /* -------------------------------------------------------------------------- */
  /* Member page init                                                           */
  /* -------------------------------------------------------------------------- */
  async function initMember() {
    if (autoBackupSection) {
      autoBackupSection.classList.add('hidden');
    }
    setupBackupControls(false);
    const keysLoaded = setupApiKeys();
    // wait for the list on its page, so the card opens at the right height
    if (window.location.pathname.startsWith('/settings/api-keys')) {
      await keysLoaded;
    }
    deps.initSettingsTabs(['backupCard', 'apiKeysCard']);
    document.body.classList.remove('settings-footer-hidden');
  }

  return {
    start: checkSession
  };
}

export { createSessionManager };
