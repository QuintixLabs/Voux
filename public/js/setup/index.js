/*
  public/js/setup/index.js

  First-run setup flow for creating the initial admin account.
*/

import { attachPasswordMeter } from '../utils/forms/passwordMeter.js';

/* -------------------------------------------------------------------------- */
/* Setup form elements                                                        */
/* -------------------------------------------------------------------------- */
const form = document.getElementById('setupForm');
const usernameInput = document.getElementById('setupUsername');
const displayNameInput = document.getElementById('setupDisplayName');
const passwordInput = document.getElementById('setupPassword');
attachPasswordMeter(passwordInput, () => usernameInput?.value);
const confirmPasswordInput = document.getElementById('setupConfirmPassword');
const rememberDeviceInput = document.getElementById('setupRememberDevice');
const submitButton = document.getElementById('setupSubmit');
const errorEl = document.getElementById('setupError');
const setupBlockedCard = document.getElementById('setupBlockedCard');

/* -------------------------------------------------------------------------- */
/* Setup UI state                                                             */
/* -------------------------------------------------------------------------- */
function setSetupEnabled(enabled) {
  [
    usernameInput,
    displayNameInput,
    passwordInput,
    confirmPasswordInput
  ].forEach((input) => {
    if (input) input.disabled = !enabled;
  });
  if (rememberDeviceInput) rememberDeviceInput.disabled = !enabled;
  if (submitButton) submitButton.disabled = !enabled;
  if (form) form.classList.toggle('hidden', !enabled);
  if (setupBlockedCard) setupBlockedCard.classList.toggle('hidden', enabled);
  document.body.classList.remove('setup-pending');
}

function setPending(pending) {
  if (submitButton) {
    submitButton.disabled = pending;
    submitButton.textContent = pending
      ? 'Creating account...'
      : 'Create owner account';
  }
}

/* -------------------------------------------------------------------------- */
/* Inline errors                                                              */
/* -------------------------------------------------------------------------- */
// Each message goes under the title of the field it's about
const errorSlots = {
  username: { el: document.getElementById('setupUsernameError'), input: usernameInput },
  password: { el: document.getElementById('setupPasswordError'), input: passwordInput },
  confirm: { el: errorEl, input: confirmPasswordInput }
};

function fieldForCode(code) {
  if (String(code).startsWith('username')) return 'username';
  if (String(code).startsWith('password')) return 'password';
  return 'confirm';
}

function showError(message, field = 'confirm') {
  const slot = errorSlots[field] || errorSlots.confirm;
  if (!slot.el) return;
  slot.el.textContent = message;
  slot.el.classList.remove('is-hidden');
}

function clearError(field) {
  const fields = field ? [field] : Object.keys(errorSlots);
  fields.forEach((name) => {
    const { el } = errorSlots[name];
    if (!el || el.classList.contains('is-hidden')) return;
    el.classList.add('is-hidden');
    el.textContent = '';
  });
}

Object.entries(errorSlots).forEach(([name, { input }]) => {
  input?.addEventListener('input', () => clearError(name));
});

function normalizeSetupError(code) {
  switch (code) {
    case 'username_required':
      return 'Enter a username.';
    case 'password_required':
      return 'Enter a password.';
    case 'username_password_required':
      return 'Enter a username and password.';
    case 'password_too_short':
      return 'Password must be at least 8 characters.';
    case 'password_too_long':
      return 'Password can be up to 128 characters.';
    case 'password_too_common':
      return 'That password is too common. Pick something harder to guess.';
    case 'password_same_as_username':
      return "Password can't be the same as the username.";
    case 'username_exists':
      return 'That username already exists.';
    case 'setup_unavailable':
      return 'Setup is already finished for this instance.';
    case 'setup_local_only':
      return 'First-run setup is only available from localhost, 127.0.0.1, or ::1. Either create the first account locally, or use ADMIN_USERNAME and ADMIN_PASSWORD.';
    case 'csrf_blocked':
      return 'Request blocked (CSRF). Open this instance from its configured URL and try again.';
    default:
      return 'Failed to create the first admin account.';
  }
}

/* -------------------------------------------------------------------------- */
/* Setup status                                                               */
/* -------------------------------------------------------------------------- */
async function ensureSetupStillOpen() {
  const res = await fetch('/api/setup/status', { credentials: 'include' });
  const data = await res.json().catch(() => ({}));
  if (!res.ok || data?.setupRequired !== true) {
    window.location.href = '/dashboard';
    return false;
  }
  if (data?.setupAllowed === false) {
    setSetupEnabled(false);
    return false;
  }
  setSetupEnabled(true);
  return true;
}

/* -------------------------------------------------------------------------- */
/* Setup submit flow                                                          */
/* -------------------------------------------------------------------------- */
async function handleSubmit(event) {
  event.preventDefault();
  clearError();

  const username = String(usernameInput?.value || '').trim();
  const displayName = String(displayNameInput?.value || '').trim();
  const password = String(passwordInput?.value || '');
  const confirmPassword = String(confirmPasswordInput?.value || '');
  const rememberDevice = rememberDeviceInput?.checked === true;

  let first = null;
  const fail = (field, message) => {
    showError(message, field);
    first = first || errorSlots[field].input;
  };
  if (!username) fail('username', 'Enter a username.');
  if (!password) fail('password', 'Enter a password.');
  else if (password.length < 8) {
    fail('password', 'Password must be at least 8 characters.');
  } else if (password !== confirmPassword) {
    fail('confirm', 'Passwords do not match.');
  }
  if (first) {
    first.focus();
    return;
  }

  setPending(true);

  try {
    const res = await fetch('/api/setup/first-user', {
      method: 'POST',
      credentials: 'include',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        username,
        displayName,
        password,
        rememberDevice
      })
    });

    if (!res.ok) {
      const payload = await res.json().catch(() => ({}));
      if (payload?.error === 'setup_unavailable') {
        window.location.href = '/';
        return;
      }
      throw Object.assign(new Error(normalizeSetupError(payload?.error)), {
        field: fieldForCode(payload?.error)
      });
    }

    const payload = await res.json().catch(() => ({}));
    if (payload?.user) {
      try {
        localStorage.setItem('voux_session_hint', '1');
      } catch {}
      if (window.VouxErrors?.cacheNavUser) {
        window.VouxErrors.cacheNavUser(payload.user);
      }
      if (window.VouxState?.setSession) {
        window.VouxState.setSession({
          user: payload.user,
          adminPermissions: payload.adminPermissions || null
        });
      }
    }
    window.location.href = '/';
  } catch (error) {
    showError(
      error?.message || 'Failed to create the first admin account.',
      error?.field
    );
  } finally {
    setPending(false);
  }
}

// Event binding
form?.addEventListener('submit', handleSubmit);

// Init
ensureSetupStillOpen();
