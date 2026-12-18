/*
  public/js/settings/features/backup/auto.js

  Automatic backups: the schedule form and Back up now.
*/

function createAutoBackup(deps) {
  const {
    autoBackupSection,
    autoBackupPath,
    autoBackupPathValue,
    autoBackupFrequencyInput,
    autoBackupTimeInput,
    autoBackupWeekdayField,
    autoBackupWeekdayInput,
    autoBackupRetentionInput,
    autoBackupIncludeJsonInput,
    runAutoBackupNowBtn,
    authFetch,
    assertSession,
    showToast,
    showAlert,
    normalizeAuthMessage,
    saveBar,
    applyConfigUpdate,
    lock
  } = deps;

  let savedSchedule = null;

  function setup(canManageAutoBackups) {
    if (autoBackupSection) {
      autoBackupSection.classList.toggle('hidden', !canManageAutoBackups);
    }
    if (!canManageAutoBackups) {
      return;
    }

    autoBackupFrequencyInput?.addEventListener('change', syncAutoBackupUiState);
    document
      .getElementById('autoBackupTimePick')
      ?.addEventListener('click', openTimePicker);

    autoBackupRetentionInput?.addEventListener('input', syncAutoBackupUiState);
    autoBackupTimeInput?.addEventListener('input', syncAutoBackupUiState);
    autoBackupWeekdayInput?.addEventListener('change', syncAutoBackupUiState);
    autoBackupIncludeJsonInput?.addEventListener(
      'change',
      syncAutoBackupUiState
    );

    runAutoBackupNowBtn?.addEventListener('click', () =>
      handleRunAutoBackupNow()
    );
    saveBar.add({
      isDirty: () =>
        savedSchedule !== null &&
        JSON.stringify(collectAutoBackupPayload()) !==
          JSON.stringify(savedSchedule),
      save: saveAutoBackup,
      discard: () => applyAutoBackupForm(savedSchedule)
    });
    syncAutoBackupUiState();
  }

  // The clock button opens the browser's time picker, or puts you in the
  // field where there is none
  function openTimePicker() {
    const input = autoBackupTimeInput;
    if (!input) return;
    input.focus();
    try {
      input.showPicker?.();
    } catch {
      // some browsers have no picker for times, typing works there
    }
  }

  function syncAutoBackupUiState() {
    saveBar.update();
    const frequency = autoBackupFrequencyInput?.value || 'off';
    if (autoBackupWeekdayField) {
      autoBackupWeekdayField.classList.toggle('hidden', frequency !== 'weekly');
    }
    // schedule details only matter once backups are on
    autoBackupSection
      ?.querySelectorAll('[data-auto-backup]')
      .forEach((row) => row.classList.toggle('hidden', frequency === 'off'));
  }

  function applyAutoBackupForm(autoBackup = {}) {
    if (autoBackupFrequencyInput) {
      const frequency = ['off', 'daily', 'weekly'].includes(
        autoBackup.frequency
      )
        ? autoBackup.frequency
        : 'off';
      autoBackupFrequencyInput.value = frequency;
    }

    if (autoBackupTimeInput) {
      const time =
        typeof autoBackup.time === 'string' &&
        /^\d{2}:\d{2}$/.test(autoBackup.time)
          ? autoBackup.time
          : '03:00';
      autoBackupTimeInput.value = time;
    }

    if (autoBackupWeekdayInput) {
      const weekday = Number(autoBackup.weekday);
      autoBackupWeekdayInput.value = Number.isFinite(weekday)
        ? String(Math.max(0, Math.min(6, Math.floor(weekday))))
        : '0';
    }

    if (autoBackupRetentionInput) {
      const retention = Number(autoBackup.retention);
      const safeRetention = Number.isFinite(retention)
        ? Math.max(1, Math.min(30, Math.round(retention)))
        : 7;
      autoBackupRetentionInput.value = String(safeRetention);
    }
    if (autoBackupIncludeJsonInput) {
      autoBackupIncludeJsonInput.checked = autoBackup.includeJson === true;
    }
    savedSchedule = collectAutoBackupPayload();
    syncAutoBackupUiState();
  }

  function applyAutoBackupPath(rawPath) {
    if (!autoBackupPath || !autoBackupPathValue) return;
    const value =
      typeof rawPath === 'string' && rawPath.trim()
        ? rawPath.trim()
        : './data/backups';
    autoBackupPathValue.textContent = value;
    autoBackupPath.title = value;
  }

  function collectAutoBackupPayload() {
    const frequency = ['off', 'daily', 'weekly'].includes(
      autoBackupFrequencyInput?.value
    )
      ? autoBackupFrequencyInput.value
      : 'off';
    const time = String(autoBackupTimeInput?.value || '03:00').trim();
    const weekday = Number(autoBackupWeekdayInput?.value || 0);
    const retention = Number(autoBackupRetentionInput?.value || 7);
    return {
      frequency,
      time: /^\d{2}:\d{2}$/.test(time) ? time : '03:00',
      weekday: Number.isFinite(weekday)
        ? Math.max(0, Math.min(6, Math.floor(weekday)))
        : 0,
      retention: Number.isFinite(retention)
        ? Math.max(1, Math.min(30, Math.round(retention)))
        : 7,
      includeJson: autoBackupIncludeJsonInput?.checked === true
    };
  }

  async function saveAutoBackup() {
    const payload = collectAutoBackupPayload();
    try {
      const res = await authFetch('/api/settings', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ autoBackup: payload })
      });

      await assertSession(res);
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        throw new Error(err.error || 'Failed to save backup schedule');
      }
      
      const data = await res.json().catch(() => ({}));
      applyConfigUpdate(data);
      applyAutoBackupForm(data?.config?.autoBackup || payload);
      showToast('Automatic backup schedule saved');
    } catch (error) {
      await showAlert(
        normalizeAuthMessage(error, 'Failed to save backup schedule')
      );
    }
  }

  async function handleRunAutoBackupNow() {
    if (!runAutoBackupNowBtn) return;
    if (lock.busy) {
      showToast('Finish the current backup task first', 'danger');
      return;
    }
    const label = runAutoBackupNowBtn.innerHTML;
    const startedAt = Date.now();
    try {
      lock.busy = true;
      // a spinner and text while it runs, so the click visibly does something
      runAutoBackupNowBtn.setAttribute('aria-busy', 'true');
      runAutoBackupNowBtn.innerHTML = `<svg class="ui-spinner" viewBox="0 0 24 24" aria-hidden="true"><g fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" stroke-width="2"><path stroke-dasharray="18" d="M12 3c4.97 0 9 4.03 9 9"><animate fill="freeze" attributeName="stroke-dashoffset" dur="0.3s" values="18;0" /><animateTransform attributeName="transform" dur="1.5s" repeatCount="indefinite" type="rotate" values="0 12 12;360 12 12" /></path><path d="M12 3c4.97 0 9 4.03 9 9c0 4.97 -4.03 9 -9 9c-4.97 0 -9 -4.03 -9 -9c0 -4.97 4.03 -9 9 -9Z" opacity=".3"></path></g></svg> Backing up...`;
      // loading.svg drawn in the button, so the white part starts from the top
      // every time. The gray circle is there right away instead of drawing in
      // (as an image every use would share one clock and start somewhere else)
      runAutoBackupNowBtn.querySelector('svg')?.setCurrentTime?.(0);
      const res = await authFetch('/api/backups/run', { method: 'POST' });
      // small backups finish at once, keep the spinner long enough to see it
      await new Promise((resolve) =>
        setTimeout(resolve, Math.max(0, 700 - (Date.now() - startedAt)))
      );
      await assertSession(res);
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        throw new Error(err.error || 'Failed to run DB backup');
      }
      const data = await res.json().catch(() => ({}));
      const fileName = data?.backup?.fileName || 'database backup';
      const jsonName = data?.jsonBackup?.fileName || '';
      showToast(
        jsonName
          ? `DB + JSON backups created: ${fileName}`
          : `DB backup created: ${fileName}`
      );
    } catch (error) {
      await showAlert(normalizeAuthMessage(error, 'Failed to run DB backup'));
    } finally {
      lock.busy = false;
      runAutoBackupNowBtn.removeAttribute('aria-busy');
      runAutoBackupNowBtn.innerHTML = label;
    }
  }

  return { setup, applyAutoBackupForm, applyAutoBackupPath };
}

export { createAutoBackup };
