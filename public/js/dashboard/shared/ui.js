/*
  public/js/dashboard/shared/ui.js

  Dashboard UI helpers for modals and toasts.
*/

import { showToast, showActionToast } from '../../utils/ui/toast.js';

/* -------------------------------------------------------------------------- */
/* Modal bridge + auth errors                                                 */
/* -------------------------------------------------------------------------- */
function modalApi() {
  return window.VouxModal;
}

async function showAlert(message, options) {
  if (modalApi()?.alert) {
    await modalApi().alert(message, options);
  } else {
    window.alert(message);
  }
}

function normalizeAuthMessage(error, fallback) {
  if (window.VouxErrors?.normalizeAuthError) {
    return window.VouxErrors.normalizeAuthError(error, fallback);
  }
  return error?.message || fallback;
}

function buildUnauthorizedError(message = 'unauthorized') {
  const error = new Error(message);
  error.code = 'unauthorized';
  return error;
}

function buildForbiddenError(message = 'forbidden') {
  const error = new Error(message);
  error.code = 'forbidden';
  return error;
}

async function assertAuthorizedResponse(res, onUnauthorized = null) {
  if (res.status === 401) {
    if (typeof onUnauthorized === 'function') {
      onUnauthorized();
    }
    throw buildUnauthorizedError();
  }
  if (res.status === 403) {
    const payload = await res
      .clone()
      .json()
      .catch(() => ({}));
    if (payload?.error === 'csrf_blocked') {
      const error = new Error('csrf_blocked');
      error.code = 'csrf_blocked';
      error.error = 'csrf_blocked';
      throw error;
    }
    throw buildForbiddenError();
  }
}

/* -------------------------------------------------------------------------- */
/* Confirm helpers                                                            */
/* -------------------------------------------------------------------------- */
async function showConfirm(options) {
  if (modalApi()?.confirm) {
    return modalApi().confirm(options);
  }
  return window.confirm(options?.message || 'Are you sure?');
}

async function showConfirmWithInput(options) {
  if (modalApi()?.confirmWithInput) {
    return modalApi().confirmWithInput(options);
  }
  const entered = window.prompt(
    options?.promptMessage || 'Type DELETE to confirm'
  );
  return entered && entered.trim() === (options?.inputMatch || 'DELETE');
}

/* -------------------------------------------------------------------------- */
/* Page modals                                                                */
/* -------------------------------------------------------------------------- */
const OPEN_CLASS = 'modal-overlay--open';

function openModal(overlay, focusTarget) {
  if (!overlay) return;
  overlay._returnFocus = document.activeElement;
  overlay.classList.add(OPEN_CLASS);
  overlay.setAttribute('aria-hidden', 'false');
  focusTarget?.focus();
}

// Wires close buttons and the backdrop, returns the close function.
// Escape is handled by utils/ui/modal.js, which clicks [data-close].
function bindModal(overlay, onClose) {
  function close() {
    if (!overlay?.classList.contains(OPEN_CLASS)) return;
    overlay.classList.remove(OPEN_CLASS);
    overlay.setAttribute('aria-hidden', 'true');
    onClose?.();
    if (overlay._returnFocus?.isConnected) overlay._returnFocus.focus();
  }
  overlay?.addEventListener('click', (event) => {
    if (event.target === overlay || event.target.closest('[data-close]')) {
      close();
    }
  });
  return close;
}

window.showToast = showToast;

export {
  // Modal + auth helpers
  showAlert,
  normalizeAuthMessage,
  buildUnauthorizedError,
  buildForbiddenError,
  assertAuthorizedResponse,

  // Confirm helpers
  showConfirm,
  showConfirmWithInput,

  // Page modals
  openModal,
  bindModal,

  // Toast helpers
  showToast,
  showActionToast
};
