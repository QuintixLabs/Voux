/*
  public/js/utils/data/errors.js

  Shared auth error helpers for UI messages.
*/

/* -------------------------------------------------------------------------- */
/* Shared errors namespace                                                    */
/* -------------------------------------------------------------------------- */
(function () {
  function normalizeAuthError(error, fallback) {
    if (!error) return fallback;
    const message = error.error || error.message || '';
    if (error.code === 'unauthorized' || message === 'unauthorized') {
      return 'Session expired. Please log in again.';
    }
    if (message === 'username_exists') {
      return 'That username is already taken.';
    }
    if (message === 'password_too_short') {
      return 'Password must be at least 8 characters.';
    }
    if (message === 'password_too_long') {
      return 'Password can be up to 128 characters.';
    }
    if (message === 'password_too_common') {
      return 'That password is too common. Pick something harder to guess.';
    }
    if (message === 'password_same_as_username') {
      return "Password can't be the same as the username.";
    }
    if (message === 'invalid_username') {
      return 'Usernames can be up to 40 characters, with no spaces.';
    }
    if (message === 'cannot_change_own_role') {
      return "You can't change your own role.";
    }
    if (message === 'admin_permission_denied' || message === 'forbidden') {
      return "You don't have permission to do that.";
    }
    if (message === 'totp_expired') {
      return 'That took too long. Enter your password again.';
    }
    if (message === 'totp_clock') {
      return "Your phone's clock is off. Turn on automatic time and try again.";
    }
    if (message === 'totp_invalid') {
      return 'That code is wrong. Try again.';
    }
    if (message === 'csrf_blocked') {
      return 'Request blocked (CSRF). Open this instance from its configured URL and try again.';
    }
    if (message === 'backup_not_owned') {
      return 'You can only restore backups that belong to your account.';
    }
    if (message === 'forbidden_counter_scope') {
      return 'You can only create limited API keys for counters you own.';
    }
    return message || fallback;
  }

  /* ------------------------------------------------------------------------ */
  /* Public API                                                               */
  /* ------------------------------------------------------------------------ */
  window.VouxErrors = {
    normalizeAuthError,

    /* cache nav user so header/avatar can render quickly after auth changes */
    cacheNavUser(user) {
      try {
        if (!user) {
          localStorage.removeItem('voux_nav_user');
          return;
        }
        const payload = {
          username: user.username || '',
          displayName: user.displayName || '',
          avatarUrl: user.avatarUrl || '',
          role: user.role || '',
          isOwner: Boolean(user.isOwner),
          isAdmin: Boolean(user.isAdmin || user.role === 'admin')
        };
        localStorage.setItem('voux_nav_user', JSON.stringify(payload));
      } catch {}
    }
  };
})();
