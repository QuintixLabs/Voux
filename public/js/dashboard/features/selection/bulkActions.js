/*
  public/js/dashboard/features/selection/bulkActions.js

  Download, tags and delete for the selected counters.
*/

function countLabel(count) {
  return `${count.toLocaleString()} counter${count === 1 ? '' : 's'}`;
}

function createSelectionActions(deps) {
  const {
    // State
    state,
    canSelect,
    clearSelection,

    // Buttons
    deleteSelectedBtn,
    downloadSelectedBtn,
    addTagsSelectedBtn,

    // Requests + auth
    authFetch,
    assertAuthorizedResponse,

    // Feedback
    showAlert,
    showConfirm,
    showConfirmWithInput,
    showToast,
    showActionToast,
    normalizeAuthMessage,

    // Counter data
    refreshCounters,
    openBulkTagDialog,

    // Export helpers
    slugifyFilename
  } = deps;

  /* -------------------------------------------------------------------------- */
  /* Bulk download/tag/delete actions                                           */
  /* -------------------------------------------------------------------------- */
  async function handleDownloadSelected() {
    const ids = Array.from(state.selectedIds).filter(canSelect);
    if (!ids.length) {
      await showAlert('Select at least one counter.');
      return;
    }
    if (downloadSelectedBtn) downloadSelectedBtn.disabled = true;
    try {
      await downloadCountersByIds(ids, 'selected-counters');
    } finally {
      if (downloadSelectedBtn) downloadSelectedBtn.disabled = false;
    }
  }

  async function handleAddTagsSelected() {
    const selected = Array.from(state.selectedIds);
    if (!selected.length) {
      await showAlert('Select at least one counter.');
      return;
    }
    // tags belong to one account, so they can't go on counters of others
    const ids = selected.filter(
      (id) => state.counterCache.get(id)?.canEditTags !== false
    );
    if (!ids.length) {
      const owner = state.counterCache.get(selected[0]).ownerUsername;
      const whose =
        selected.length === 1
          ? `This counter belongs to ${owner || 'someone else'}.`
          : 'These counters belong to other people.';
      await showAlert(`${whose} You can only tag your own counters.`);
      return;
    }
    if (!state.tags.length) {
      await showAlert('Create a tag first.');
      return;
    }
    addTagsSelectedBtn.disabled = true;
    try {
      // One counter: change its tags. More: only add tags
      const current = ids.length === 1 ? state.knownTags.get(ids[0]) : null;
      const single = Array.isArray(current);
      // for Remove: only the tags they have, when all of them were on screen
      const used = ids.every((id) => state.knownTags.has(id))
        ? [...new Set(ids.flatMap((id) => state.knownTags.get(id)))]
        : null;
      const result = await openBulkTagDialog(
        ids.length,
        single ? current : null,
        used,
        async ({ tags, mode }) => {
          if (!single && !tags.length) {
            await showAlert('Pick at least one tag.');
            return null;
          }
          try {
            return { ...(await replaceTags(ids, tags, mode)), mode };
          } catch (error) {
            await showAlert(
              normalizeAuthMessage(error, 'Failed to update tags')
            );
            return null;
          }
        }
      );
      if (!result) return;
      const { updated, previous, mode } = result;
      await refreshCounters(state.page);
      const skipped = selected.length - updated;
      if (!updated) {
        showToast(`${countLabel(skipped)} skipped, not yours`);
        return;
      }
      const done =
        mode === 'add'
          ? `Added tags to ${countLabel(updated)}`
          : mode === 'remove'
            ? `Removed tags from ${countLabel(updated)}`
            : `Updated tags for ${countLabel(updated)}`;
      showActionToast(
        done +
          (skipped ? ` · ${skipped.toLocaleString()} skipped, not yours` : ''),
        'Undo',
        () => undoTags(previous)
      );
    } catch (error) {
      await showAlert(normalizeAuthMessage(error, 'Failed to update tags'));
    } finally {
      addTagsSelectedBtn.disabled = false;
    }
  }

  // One request for all of them
  async function replaceTags(ids, tags, mode = 'replace') {
    const res = await authFetch('/api/counters/bulk-tags', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({ ids, tags, mode })
    });
    await assertAuthorizedResponse(res);
    if (!res.ok) {
      const err = await res.json().catch(() => ({}));
      throw new Error(err.error || 'Failed to update tags');
    }
    return res.json();
  }

  // Counters that had the same tags go back together
  async function undoTags(previous) {
    const groups = new Map();
    previous.forEach(({ id, tags }) => {
      const key = JSON.stringify(tags);
      if (!groups.has(key)) groups.set(key, { ids: [], tags });
      groups.get(key).ids.push(id);
    });
    try {
      let reverted = 0;
      for (const { ids, tags } of groups.values()) {
        reverted += (await replaceTags(ids, tags)).updated;
      }
      showToast(`Reverted tags for ${countLabel(reverted)}`);
    } catch (error) {
      await showAlert(normalizeAuthMessage(error, 'Failed to revert tags'));
    } finally {
      await refreshCounters(state.page);
    }
  }

  /* -------------------------------------------------------------------------- */
  /* Single/bulk JSON export                                                    */
  /* -------------------------------------------------------------------------- */
  async function handleDownloadSingle(id, label, button) {
    if (!id) return;
    if (button) button.disabled = true;
    try {
      await downloadCountersByIds(
        [id],
        `counter-${slugifyFilename(label || id)}`
      );
    } finally {
      if (button) button.disabled = false;
    }
  }

  async function downloadCountersByIds(ids, filenamePrefix) {
    if (!ids.length) return;
    try {
      const res = await authFetch('/api/counters/export-selected', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({ ids })
      });
      await assertAuthorizedResponse(res);
      if (res.status === 404) {
        throw new Error('Counters not found.');
      }
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        throw new Error(err.error || 'Failed to download counters');
      }
      const payload = await res.json();
      triggerJsonDownload(payload, filenamePrefix || 'counters');
      showToast(
        ids.length === 1
          ? `Exported ${ids[0]}`
          : `Exported ${countLabel(ids.length)}`
      );
    } catch (error) {
      await showAlert(
        normalizeAuthMessage(error, 'Failed to download counters')
      );
    }
  }

  function triggerJsonDownload(payload, filenamePrefix) {
    const timestamp = new Date().toISOString().replace(/[:.]/g, '-');
    const safePrefix = slugifyFilename(filenamePrefix || 'counters');
    const link = document.createElement('a');
    const blob = new Blob([JSON.stringify(payload, null, 2)], {
      type: 'application/json'
    });
    const url = URL.createObjectURL(blob);
    link.href = url;
    link.download = `${safePrefix}-${timestamp}.json`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
  }

  async function handleDeleteSelected() {
    const ids = Array.from(state.selectedIds);
    if (!ids.length) {
      await showAlert('Select at least one counter.');
      return;
    }
    // selected on another page or in another search
    const onScreen = new Set(state.latestCounters.map(({ id }) => id));
    const hidden = ids.filter((id) => !onScreen.has(id)).length;
    const hiddenText = hidden
      ? ` ${hidden.toLocaleString()} of them ${hidden === 1 ? 'is' : 'are'} not on your screen right now.`
      : '';
    const options = {
      title: 'Delete selected counters?',
      message: `This removes ${countLabel(ids.length)} permanently.${hiddenText}`,
      confirmLabel: 'Delete',
      variant: 'danger'
    };
    // more than one page: too many to check by eye, so ask twice as hard
    const confirmed =
      ids.length > state.pageSize
        ? await showConfirmWithInput({
            ...options,
            confirmLabel: `Delete ${countLabel(ids.length)}`,
            inputPlaceholder: 'DELETE',
            inputMatch: 'DELETE',
            inputHint: 'Type DELETE to confirm. This cannot be undone.',
            promptMessage: `Type DELETE to remove ${countLabel(ids.length)}.`
          })
        : await showConfirm(options);
    if (!confirmed) return;
    if (deleteSelectedBtn) deleteSelectedBtn.disabled = true;
    try {
      const res = await authFetch('/api/counters/bulk-delete', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({ ids })
      });
      await assertAuthorizedResponse(res);
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        throw new Error(err.error || 'Failed to delete counters');
      }
      const data = await res.json();
      const deletedCount = Number(data?.deleted || 0);
      const skippedTotal = Math.max(0, ids.length - deletedCount);
      if (!deletedCount) {
        await showAlert("You don't have permission to do that.");
        return;
      }
      clearSelection();
      await refreshCounters(state.page);
      showToast(
        `Deleted ${countLabel(deletedCount)}` +
          (skippedTotal ? ` · ${skippedTotal} skipped (no permission)` : '')
      );
    } catch (error) {
      await showAlert(normalizeAuthMessage(error, 'Failed to delete counters'));
    } finally {
      if (deleteSelectedBtn) deleteSelectedBtn.disabled = false;
    }
  }

  return {
    handleDownloadSelected,
    handleAddTagsSelected,
    handleDeleteSelected,
    handleDownloadSingle
  };
}

export { createSelectionActions, countLabel };
