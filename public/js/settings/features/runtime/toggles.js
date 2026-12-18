/*
  public/js/settings/features/runtime/toggles.js

  Runtime form: the checkboxes and the every-visit throttle. Nothing is saved
  until the save bar is used.
*/

/* -------------------------------------------------------------------------- */
/* Toggle manager                                                             */
/* -------------------------------------------------------------------------- */
function createTogglesManager(deps) {
  const {
    // Runtime controls
    togglePrivate,
    toggleGuides,
    allowModeUniqueInput,
    allowModeUnlimitedInput,
    throttleSelect,

    // Requests + auth
    authFetch,
    assertSession,

    // Feedback
    showToast,
    showAlert,
    normalizeAuthMessage,

    // Unsaved changes
    saveBar,

    // Config updates
    applyConfigUpdate
  } = deps;

  let saved = null;

  /* -------------------------------------------------------------------------- */
  /* Form values                                                                */
  /* -------------------------------------------------------------------------- */
  function readForm() {
    return {
      privateMode: togglePrivate.checked,
      showGuides: toggleGuides.checked,
      allowedModes: {
        unique: allowModeUniqueInput.checked,
        unlimited: allowModeUnlimitedInput.checked
      },
      unlimitedThrottleSeconds: Number(throttleSelect.value) || 0
    };
  }

  function discard() {
    togglePrivate.checked = saved.privateMode;
    toggleGuides.checked = saved.showGuides;
    allowModeUniqueInput.checked = saved.allowedModes.unique;
    allowModeUnlimitedInput.checked = saved.allowedModes.unlimited;
    throttleSelect.value = String(saved.unlimitedThrottleSeconds);
  }

  async function save() {
    const values = readForm();
    try {
      const res = await authFetch('/api/settings', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json'
        },
        body: JSON.stringify(values)
      });
      await assertSession(res);
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        throw new Error(err.error || 'Failed to save settings');
      }
      applyConfigUpdate(await res.json().catch(() => ({})));
      saved = values;
      showToast('Runtime settings saved');
    } catch (error) {
      await showAlert(normalizeAuthMessage(error, 'Failed to save settings'));
    }
  }

  /* -------------------------------------------------------------------------- */
  /* Event wiring                                                               */
  /* -------------------------------------------------------------------------- */
  // Counters need at least one counting mode
  function handleModeChange(event) {
    if (!allowModeUniqueInput.checked && !allowModeUnlimitedInput.checked) {
      event.target.checked = true;
      showToast('Keep at least one mode enabled!', 'danger');
    }
    saveBar.update();
  }

  // Call this every time the form is filled in
  function markSaved() {
    saved = readForm();
  }

  function setup() {
    markSaved();
    saveBar.add({
      isDirty: () => JSON.stringify(readForm()) !== JSON.stringify(saved),
      save,
      discard
    });
    [togglePrivate, toggleGuides, throttleSelect].forEach((control) =>
      control.addEventListener('change', saveBar.update)
    );
    [allowModeUniqueInput, allowModeUnlimitedInput].forEach((control) =>
      control.addEventListener('change', handleModeChange)
    );
  }

  return { setup, markSaved };
}

export { createTogglesManager };
