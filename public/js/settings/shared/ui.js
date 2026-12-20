/*
  public/js/settings/shared/ui.js

  Settings page modal and toast helpers.
*/

import { showToast } from '../../utils/ui/toast.js';

/* -------------------------------------------------------------------------- */
/* Modal + toast bridge                                                       */
/* -------------------------------------------------------------------------- */
function modalApi() {
  return window.VouxModal;
}

/* -------------------------------------------------------------------------- */
/* Alert/confirm wrappers                                                     */
/* -------------------------------------------------------------------------- */
async function showAlert(message, options = {}) {
  if (modalApi()?.alert) {
    await modalApi().alert(message, options);
  } else {
    window.alert(message);
  }
}

/* -------------------------------------------------------------------------- */
/* Auth response helpers                                                      */
/* -------------------------------------------------------------------------- */
function normalizeAuthMessage(error, fallback) {
  if (window.VouxErrors?.normalizeAuthError) {
    return window.VouxErrors.normalizeAuthError(error, fallback);
  }
  return error?.message || fallback;
}

async function assertSession(res) {
  if (res?.status === 401) {
    const error = new Error('unauthorized');
    error.code = 'unauthorized';
    throw error;
  }
  if (res?.status === 403) {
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
  }
}

function modalConfirm(options) {
  if (modalApi()?.confirm) {
    return modalApi().confirm(options);
  }
  const message = options?.message || 'Are you sure?';
  return Promise.resolve(window.confirm(message));
}

function modalConfirmWithInput(options) {
  if (modalApi()?.confirmWithInput) {
    return modalApi().confirmWithInput(options);
  }
  const entered = window.prompt(
    options?.promptMessage || 'Type DELETE to confirm'
  );
  return Promise.resolve(
    entered && entered.trim() === (options?.inputMatch || 'DELETE')
  );
}

export {
  // Messages
  showToast,
  showAlert,
  normalizeAuthMessage,

  // Session
  assertSession,

  // Questions
  modalConfirm,
  modalConfirmWithInput
};
