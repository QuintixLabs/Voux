/*
  public/js/settings/shared/helpers.js

  Small helpers for the settings page.
*/

function authFetch(url, options = {}) {
  return fetch(url, {
    credentials: 'include',
    ...options,
    headers: {
      ...options.headers
    }
  });
}

function applyConfigUpdate(payload) {
  const config = payload?.config;
  if (config && window.VouxState?.setConfig) {
    window.VouxState.setConfig(config);
  } else if (window.VouxState?.clearConfig) {
    window.VouxState.clearConfig();
  }
}

function formatTimestamp(value, options = {}) {
  if (!value) return 'never';
  try {
    const date = new Date(value);
    if (Number.isNaN(date.getTime())) return 'never';
    return date.toLocaleDateString(undefined, {
      month: 'short',
      day: 'numeric',
      ...(options.includeYear ? { year: 'numeric' } : {})
    });
  } catch {
    return 'never';
  }
}

function escapeHtml(value) {
  return String(value || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export { authFetch, applyConfigUpdate, formatTimestamp, escapeHtml };