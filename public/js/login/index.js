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
const errorEl = document.getElementById('loginError');
const codeRow = document.getElementById('loginCodeRow');
const codeInput = document.getElementById('loginCode');
const codeErrorEl = document.getElementById('loginCodeError');
const params = new URLSearchParams(window.location.search);

// Same check as the server: only paths on this site
function getNextPath() {
  const next = params.get('next') || '';
  const ok =
    next.startsWith('/') &&
    !next.startsWith('//') &&
    !next.startsWith('/\\') &&
    !next.startsWith('/login') &&
    ![...next].some((char) => char < ' '); // no line breaks or tabs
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
/* Second step                                                                */
/* -------------------------------------------------------------------------- */
const needsCode = () => !codeRow.classList.contains('hidden');

function showCodeError(message) {
  codeErrorEl.textContent = message;
  codeErrorEl.classList.toggle('is-hidden', !message);
}

function askForCode() {
  usernameInput.closest('.ui-row').classList.add('hidden');
  passwordInput.closest('.ui-row').classList.add('hidden');
  codeRow.classList.remove('hidden');
  codeInput.focus();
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
  const code = codeInput.value.trim();
  if (needsCode() && !code) {
    showCodeError('Enter the code.');
    return;
  }

  loggingIn = true;
  try {
    const res = await fetch('/api/login', {
      method: 'POST',
      credentials: 'include',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ username, password, code })
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      if (data?.error === 'setup_required') {
        window.location.replace('/setup');
        return;
      }
      if (data?.error === 'totp_required') {
        askForCode();
        return;
      }
      if (needsCode()) {
        showCodeError(data?.message || 'That code is wrong. Try again.');
        codeInput.select();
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
codeInput.addEventListener('input', () => showCodeError(''));

// Sent here because the session ran out while the page was open
if (params.get('expired') === '1') {
  showError('Your session expired. Log in again.');
}
usernameInput.focus();
