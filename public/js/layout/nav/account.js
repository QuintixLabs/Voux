/*
  public/js/layout/nav/account.js

  Draws the account button and remembers the logged-in user.
*/

const GUEST_BUTTON_MARKUP = `<i class="icon" style="--icon:url('/assets/icons/ui/account-circle-fill.svg')" aria-hidden="true"></i>`;

// Shows the letter when the picture doesn't load, and tries again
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

// A small copy of the picture as plain pixels, the browser can draw it at once
const PICTURE_KEY = 'voux_nav_picture';
const PICTURE_SIZE = 144; // twice the size on the profile, for sharp screens

function makeCanvas(size) {
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const context = canvas.getContext('2d');
  context.imageSmoothingQuality = 'high';
  return { canvas, context };
}

// Some browsers give back wrong pixels on purpose, against tracking
function canReadPixels() {
  const { context } = makeCanvas(1);
  context.fillStyle = 'rgb(20, 120, 220)';
  context.fillRect(0, 0, 1, 1);
  const { data } = context.getImageData(0, 0, 1, 1);
  return [20, 120, 220].every((value, i) => Math.abs(data[i] - value) < 4);
}

// A canvas with the picture, or null
function readPicture(url) {
  try {
    const saved = JSON.parse(localStorage.getItem(PICTURE_KEY) || 'null');
    if (!saved?.pixels || saved.url !== url) return null;
    const pixels = Uint8ClampedArray.from(atob(saved.pixels), (char) =>
      char.charCodeAt(0)
    );
    const { canvas, context } = makeCanvas(PICTURE_SIZE);
    context.putImageData(new ImageData(pixels, PICTURE_SIZE), 0, 0);
    return canvas;
  } catch {
    return null;
  }
}

function savePicture(img, url) {
  try {
    if (!canReadPixels()) return;
    const { context } = makeCanvas(PICTURE_SIZE);
    const side = Math.min(img.naturalWidth, img.naturalHeight);
    context.drawImage(
      img,
      (img.naturalWidth - side) / 2,
      (img.naturalHeight - side) / 2,
      side,
      side,
      0,
      0,
      PICTURE_SIZE,
      PICTURE_SIZE
    );
    const { data } = context.getImageData(0, 0, PICTURE_SIZE, PICTURE_SIZE);
    let text = '';
    for (const value of data) text += String.fromCharCode(value);
    localStorage.setItem(
      PICTURE_KEY,
      JSON.stringify({ url, pixels: btoa(text) })
    );
  } catch {}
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
  const picture = readPicture(user.avatarUrl);
  if (picture) {
    const { canvas, context } = makeCanvas(88);
    context.drawImage(picture, 0, 0, 88, 88);
    canvas.className = 'nav-account__avatar nav-account__avatar--image';
    canvas.setAttribute('aria-hidden', 'true');
    menuButton.append(fallback, canvas);
    return;
  }
  const img = document.createElement('img');
  img.className = 'nav-account__avatar nav-account__avatar--image';
  img.addEventListener('load', () => savePicture(img, user.avatarUrl));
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
      localStorage.removeItem(PICTURE_KEY);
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

// for nav.js and the profile
window.VouxAccount = {
  drawAccountButton,
  readCachedUser,
  writeCachedUser,
  readPicture
};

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
