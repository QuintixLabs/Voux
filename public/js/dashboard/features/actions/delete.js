/*
  public/js/dashboard/features/actions/delete.js

  Deleting one counter, the filtered ones or all of them.
*/

function createCounterDeleter(deps) {
  const {
    // State + requests
    state,
    authFetch,
    assertAuthorizedResponse,

    // Messages
    showAlert,
    showConfirm,
    showConfirmWithInput,
    showToast,
    normalizeAuthMessage,

    // Counter list
    refreshCounters,
    counterListEl,

    // Selection
    clearSelection,
    updateSelectionToolbar,

    // Delete buttons
    deleteAllBtn,
    deleteFilteredBtn,
    updateDeleteFilteredState
  } = deps;

  async function handleDeleteAll() {
    const siteUrl =
      window.location?.origin || window.location?.href || 'this site';

    const targetLabel = state.ownerOnly
      ? 'every counter and their data for your account'
      : 'every counter and their data';

    const confirmed = await showConfirm({
      title: 'Delete all counters?',
      message: `This will permanently remove ${targetLabel} on: ${siteUrl}. You'll confirm by typing DELETE next.`,
      messageParts: [
        'This will permanently remove ',
        { strong: targetLabel },
        ' and their data on: ',
        { strong: siteUrl },
        ". You'll confirm by typing DELETE next."
      ],
      confirmLabel: 'Continue',
      cancelLabel: 'Cancel',
      variant: 'danger'
    });

    if (!confirmed) return;
    const confirmedFinal = await showConfirmWithInput({
      title: 'Delete all counters?',
      message: `Type DELETE to permanently remove ${targetLabel}.`,
      inputPlaceholder: 'DELETE',
      inputMatch: 'DELETE',
      inputHint: 'This cannot be undone.',
      promptMessage: `Type DELETE to permanently remove ${targetLabel}.`,
      confirmLabel: 'Delete all counters',
      cancelLabel: 'Cancel',
      variant: 'danger'
    });

    if (!confirmedFinal) return;
    try {
      deleteAllBtn.disabled = true;
      const dangerAllowed =
        !state.isAdmin || state.user?.adminPermissions?.danger === true;
      const ownerParam = state.ownerOnly ? 'owner=me' : '';
      const url =
        state.ownerOnly && !dangerAllowed
          ? '/api/counters?owner=me'
          : ownerParam
            ? `/api/counters?${ownerParam}`
            : '/api/counters';
      const res = await authFetch(url, {
        method: 'DELETE'
      });

      await assertAuthorizedResponse(res);
      if (!res.ok) throw new Error('Failed to delete counters');
      const payload = await res.json().catch(() => ({}));
      await refreshCounters(1);
      clearSelection();
      showToast(`Deleted ${payload.deleted ?? 'all'} counters`);
    } catch (error) {
      await showAlert(normalizeAuthMessage(error, 'Failed to delete counters'));
    } finally {
      deleteAllBtn.disabled = false;
    }
  }

  async function removeCounter(id) {
    const confirmed = await showConfirm({
      title: 'Delete counter?',
      message: `Counter "${id}" will be removed permanently.`,
      messageParts: [
        'Counter "',
        { strong: id },
        '" will be removed permanently.'
      ],
      confirmLabel: 'Delete counter',
      variant: 'danger'
    });
    
    if (!confirmed) return;
    try {
      const res = await authFetch(`/api/counters/${id}`, {
        method: 'DELETE'
      });
      await assertAuthorizedResponse(res);
      if (!res.ok) throw new Error('Failed to delete counter');
      state.selectedIds.delete(id);
      const nextPage =
        state.page > 1 && counterListEl.children.length === 1
          ? state.page - 1
          : state.page;
      await refreshCounters(nextPage);
      updateSelectionToolbar();
      showToast(`Deleted ${id}`);
    } catch (error) {
      await showAlert(normalizeAuthMessage(error, 'Failed to delete counter'));
    }
  }

  async function handleDeleteFiltered() {
    if (state.modeFilter === 'all') return;
    const label =
      state.modeFilter === 'unique'
        ? 'unique counters'
        : 'every-visit counters';
    const siteUrl =
      window.location?.origin || window.location?.href || 'this site';
    const scopeLabel = state.isAdmin ? `all ${label}` : `your ${label}`;
    const confirmed = await showConfirm({
      title: 'Delete filtered counters?',
      message: `This will permanently remove ${scopeLabel} on: ${siteUrl}. You'll confirm by typing DELETE next.`,
      messageParts: [
        'This will permanently remove ',
        { strong: scopeLabel },
        ' on: ',
        { strong: siteUrl },
        ". You'll confirm by typing DELETE next."
      ],
      confirmLabel: 'Continue',
      cancelLabel: 'Cancel',
      variant: 'danger'
    });

    if (!confirmed) return;
    const confirmedFinal = await showConfirmWithInput({
      title: 'Delete filtered counters?',
      message: `Type DELETE to permanently remove ${scopeLabel}.`,
      inputPlaceholder: 'DELETE',
      inputMatch: 'DELETE',
      inputHint: 'This cannot be undone.',
      promptMessage: `Type DELETE to permanently remove ${scopeLabel}.`,
      confirmLabel: 'Delete filtered',
      cancelLabel: 'Cancel',
      variant: 'danger'
    });

    if (!confirmedFinal) return;
    try {
      deleteFilteredBtn.disabled = true;
      const ownerParam = state.ownerOnly ? '&owner=me' : '';
      const res = await authFetch(
        `/api/counters?mode=${state.modeFilter}${ownerParam}`,
        {
          method: 'DELETE'
        }
      );
      
      await assertAuthorizedResponse(res);
      if (!res.ok) throw new Error('Failed to delete counters');
      await refreshCounters(1);
      clearSelection();
      showToast(`Deleted ${scopeLabel}`);
    } catch (error) {
      await showAlert(normalizeAuthMessage(error, 'Failed to delete counters'));
    } finally {
      deleteFilteredBtn.disabled = false;
      updateDeleteFilteredState();
    }
  }

  return { handleDeleteAll, removeCounter, handleDeleteFiltered };
}

export { createCounterDeleter };
