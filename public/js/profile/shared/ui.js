/*
  public/js/profile/shared/ui.js

  Toasts, inline errors, and modal alert helpers for the profile page.
*/

import { showToast } from '../../utils/ui/toast.js';

/* -------------------------------------------------------------------------- */
/* Modal helper                                                               */
/* -------------------------------------------------------------------------- */
async function showAlert(message, options = {}) {
  if (window.VouxModal?.alert) {
    await window.VouxModal.alert(message, options);
  } else {
    window.alert(message);
  }
}

/* -------------------------------------------------------------------------- */
/* Error helpers                                                              */
/* -------------------------------------------------------------------------- */
function normalizeProfileError(error, fallback) {
  const message = error?.error || error?.message || '';
  if (message === 'invalid_avatar') {
    return 'This type of file is not supported.';
  }
  if (window.VouxErrors?.normalizeAuthError) {
    return window.VouxErrors.normalizeAuthError(error, fallback);
  }
  if (!error) return fallback;
  return error.message || fallback;
}

function setInlineError(el, message) {
  if (!el) return;
  const isHidden = el.classList.contains('is-hidden');
  const prev = el.dataset.errorText || '';
  const nextHidden = !message;
  if (el._inlineErrorHideTimer) {
    window.clearTimeout(el._inlineErrorHideTimer);
    el._inlineErrorHideTimer = null;
  }
  if (nextHidden) {
    if (!isHidden) {
      el.classList.add('is-hidden');
      el.dataset.errorText = '';
      el._inlineErrorHideTimer = window.setTimeout(() => {
        if (el.classList.contains('is-hidden')) {
          el.textContent = '';
        }
        el._inlineErrorHideTimer = null;
      }, 160);
    }
    return;
  }
  if (!isHidden && prev === message) return;
  el.dataset.errorText = message;
  if (el.textContent !== message) {
    el.textContent = message;
  }
  if (isHidden) {
    el.classList.remove('is-hidden');
  }
}

export { showAlert, showToast, normalizeProfileError, setInlineError };
