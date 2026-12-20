/*
  public/js/settings/features/apiKeys/list.js

  The API keys list: search, filter, pages and deleting a key.
*/

import { attachSearchClear } from '../../../utils/forms/searchClear.js';

function createApiKeysList(deps) {
  const {
    // API key state
    apiKeyPager,

    // API key UI
    apiKeysList,
    apiKeySearchInput,
    apiKeyFilterSelect,
    apiKeysPagination,
    apiKeysPrevBtn,
    apiKeysNextBtn,
    apiKeysPageInfo,
    apiKeysCountLabel,

    // Requests + auth
    authFetch,
    assertSession,

    // Feedback
    showToast,
    showAlert,
    normalizeAuthMessage,
    modalConfirm,

    // Session state
    getActiveUser,

    // Formatting
    formatTimestamp,
    escapeHtml
  } = deps;

  function formatApiKeysPageInfo(page, totalPages) {
    const isSmallScreen = window.matchMedia('(max-width: 620px)').matches;
    return isSmallScreen
      ? `${page} / ${totalPages}`
      : `Page ${page} of ${totalPages}`;
  }

  function getFilteredApiKeys() {
    const query = (apiKeySearchInput?.value || '').trim().toLowerCase();
    let filtered = apiKeyPager.list || [];

    if (apiKeyFilterSelect?.value === 'global') {
      filtered = filtered.filter((key) => key.scope !== 'limited');
    }

    if (apiKeyFilterSelect?.value === 'limited') {
      filtered = filtered.filter((key) => key.scope === 'limited');
    }

    if (apiKeyFilterSelect?.value === 'unused') {
      filtered = filtered.filter((key) => !key.lastUsedAt);
    }

    if (apiKeyFilterSelect?.value === 'recent') {
      filtered = filtered.filter((key) => Boolean(key.lastUsedAt));
    }

    if (!query) {
      return filtered;
    }

    return filtered.filter((key) => {
      const haystack = [
        key.name || '',
        key.id || '',
        key.scope || '',
        ...(Array.isArray(key.allowedCounters) ? key.allowedCounters : [])
      ]
        .join(' ')
        .toLowerCase();
      return haystack.includes(query);
    });
  }

  async function loadApiKeys() {
    if (!apiKeysList) return;
    try {
      const res = await authFetch('/api/api-keys');
      if (!res.ok) throw new Error('Failed to load API keys');
      const data = await res.json();
      apiKeyPager.list = Array.isArray(data.keys) ? data.keys : [];
      apiKeyPager.page = 1;
      renderApiKeys();
    } catch (error) {
      apiKeysList.innerHTML =
        '<p class="ui-empty">Unable to load API keys.</p>';
      console.warn(error);
    }
  }

  function renderApiKeys() {
    if (!apiKeysList) return;
    const keys = getFilteredApiKeys();
    const query = (apiKeySearchInput?.value || '').trim();
    const totalPages = Math.max(
      1,
      Math.ceil(keys.length / apiKeyPager.pageSize)
    );
    apiKeyPager.page = Math.min(Math.max(1, apiKeyPager.page), totalPages);
    const start = (apiKeyPager.page - 1) * apiKeyPager.pageSize;
    const visible = keys.slice(start, start + apiKeyPager.pageSize);

    apiKeysList.innerHTML = '';
    if (!visible.length) {
      const hint = document.createElement('p');
      hint.className = 'ui-empty';
      hint.textContent = query
        ? `No API keys found for "${query}".`
        : 'No API keys yet.';
      apiKeysList.appendChild(hint);
    }

    visible.forEach((key) => {
      const limited = key.scope === 'limited';
      const allowedCount = key.allowedCounters?.length || 0;
      const row = document.createElement('div');
      row.className = 'ui-item';
      row.innerHTML = `<i class="icon" style="--icon:url('/assets/icons/ui/key.svg')" aria-hidden="true"></i>`;

      const text = document.createElement('div');
      text.className = 'ui-item__text';
      const name = document.createElement('strong');
      name.textContent = key.name || key.id;
      const detail = document.createElement('p');
      const access = limited
        ? `${allowedCount} counter${allowedCount === 1 ? '' : 's'}`
        : getActiveUser()?.isAdmin && !key.ownerId
          ? 'Full access'
          : 'All your counters';
      const lastUsed = key.lastUsedAt
        ? `last used ${formatTimestamp(key.lastUsedAt, { includeYear: true })}`
        : 'never used';
      detail.textContent = `${access}, created ${formatTimestamp(key.createdAt, { includeYear: true })}, ${lastUsed}`;
      text.append(name, detail);
      if (limited && allowedCount) {
        const allowed = document.createElement('p');
        allowed.textContent = `Allowed: ${key.allowedCounters.join(', ')}`;
        text.append(allowed);
      }

      const deleteBtn = document.createElement('button');
      deleteBtn.type = 'button';
      deleteBtn.className = 'btn btn--icon btn--quiet btn--danger';
      deleteBtn.title = 'Delete';
      deleteBtn.setAttribute('aria-label', `Delete ${key.name || key.id}`);
      deleteBtn.innerHTML = `<i class="icon" style="--icon:url('/assets/icons/ui/delete.svg')" aria-hidden="true"></i>`;
      deleteBtn.addEventListener('click', () =>
        handleApiKeyDelete({
          id: key.id,
          name: key.name || '',
          createdAt: key.createdAt || ''
        })
      );
      row.append(text, deleteBtn);
      apiKeysList.appendChild(row);
    });

    // search and paging are only useful with more than one page
    const paged = apiKeyPager.list.length > apiKeyPager.pageSize;
    document.getElementById('apiKeysToolbar')?.classList.toggle('hidden', !paged);
    document.getElementById('apiKeysFooter')?.classList.toggle('hidden', !paged);

    if (
      keys.length > apiKeyPager.pageSize &&
      apiKeysPagination &&
      apiKeysPrevBtn &&
      apiKeysNextBtn &&
      apiKeysPageInfo
    ) {
      apiKeysPagination.classList.remove('hidden');
      apiKeysPrevBtn.disabled = apiKeyPager.page <= 1;
      apiKeysNextBtn.disabled = apiKeyPager.page >= totalPages;
      apiKeysPageInfo.textContent = formatApiKeysPageInfo(
        apiKeyPager.page,
        totalPages
      );
    } else if (apiKeysPagination) {
      apiKeysPagination.classList.add('hidden');
    }

    if (apiKeysCountLabel) {
      const total = apiKeyPager.list.length;
      apiKeysCountLabel.textContent = `${total} key${total === 1 ? '' : 's'}`;
    }
  }

  function formatKeyIdSuffix(id) {
    const raw = String(id || '');
    if (!raw) return 'unknown';
    return raw.length <= 8 ? raw : `...${raw.slice(-8)}`;
  }

  async function handleApiKeyDelete(key = {}) {
    const id = key.id;
    if (!id) return;
    const name = String(key.name || '').trim() || '(unnamed key)';
    const idSuffix = formatKeyIdSuffix(id);
    const created = formatTimestamp(key.createdAt);
    const confirmed = await modalConfirm({
      title: 'Delete API key?',
      message: `This key will immediately stop working.<hr><strong>Key name:</strong> ${escapeHtml(name)}<br><strong>Key reference:</strong> ${escapeHtml(idSuffix)}<br><strong>Created:</strong> ${escapeHtml(created)}`,
      allowHtml: true,
      confirmLabel: 'Delete key',
      variant: 'danger'
    });
    if (!confirmed) return;
    try {
      const res = await authFetch(`/api/api-keys/${id}`, {
        method: 'DELETE'
      });
      await assertSession(res);
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        throw new Error(err.error || 'Failed to delete API key');
      }
      showToast('API key deleted');
      loadApiKeys();
    } catch (error) {
      await showAlert(normalizeAuthMessage(error, 'Failed to delete API key'));
    }
  }

  function changeApiKeyPage(delta) {
    apiKeyPager.page += delta;
    renderApiKeys();
  }

  // Left and right arrows change the page, like on the dashboard
  function handlePageKeys(event) {
    const button = { ArrowLeft: apiKeysPrevBtn, ArrowRight: apiKeysNextBtn }[
      event.key
    ];
    // not shown: another section is open or there's only one page
    if (!button?.offsetParent || button.disabled) return;
    if (event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
    if (event.target.closest?.('input, textarea, select, .ui-select')) return;
    if (
      document.querySelector(
        '.modal-overlay--open, .account-menu--open, .ui-select[aria-expanded="true"]'
      )
    ) {
      return;
    }
    event.preventDefault();
    button.click();
  }

  function bind() {
    attachSearchClear(apiKeySearchInput);
    apiKeySearchInput?.addEventListener('input', () => {
      apiKeyPager.page = 1;
      renderApiKeys();
    });
    apiKeyFilterSelect?.addEventListener('change', () => {
      apiKeyPager.page = 1;
      renderApiKeys();
    });
    apiKeysPrevBtn?.addEventListener('click', () => changeApiKeyPage(-1));
    apiKeysNextBtn?.addEventListener('click', () => changeApiKeyPage(1));
    document.addEventListener('keydown', handlePageKeys);
  }

  return { loadApiKeys, renderApiKeys, bind };
}

export { createApiKeysList };
