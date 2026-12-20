/*
  public/js/dashboard/features/actions/create.js

  Making a new counter.
*/

import { openModal, bindModal, showToast } from '../../shared/ui.js';
import {
  createCard,
  createModal,
  createSubmitBtn
} from '../../shared/dom.js';

function createCounterCreator(deps) {
  const {
    // State + requests
    state,
    authFetch,
    assertAuthorizedResponse,
    ensureSessionForAction,

    // Counter list
    refreshCounters,
    canInsertCreatedCounter,
    prependCreatedCounter,

    // Messages
    showAlert,
    normalizeAuthMessage,

    // Form
    readStartValue,
    createLabelInput,
    createNoteInput,
    createStartInput,
    adminCooldownSelect,

    // Modes + tags
    isModeAllowed,
    getFirstAllowedMode,
    refreshTagSelectors
  } = deps;

  /* -------------------------------------------------------------------------- */
  /* Create counter helpers                                                     */
  /* -------------------------------------------------------------------------- */
  function getCooldownPayload(selectEl) {
    if (!selectEl) return 'unique';
    const mode = selectEl.value === 'unlimited' ? 'unlimited' : 'unique';

    if (!isModeAllowed(mode, state.allowedModes)) {
      return getFirstAllowedMode(state.allowedModes);
    }
    return mode;
  }

  const closeCreate = bindModal(createModal);

  // Always starts empty
  function openCreate() {
    if (createLabelInput) createLabelInput.value = '';
    if (createStartInput) createStartInput.value = '0';
    if (createNoteInput) createNoteInput.value = '';
    state.createTags = [];
    refreshTagSelectors();
    openModal(createModal, createLabelInput);
  }

  createCard?.addEventListener('click', openCreate);

  async function handleCreateCounter(event) {
    event.preventDefault();
    if (!state.user) {
      await showAlert('Log in first.');
      return;
    }

    try {
      await ensureSessionForAction();
    } catch (error) {
      await showAlert(
        normalizeAuthMessage(error, 'Session expired. Please log in again.')
      );
      return;
    }

    const noteValue = createNoteInput?.value?.trim() || '';
    const payload = {
      label: createLabelInput?.value?.trim() || '',
      startValue: readStartValue(createStartInput)
    };

    if (noteValue) {
      payload.note = noteValue;
    }

    if (state.createTags.length) {
      payload.tags = state.createTags.slice(0, 20);
    }

    createSubmitBtn.disabled = true;

    try {
      payload.mode = getCooldownPayload(adminCooldownSelect);
    } catch (error) {
      createSubmitBtn.disabled = false;
      await showAlert(normalizeAuthMessage(error, 'Invalid counting mode'));
      return;
    }

    try {
      const res = await authFetch('/api/counters', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json'
        },
        body: JSON.stringify(payload)
      });

      if (res.status === 403) {
        const err = await res.json().catch(() => ({}));
        if (err?.error === 'csrf_blocked') {
          throw Object.assign(new Error('csrf_blocked'), {
            error: 'csrf_blocked'
          });
        }
      }
      
      await assertAuthorizedResponse(res);
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        if (err && typeof err.message === 'string' && err.message.trim()) {
          throw new Error(err.message.trim());
        }
        if (err && err.error === 'rate_limited') {
          const wait =
            typeof err.retryAfterSeconds === 'number'
              ? err.retryAfterSeconds
              : null;
          if (wait) {
            const pretty = wait === 1 ? '1 second' : `${wait} seconds`;
            throw new Error(
              `Too many new counters at once. Try again in ${pretty}.`
            );
          }
          throw new Error(
            'Too many new counters right now. Try again in a moment.'
          );
        }
        throw new Error(err.error || 'Failed to create counter');
      }

      const data = await res.json();
      closeCreate();
      showToast(`Created ${data.counter.id}`);

      if (canInsertCreatedCounter()) {
        prependCreatedCounter(data.counter);
      } else {
        await refreshCounters(state.page);
      }
    } catch (error) {
      await showAlert(normalizeAuthMessage(error, 'Failed to create counter'));
    } finally {
      createSubmitBtn.disabled = false;
    }
  }

  return { handleCreateCounter };
}

export { createCounterCreator };
