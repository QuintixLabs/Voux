/*
  public/js/settings/features/backup/manual.js

  Downloading a backup and restoring one.
*/

function createManualBackup(deps) {
  const {
    // Buttons
    downloadBackupBtn,
    restoreFileInput,

    // Requests
    authFetch,
    assertSession,
    lock,

    // Messages
    showToast,
    showAlert,
    normalizeAuthMessage,
    modalConfirm
  } = deps;

  async function handleBackupDownload() {
    if (lock.busy) {
      showToast('Finish the current backup task first', 'danger');
      return;
    }
    
    try {
      lock.busy = true;
      if (downloadBackupBtn) downloadBackupBtn.disabled = true;
      const res = await authFetch('/api/counters/export');
      await assertSession(res);
      if (!res.ok) throw new Error('Failed to download backup');
      const data = await res.json();
      const blob = new Blob([JSON.stringify(data, null, 2)], {
        type: 'application/json'
      });

      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      const timestamp = new Date().toISOString().replace(/[:.]/g, '-');
      link.href = url;
      link.download = `voux-backup-${timestamp}.json`;
      document.body.appendChild(link);

      link.click();
      link.remove();
      URL.revokeObjectURL(url);
      showToast('Backup downloaded');
    } catch (error) {
      await showAlert(normalizeAuthMessage(error, 'Failed to download backup'));
    } finally {
      lock.busy = false;
      if (downloadBackupBtn) downloadBackupBtn.disabled = false;
    }
  }

  async function handleBackupRestore(event) {
    const file = event.target.files?.[0];
    if (!file) return;
    if (lock.busy) {
      showToast('Finish the current backup task first', 'danger');
      event.target.value = '';
      return;
    }
    try {
      const text = await file.text();
      const parsed = JSON.parse(text);
      let payload = null;
      let dailyPayload = [];
      let tagCatalogPayload = [];
      if (Array.isArray(parsed)) {
        payload = parsed;
      } else if (parsed && Array.isArray(parsed.counters)) {
        payload = parsed.counters;
        if (Array.isArray(parsed.daily)) {
          dailyPayload = parsed.daily;
        }
        if (Array.isArray(parsed.tagCatalog)) {
          tagCatalogPayload = parsed.tagCatalog;
        }
      }

      if (!payload) throw new Error('Invalid backup file.');
      const confirmed = await modalConfirm({
        title: 'Restore backup?',
        message: 'This will merge the backup counters into your current list.',
        confirmLabel: 'Restore backup'
      });

      if (!confirmed) {
        event.target.value = '';
        showToast('Restore canceled', 'danger');
        return;
      }
      lock.busy = true;
      if (downloadBackupBtn) downloadBackupBtn.disabled = true;
      if (restoreFileInput) restoreFileInput.disabled = true;
      const body = { counters: payload, replace: false };
      if (dailyPayload.length) {
        body.daily = dailyPayload;
      }

      if (tagCatalogPayload.length) {
        body.tagCatalog = tagCatalogPayload;
      }
      const res = await authFetch('/api/counters/import', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json'
        },
        body: JSON.stringify(body)
      });
      await assertSession(res);
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        throw new Error(err.message || err.error || 'Failed to restore backup');
      }

      const result = await res.json();
      const count = result.imported || payload.length;
      const dailyCount = result.dailyImported || dailyPayload.length || 0;
      const message = dailyCount
        ? `Restored ${count} counters and ${dailyCount} activity rows`
        : `Restored ${count} counters`;
      showToast(message);
    } catch (error) {
      const message =
        error.message === 'counter_id_taken'
          ? 'One or more counter IDs already exist. Remove them or edit the backup file.'
          : error.message || 'Failed to restore backup';
      await showAlert(normalizeAuthMessage(error, message));
    } finally {
      event.target.value = '';
      lock.busy = false;
      if (downloadBackupBtn) downloadBackupBtn.disabled = false;
      if (restoreFileInput) restoreFileInput.disabled = false;
    }
  }

  function bind() {
    downloadBackupBtn?.addEventListener('click', () => handleBackupDownload());
    restoreFileInput?.addEventListener('change', (event) =>
      handleBackupRestore(event)
    );
  }

  return { bind };
}

export { createManualBackup };
