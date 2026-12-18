/*
  public/js/layout/nav/nav.js

  The account menu and checking if you're logged in. Needs account.js.
*/

(() => {
  /* ------------------------------------------------------------------------ */
  /* DOM references                                                           */
  /* ------------------------------------------------------------------------ */
  const menuButton = document.getElementById('navAccountButton');
  const menu = document.getElementById('navAccountMenu');
  const logoutBtn = document.getElementById('navAccountLogout');
  const settingsLink = menu?.querySelector('a[href="/settings"]');

  if (!menuButton || !menu) return;
  const { drawAccountButton, readCachedUser, writeCachedUser } =
    window.VouxAccount;

  /* ------------------------------------------------------------------------ */
  /* State                                                                    */
  /* ------------------------------------------------------------------------ */
  let sessionUser = null;
  let sessionChecked = false;
  let sessionCheckInFlight = null;
  let cachedUser = null;
  let sessionRetryCount = 0;
  let sessionGraceUntil = 0;
  let recheckTimer = 0;
  let recheckDelay = 2000;
  // the server says so when it sends the page
  const signedIn = document.documentElement.hasAttribute('data-signed-in');
  cachedUser = readCachedUser();
  if (document.body?.dataset?.page === 'setup') {
    cachedUser = null;
    sessionUser = null;
    writeCachedUser(null);
  }
  drawAccountButton(menuButton, cachedUser);
  if (
    signedIn ||
    cachedUser ||
    localStorage.getItem('voux_session_hint') === '1'
  ) {
    checkSession();
  }

  /* ------------------------------------------------------------------------ */
  /* Menu events                                                              */
  /* ------------------------------------------------------------------------ */
  menuButton.addEventListener('click', async (event) => {
    event.preventDefault();
    if (sessionUser) {
      toggleMenu();
      return;
    }
    await checkSession();
    if (!sessionUser) {
      window.location.href = '/login';
      return;
    }
    toggleMenu();
  });

  document.addEventListener('click', (event) => {
    if (!menu.classList.contains('account-menu--open')) return;
    if (
      !menu.contains(event.target) &&
      event.target !== menuButton &&
      !menuButton.contains(event.target)
    ) {
      closeMenu();
    }
  });

  document.addEventListener('keydown', (event) => {
    if (event.key !== 'Escape') return;
    if (!menu.classList.contains('account-menu--open')) return;
    closeMenu();
    menuButton.focus();
  });

  logoutBtn?.addEventListener('click', async () => {
    await fetch('/api/logout', { method: 'POST', credentials: 'include' });
    sessionUser = null;
    cachedUser = null;
    window.VouxState?.clearSession?.();
    writeCachedUser(null);
    closeMenu();
    window.location.href = '/login';
  });

  /* ------------------------------------------------------------------------ */
  /* Menu helpers                                                             */
  /* ------------------------------------------------------------------------ */
  function toggleMenu() {
    menu.classList.toggle('account-menu--open');
  }

  function closeMenu() {
    menu.classList.remove('account-menu--open');
  }

  /* ------------------------------------------------------------------------ */
  /* Session checks                                                           */
  /* ------------------------------------------------------------------------ */
  // force: ask the server, not the answer saved a moment ago
  async function checkSession(force = false) {
    if (sessionCheckInFlight) return sessionCheckInFlight;
    sessionCheckInFlight = (async () => {
      try {
        const getSession = window.VouxState?.getSession
          ? window.VouxState.getSession({ force })
          : fetch('/api/session', { credentials: 'include', cache: 'no-store' })
              .then((res) => (res.ok ? res.json() : null))
              .catch(() => null);
        const data = await getSession;
        sessionUser = data?.user || null;
        if (!sessionUser) {
          if (data?.unauthorized) {
            cachedUser = null;
            writeCachedUser(null);
          }
          const hasHint = localStorage.getItem('voux_session_hint') === '1';
          if (hasHint) {
            if (!sessionGraceUntil) {
              sessionGraceUntil = Date.now() + 1000;
            }
            if (sessionRetryCount < 2 && Date.now() < sessionGraceUntil) {
              sessionRetryCount += 1;
              sessionCheckInFlight = null;
              return checkSession();
            }
          }
          sessionRetryCount = 0;
          sessionGraceUntil = 0;
          sessionChecked = true;
          if (!data?.unauthorized && hasHint) {
            // the server didn't answer (still starting?): you're not logged
            // out, so keep showing your account and ask again a bit later
            updateMenuState();
            scheduleRecheck();
            return sessionUser;
          }
          notifySessionUpdated(null);
          updateMenuState();
          return sessionUser;
        }
        recheckDelay = 2000;
        sessionRetryCount = 0;
        sessionGraceUntil = 0;
        sessionChecked = true;
        if (window.VouxErrors?.cacheNavUser) {
          window.VouxErrors.cacheNavUser(sessionUser);
        }
        notifySessionUpdated(sessionUser);
        updateMenuState();
        if (!sessionUser && menu.classList.contains('account-menu--open')) {
          closeMenu();
        }
        return sessionUser;
      } catch (error) {
        if (error?.name !== 'AbortError') {
          console.warn('Failed to check session', error);
        }
        sessionChecked = true;
        sessionUser = cachedUser || sessionUser || null;
        if (sessionUser) {
          updateMenuState();
          return sessionUser;
        }
        notifySessionUpdated(null);
        updateMenuState();
        if (menu.classList.contains('account-menu--open')) {
          closeMenu();
        }
        return sessionUser;
      } finally {
        sessionCheckInFlight = null;
      }
    })();
    return sessionCheckInFlight;
  }

  function scheduleRecheck() {
    if (recheckTimer || recheckDelay > 30000) return;
    recheckTimer = setTimeout(() => {
      recheckTimer = 0;
      sessionChecked = false;
      checkSession();
    }, recheckDelay);
    recheckDelay *= 2;
  }

  /* ------------------------------------------------------------------------ */
  /* UI updates                                                               */
  /* ------------------------------------------------------------------------ */
  function updateMenuState() {
    if (settingsLink) {
      settingsLink.classList.toggle('hidden', !sessionUser);
    }
    if (!sessionUser && !cachedUser) {
      cachedUser = readCachedUser();
    }
    drawAccountButton(menuButton, sessionUser || cachedUser);
  }

  function notifySessionUpdated(user) {
    document.dispatchEvent(
      new CustomEvent('voux:session-updated', {
        detail: { user: user || null }
      })
    );
  }

  function applyCachedAccountButton() {
    if (!cachedUser) {
      cachedUser = readCachedUser();
    }
    if (!cachedUser) return;
    drawAccountButton(menuButton, cachedUser);
  }

  /* ------------------------------------------------------------------------ */
  /* Page events                                                              */
  /* ------------------------------------------------------------------------ */
  document.addEventListener('DOMContentLoaded', () => {
    cachedUser = readCachedUser();
    applyCachedAccountButton();
    if (!sessionChecked) {
      if (localStorage.getItem('voux_session_hint') === '1') {
        checkSession();
      }
    }
  });

  window.addEventListener('pageshow', () => {
    if (localStorage.getItem('voux_session_hint') !== '1') return;
    sessionChecked = false;
    setTimeout(() => checkSession(), 0);
  });

  // Back on this page: your name or picture may have changed somewhere else
  function refreshAccount() {
    if (document.hidden) return;
    if (localStorage.getItem('voux_session_hint') !== '1') return;
    sessionChecked = false;
    checkSession(true);
  }
  document.addEventListener('visibilitychange', refreshAccount);
  window.addEventListener('focus', refreshAccount);

  document.addEventListener('voux:session-updated', (event) => {
    sessionUser = event.detail?.user || null;
    sessionChecked = true;
    cachedUser = sessionUser;
    writeCachedUser(sessionUser);
    updateMenuState();
  });

  window.addEventListener('beforeunload', () => {
    if (sessionUser || cachedUser) {
      writeCachedUser(sessionUser || cachedUser);
    }
  });
})();
