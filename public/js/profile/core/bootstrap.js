/*
  public/js/profile/core/bootstrap.js

  Fills in the profile before the page is drawn.
*/

/* -------------------------------------------------------------------------- */
/* Cached profile bootstrap                                                   */
/* -------------------------------------------------------------------------- */
(function () {
  function readCachedUser() {
    try {
      if (localStorage.getItem('voux_session_hint') !== '1') {
        return null;
      }
      const raw = localStorage.getItem('voux_nav_user');
      if (!raw) return null;
      const parsed = JSON.parse(raw);
      if (!parsed || (!parsed.username && !parsed.displayName)) {
        return null;
      }
      return parsed;
    } catch {
      return null;
    }
  }

  function applyCachedProfile(user) {
    if (!user) return;

    const usernameText = document.getElementById('profileUsernameText');
    const displayText = document.getElementById('profileDisplayText');
    const nameText = document.getElementById('profileName');
    const handleText = document.getElementById('profileHandle');
    const roleText = document.getElementById('profileRoleText');
    const avatarPreview = document.getElementById('profileAvatarPreview');
    const avatarFallback = document.getElementById('profileAvatarFallback');

    const username = user.username || '';
    const displayName = user.displayName || '';
    const avatarUrl = user.avatarUrl || '';
    const fallbackText =
      (displayName || username || '?').trim().charAt(0).toUpperCase() || '?';

    if (nameText) {
      nameText.textContent = displayName || username;
    }

    if (handleText) {
      handleText.textContent = username ? `@${username}` : '';
    }

    if (usernameText) {
      usernameText.textContent = username;
    }

    if (displayText) {
      displayText.textContent = displayName || 'No display name';
      displayText.classList.toggle('hint', !displayName);
    }

    if (roleText) {
      roleText.textContent = user.isOwner
        ? 'Owner'
        : user.role === 'admin' || user.isAdmin
          ? 'Admin'
          : user.role
            ? 'Member'
            : '';
    }

    document
      .getElementById('profileDeleteRow')
      ?.classList.toggle('hidden', user.isOwner !== false);

    if (avatarPreview && avatarFallback) {
      if (avatarUrl) {
        avatarPreview.dataset.url = avatarUrl;
        avatarPreview.src = avatarUrl;
        // the saved copy covers it until it's loaded
        const copy = window.VouxAccount.readPicture(avatarUrl);
        if (copy) {
          copy.className = 'ui-avatar__copy';
          avatarPreview.after(copy);
          const remove = () => copy.remove();
          avatarPreview.decode().then(remove, remove);
        }
        avatarPreview.classList.remove('hidden');
        avatarFallback.classList.add('hidden');
      } else {
        avatarFallback.textContent = fallbackText;
        avatarFallback.classList.remove('hidden');
        avatarPreview.classList.add('hidden');
      }
    }
  }

  // saved by features/account/totp.js, so "On" doesn't show up late
  function applyCachedTotp(user) {
    try {
      const totp = JSON.parse(localStorage.getItem('voux_totp') || 'null');
      if (!totp || !user || totp.username !== user.username) return;
      document.getElementById('profileTotpText').textContent = 'On';
      document.getElementById('profileTotpOpen').textContent = 'Turn off';
      document.getElementById('profileTotpView').classList.remove('hidden');
    } catch {}
  }

  const cachedUser = readCachedUser();
  applyCachedProfile(cachedUser);
  applyCachedTotp(cachedUser);
  delete document.documentElement.dataset.totp;
})();
