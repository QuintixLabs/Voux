/*
  public/js/layout/nav/account.js

  Draws the account button and remembers the logged-in user.
*/

const GUEST_BUTTON_MARKUP = `<i class="icon" style="--icon:url('/assets/icons/ui/account-circle-fill.svg')" aria-hidden="true"></i>`;

// The picture can fail to load, for example while the server is starting.
// Show the letter for now and try again a few times
const AVATAR_RETRY_MS = [1000, 3000, 8000, 20000];

function retryAvatar(button, fallback, url, attempt = 0) {
  if (attempt >= AVATAR_RETRY_MS.length) return;
  setTimeout(() => {
    if (!button.contains(fallback)) return; // the button was drawn again
    const img = new Image();
    img.className = 'nav-account__avatar nav-account__avatar--image';
    img.alt = '';
    img.setAttribute('aria-hidden', 'true');
    img.onload = () => {
      if (!button.contains(fallback) || button.querySelector('img')) return;
      fallback.classList.add('hidden');
      button.appendChild(img);
    };
    img.onerror = () => retryAvatar(button, fallback, url, attempt + 1);
    img.src = url;
  }, AVATAR_RETRY_MS[attempt]);
}

function setNavAuthCachedClass(active) {
  document.documentElement.classList.toggle('nav-auth-cached', Boolean(active));
}

/* -------------------------------------------------------------------------- */
/* Account button                                                             */
/* -------------------------------------------------------------------------- */
function drawAccountButton(menuButton, user) {
  if (!menuButton) return;
  const currentKey = menuButton.dataset.accountKey || '';
  const nextKey = user
    ? JSON.stringify({
        username: user.username || '',
        displayName: user.displayName || '',
        avatarUrl: user.avatarUrl || ''
      })
    : 'guest';
  if (currentKey === nextKey) {
    return;
  }
  menuButton.dataset.accountKey = nextKey;
  if (!user) {
    setNavAuthCachedClass(false);
    menuButton.classList.remove('nav-account__button--avatar');
    menuButton.innerHTML = GUEST_BUTTON_MARKUP;
    return;
  }
  setNavAuthCachedClass(true);
  const displayName = (user.displayName || '').trim();
  const fallbackName = (user.username || '?').trim();
  const letter = (displayName || fallbackName || '?').charAt(0).toUpperCase();
  menuButton.classList.add('nav-account__button--avatar');
  menuButton.textContent = '';

  const fallback = document.createElement('span');
  fallback.className = 'nav-account__avatar nav-account__avatar--fallback';
  fallback.dataset.letter = letter;
  fallback.setAttribute('aria-label', letter);

  if (!user.avatarUrl) {
    menuButton.appendChild(fallback);
    return;
  }

  fallback.classList.add('hidden');
  const img = document.createElement('img');
  img.className = 'nav-account__avatar nav-account__avatar--image';
  img.src = user.avatarUrl;
  img.alt = '';
  img.setAttribute('aria-hidden', 'true');
  img.addEventListener('error', () => {
    menuButton.dataset.accountKey = '';
    img.remove();
    fallback.classList.remove('hidden');
    retryAvatar(menuButton, fallback, user.avatarUrl);
  });
  menuButton.append(fallback, img);
}

/* -------------------------------------------------------------------------- */
/* Saved user                                                                 */
/* -------------------------------------------------------------------------- */
function readCachedUser() {
  try {
    if (localStorage.getItem('voux_session_hint') !== '1') {
      localStorage.removeItem('voux_nav_user');
      return null;
    }
    const raw = localStorage.getItem('voux_nav_user');
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (!parsed || (!parsed.username && !parsed.displayName)) return null;
    return parsed;
  } catch {
    return null;
  }
}

function writeCachedUser(user) {
  try {
    if (!user) {
      localStorage.removeItem('voux_nav_user');
      localStorage.removeItem('voux_session_hint');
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
    localStorage.setItem('voux_session_hint', '1');
  } catch {}
}

// for nav.js
window.VouxAccount = { drawAccountButton, readCachedUser, writeCachedUser };

/* -------------------------------------------------------------------------- */
/* First paint                                                                */
/* -------------------------------------------------------------------------- */
// the saved user right away, before the page finishes loading
(() => {
  const menuButton = document.getElementById('navAccountButton');
  if (!menuButton) return;
  if (document.body?.dataset?.page === 'setup') {
    setNavAuthCachedClass(false);
    return;
  }
  let user = null;
  try {
    if (localStorage.getItem('voux_session_hint') !== '1') {
      localStorage.removeItem('voux_nav_user');
      setNavAuthCachedClass(false);
      return;
    }
    user = JSON.parse(localStorage.getItem('voux_nav_user') || 'null');
  } catch {}
  if (!user || typeof user !== 'object') {
    setNavAuthCachedClass(false);
    return;
  }
  drawAccountButton(menuButton, user);
})();
