/*
  public/js/login/index.js

  The log in page. Goes back to the page you wanted to open, ?next=
*/

/* -------------------------------------------------------------------------- */
/* Elements                                                                   */
/* -------------------------------------------------------------------------- */
const form = document.getElementById('admin-form');
const usernameInput = document.getElementById('loginUsername');
const passwordInput = document.getElementById('loginPassword');
const rememberInput = document.getElementById('loginRememberDevice');
const errorEl = document.getElementById('loginError');
const params = new URLSearchParams(window.location.search);

// Same check as the server: only paths on this site
function getNextPath() {
  const next = params.get('next') || '';
  const ok =
    next.startsWith('/') &&
    !next.startsWith('//') &&
    !next.startsWith('/\\') &&
    !next.startsWith('/login');
  return ok ? next : '/dashboard';
}

/* -------------------------------------------------------------------------- */
/* Error message                                                              */
/* -------------------------------------------------------------------------- */
function showError(message) {
  errorEl.textContent = message;
  errorEl.classList.remove('is-hidden');
  passwordInput.classList.add('input-error');
  passwordInput.setAttribute('aria-invalid', 'true');
}

function hideError() {
  errorEl.classList.add('is-hidden');
  passwordInput.classList.remove('input-error');
  passwordInput.removeAttribute('aria-invalid');
}

/* -------------------------------------------------------------------------- */
/* Log in                                                                     */
/* -------------------------------------------------------------------------- */
let loggingIn = false;

async function handleSubmit(event) {
  event.preventDefault();
  if (loggingIn) return;
  const username = usernameInput.value.trim();
  const password = passwordInput.value;
  if (!username || !password) {
    showError('Enter your username and password.');
    return;
  }

  loggingIn = true;
  try {
    const res = await fetch('/api/login', {
      method: 'POST',
      credentials: 'include',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        username,
        password,
        rememberDevice: rememberInput.checked
      })
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      if (data?.error === 'setup_required') {
        window.location.replace('/setup');
        return;
      }
      showError(
        data?.message ||
          (res.status === 429
            ? 'Too many attempts. Try again soon.'
            : 'Login failed. Check your details.')
      );
      return;
    }

    // the top bar and the next page know you're logged in right away
    try {
      localStorage.setItem('voux_session_hint', '1');
    } catch {}
    window.VouxErrors?.cacheNavUser?.(data.user);
    window.VouxState?.setSession?.({
      user: data.user,
      adminPermissions: data.adminPermissions || null
    });
    window.location.replace(getNextPath());
  } catch {
    showError('Login failed. Check your connection and try again.');
  } finally {
    loggingIn = false;
  }
}

form.addEventListener('submit', handleSubmit);
usernameInput.addEventListener('input', hideError);
passwordInput.addEventListener('input', hideError);

// Sent here because the session ran out while the page was open
if (params.get('expired') === '1') {
  showError('Your session expired. Log in again.');
}
usernameInput.focus();
