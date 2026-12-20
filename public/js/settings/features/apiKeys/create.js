/*
  public/js/settings/features/apiKeys/create.js

  The new API key modal.
*/

function createApiKeyCreator(deps) {
  const {
    // API key UI
    apiKeyCreateOpen,
    apiKeyForm,
    apiKeyNameInput,
    apiKeyScopeSelect,
    apiKeyCountersField,
    apiKeyCountersInput,
    apiKeyCountersError,
    apiKeyModal,
    apiKeyCancel,

    // Requests + auth
    authFetch,
    assertSession,

    // Feedback
    showAlert,
    normalizeAuthMessage,

    // Session state
    getActiveUser,

    // From list.js
    loadApiKeys
  } = deps;

  let apiKeyCountersErrorHideTimer = null;

  function canCreateGlobalKey() {
    const activeUser = getActiveUser?.();
    // for a member this is only their own counters
    if (!activeUser?.isAdmin) return true;
    if (activeUser?.isOwner) return true;
    return activeUser?.adminPermissions?.danger === true;
  }

  function setApiKeyCountersError(message) {
    if (!apiKeyCountersError) return;
    const isHidden = apiKeyCountersError.classList.contains('is-hidden');
    const prev = apiKeyCountersError.dataset.errorText || '';
    const nextHidden = !message;
    if (apiKeyCountersErrorHideTimer) {
      window.clearTimeout(apiKeyCountersErrorHideTimer);
      apiKeyCountersErrorHideTimer = null;
    }
    if (nextHidden) {
      if (!isHidden) {
        apiKeyCountersError.classList.add('is-hidden');
        apiKeyCountersError.dataset.errorText = '';
        apiKeyCountersErrorHideTimer = window.setTimeout(() => {
          if (apiKeyCountersError.classList.contains('is-hidden')) {
            apiKeyCountersError.textContent = '';
          }
          apiKeyCountersErrorHideTimer = null;
        }, 160);
      }
      return;
    }
    if (!isHidden && prev === message) {
      return;
    }
    apiKeyCountersError.dataset.errorText = message;
    if (apiKeyCountersError.textContent !== message) {
      apiKeyCountersError.textContent = message;
    }
    if (isHidden) {
      apiKeyCountersError.classList.remove('is-hidden');
    }
  }

  function openApiKeyModal() {
    if (!apiKeyModal) return;
    apiKeyForm?.reset();
    updateApiKeyScopeState();
    setApiKeyCountersError('');
    apiKeyModal.classList.add('modal-overlay--open');
    apiKeyModal.setAttribute('aria-hidden', 'false');
    document.body.classList.add('modal-open');
    apiKeyNameInput?.focus();
  }

  function closeApiKeyModal() {
    if (!apiKeyModal) return;
    apiKeyModal.classList.remove('modal-overlay--open');
    apiKeyModal.setAttribute('aria-hidden', 'true');
    document.body.classList.remove('modal-open');
  }

  async function handleApiKeyCreate(event) {
    event.preventDefault();
    if (!apiKeyNameInput || !apiKeyScopeSelect) return;
    const name = apiKeyNameInput.value.trim();
    const scope = apiKeyScopeSelect.value === 'limited' ? 'limited' : 'global';
    const previousScope = apiKeyScopeSelect.value;
    let allowed = [];
    if (scope === 'limited' && apiKeyCountersInput) {
      allowed = apiKeyCountersInput.value
        .split(/[\n,]/)
        .map((value) => value.trim())
        .filter(Boolean);
    }
    setApiKeyCountersError('');
    if (scope === 'limited' && allowed.length === 0) {
      setApiKeyCountersError(
        'Provide at least one counter ID for limited keys.'
      );
      apiKeyCountersInput?.focus();
      return;
    }
    try {
      const res = await authFetch('/api/api-keys', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({ name, scope, counters: allowed })
      });
      await assertSession(res);
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        throw new Error(err.error || 'Failed to create key');
      }
      const payload = await res.json();
      closeApiKeyModal();
      apiKeyForm?.reset();
      if (apiKeyScopeSelect) {
        apiKeyScopeSelect.value = previousScope;
      }
      updateApiKeyScopeState();
      if (payload.token) {
        await showAlert('', {
          title: 'API key created'
          ,
          messageParts: [
            'Copy your new API key now:',
            { br: true },
            { strong: payload.token }
          ]
        });
      }
      loadApiKeys();
    } catch (error) {
      if (error.message === 'missing_counters') {
        setApiKeyCountersError(
          'Provide at least one counter ID for limited keys.'
        );
        apiKeyCountersInput?.focus();
        return;
      }
      if (error.message === 'forbidden_counter_scope') {
        setApiKeyCountersError('You can only pick your own counters.');
        apiKeyCountersInput?.focus();
        return;
      }
      await showAlert(normalizeAuthMessage(error, 'Failed to create API key'));
    }
  }

  function updateApiKeyScopeState() {
    if (!apiKeyScopeSelect || !apiKeyCountersField) return;
    const globalOption = apiKeyScopeSelect.querySelector(
      'option[value="global"]'
    );
    const allowGlobal = canCreateGlobalKey();
    if (globalOption) {
      globalOption.disabled = !allowGlobal;
      globalOption.hidden = !allowGlobal;
    }
    if (!allowGlobal && apiKeyScopeSelect.value !== 'limited') {
      apiKeyScopeSelect.value = 'limited';
    }
    apiKeyCountersField.classList.toggle(
      'hidden',
      apiKeyScopeSelect.value !== 'limited'
    );
    if (apiKeyScopeSelect.value !== 'limited') {
      setApiKeyCountersError('');
    }
  }

  function bind() {
    apiKeyCreateOpen?.addEventListener('click', openApiKeyModal);
    apiKeyForm?.addEventListener('submit', (event) =>
      handleApiKeyCreate(event)
    );
    apiKeyCancel?.addEventListener('click', closeApiKeyModal);
    apiKeyModal?.addEventListener('click', (event) => {
      if (event.target === apiKeyModal) closeApiKeyModal();
    });
    apiKeyScopeSelect?.addEventListener('change', updateApiKeyScopeState);
    apiKeyCountersInput?.addEventListener('input', () =>
      setApiKeyCountersError('')
    );
    updateApiKeyScopeState();
  }

  return { bind };
}

export { createApiKeyCreator };
