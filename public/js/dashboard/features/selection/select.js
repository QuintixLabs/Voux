/*
  public/js/dashboard/features/selection/select.js

  Ticking counters, the selection bar and select all.
*/

import { createSelectionActions, countLabel } from './bulkActions.js';

/* -------------------------------------------------------------------------- */
/* Selection manager                                                          */
/* -------------------------------------------------------------------------- */
function createDashboardSelection(deps) {
  const {
    // State
    state,
    counterListEl,

    // Selection UI
    selectionToolbar,
    selectionCountEl,
    selectAllBtn,

    // Counter permissions
    canDangerOnCounter,

    // Requests + feedback
    authFetch,
    assertAuthorizedResponse,
    showAlert,
    showToast,
    normalizeAuthMessage,
    getFilterParams
  } = deps;

  /* -------------------------------------------------------------------------- */
  /* Selection state updates                                                    */
  /* -------------------------------------------------------------------------- */
  // Counters from other pages aren't in the cache. Those only get selected
  // through selectAllPages(), where the server already checked the permission
  function canSelect(id) {
    const counter = state.counterCache?.get(id);
    return counter ? canDangerOnCounter(counter) : true;
  }

  function toggleSelection(counterId, selected, row) {
    if (!counterId) return;
    if (selected && !canDangerOnCounter(state.counterCache?.get(counterId))) {
      return;
    }
    state.allPagesSelected = false;
    if (selected) {
      state.selectedIds.add(counterId);
    } else {
      state.selectedIds.delete(counterId);
    }
    if (row) {
      row.classList.toggle('counter-row--selected', selected);
    }
    updateSelectionToolbar();
  }

  function clearSelection() {
    if (!state.selectedIds.size) {
      refreshSelectionState();
      return;
    }
    state.selectedIds.clear();
    state.allPagesSelected = false;
    refreshSelectionState();
  }

  function refreshSelectionState() {
    state.selectedIds.forEach((id) => {
      if (!canSelect(id)) state.selectedIds.delete(id);
    });

    if (counterListEl) {
      counterListEl.querySelectorAll('.counter-row').forEach((row) => {
        const counterId = row.dataset?.counterId;
        const selected = counterId && state.selectedIds.has(counterId);
        row.classList.toggle('counter-row--selected', selected);
        const checkbox = row.querySelector('.counter-select input');
        if (checkbox) {
          checkbox.checked = Boolean(selected);
        }
      });
    }
    updateSelectionToolbar();
  }

  function updateSelectionToolbar() {
    const count = state.selectedIds.size;
    const open = count > 0;
    // keeps the last number while it slides away, so it never says 0
    if (open) {
      selectionCountEl.textContent = `${count.toLocaleString()} selected`;
      updateSelectAllButton();
    }
    selectionToolbar.classList.toggle('is-open', open);
    selectionToolbar.inert = !open;
  }

  // "Select all" is for this page. Once it's selected, the button offers the rest
  function updateSelectAllButton() {
    const total = Math.max(0, Number(state.total) || 0);
    const pageSelected = isPageSelected();
    const done =
      state.allPagesSelected ||
      (pageSelected && (state.totalPages <= 1 || state.selectedIds.size >= total));
    selectAllBtn.classList.toggle('hidden', done);
    selectAllBtn.textContent = pageSelected
      ? `Select all ${total.toLocaleString()}`
      : 'Select all';
  }

  function getPageIds() {
    return state.latestCounters.map((counter) => counter.id);
  }

  function isPageSelected() {
    const ids = getPageIds().filter(canSelect);
    return ids.length > 0 && ids.every((id) => state.selectedIds.has(id));
  }

  /* -------------------------------------------------------------------------- */
  /* Select-all flow                                                            */
  /* -------------------------------------------------------------------------- */
  // The button in the bar
  async function handleSelectAll() {
    if (isPageSelected()) await selectAllPages();
    else selectPage();
  }

  // Shift + A
  function togglePageSelection() {
    if (!isPageSelected()) {
      selectPage();
      return;
    }
    state.allPagesSelected = false;
    getPageIds().forEach((id) => state.selectedIds.delete(id));
    refreshSelectionState();
  }

  function selectPage() {
    const ids = getPageIds();
    const allowedIds = ids.filter(canSelect);
    allowedIds.forEach((id) => state.selectedIds.add(id));
    refreshSelectionState();
    const skipped = ids.length - allowedIds.length;
    if (skipped) {
      showToast(`${countLabel(skipped)} skipped (no permission).`);
    }
  }

  // Only asks for the IDs, so it's quick no matter how many there are
  async function selectAllPages() {
    const params = getFilterParams().toString();
    selectAllBtn.setAttribute('aria-busy', 'true');
    try {
      const res = await authFetch(`/api/counters/ids?${params}`);
      await assertAuthorizedResponse(res);
      if (!res.ok) throw new Error('Failed to select counters');
      const { ids } = await res.json();
      // unselected or filtered while it was loading
      if (!state.selectedIds.size || params !== getFilterParams().toString())
        return;
      ids.forEach((id) => state.selectedIds.add(id));
      state.allPagesSelected = true;
      refreshSelectionState();
      const skipped = state.total - ids.length;
      if (skipped > 0) {
        showToast(`${countLabel(skipped)} skipped (no permission).`);
      }
    } catch (error) {
      await showAlert(normalizeAuthMessage(error, 'Failed to select counters'));
    } finally {
      selectAllBtn.removeAttribute('aria-busy');
    }
  }

  const actions = createSelectionActions({ ...deps, canSelect, clearSelection });

  return {
    // Selection state
    toggleSelection,
    clearSelection,
    refreshSelectionState,
    updateSelectionToolbar,
    handleSelectAll,
    togglePageSelection,

    // Bulk actions + JSON export
    ...actions
  };
}

export { createDashboardSelection };
