/*
  public/js/dashboard/core/list/data.js

  Counter data fetch and response application helpers.
*/

import { extractTagIds } from '../../shared/helpers.js';

/* -------------------------------------------------------------------------- */
/* Data manager                                                               */
/* -------------------------------------------------------------------------- */
function createDashboardData(deps) {
  const {
    // State
    state,

    // Requests + auth
    authFetch,
    buildUnauthorizedError,

    // Counter rendering
    canPatchCounters,
    patchCounterRows,
    renderCounterList,

    // Pagination + totals
    updatePagination,
    updateCounterTotal,
    updateTagCounterHints,
    updateDeleteFilteredState,
    updateSelectionToolbar,

    // Dashboard shell
    adminControls,
    counterListEl
  } = deps;

  /* -------------------------------------------------------------------------- */
  /* Counter response apply                                                     */
  /* -------------------------------------------------------------------------- */
  let lastFilters = null;

  function applyCounterResponse(data, counters, options = {}) {
    const { silent = false } = options;
    // Searching or filtering unselects everything. Otherwise "Delete" could
    // remove counters that aren't in the list anymore
    const filters = getFilterParams().toString();
    if (lastFilters !== null && filters !== lastFilters) {
      state.selectedIds.clear();
      state.allPagesSelected = false;
    }
    lastFilters = filters;

    const selectionSnapshot = silent ? snapshotDashboardTextSelection() : null;
    let patched = false;
    
    if (silent && canPatchCounters(state.latestCounters, counters)) {
      patched = patchCounterRows(counters);
    }

    if (!patched) {
      renderCounterList(counters);
    }

    state.latestCounters = counters;
    counters.forEach((counter) => state.knownTags.set(counter.id, extractTagIds(counter.tags)));
    updateCounterCache(counters);
    state.page = data.pagination?.page || 1;
    state.totalPages = data.pagination?.totalPages || 1;
    state.total = data.pagination?.total || (data.counters?.length ?? 0);
    state.totalOverall =
      data.totals?.overall ?? state.totalOverall ?? state.total;

    updatePagination();
    updateCounterTotal();
    updateTagCounterHints();
    updateDeleteFilteredState();
    updateSelectionToolbar();
    adminControls?.classList.remove('hidden');
    adminControls?.classList.remove('is-loading');

    if (selectionSnapshot) {
      restoreDashboardTextSelection(selectionSnapshot);
    }
  }

  /* -------------------------------------------------------------------------- */
  /* Text selection snapshot/restore                                            */
  /* -------------------------------------------------------------------------- */
  function snapshotDashboardTextSelection() {
    const selection = window.getSelection?.();
    if (!isSelectionInsideCounterList(selection)) {
      return null;
    }
    const anchor = snapshotSelectionPosition(
      selection.anchorNode,
      selection.anchorOffset
    );
    const focus = snapshotSelectionPosition(
      selection.focusNode,
      selection.focusOffset
    );
    if (!anchor || !focus) {
      return null;
    }
    return {
      anchor,
      focus,
      backward: isSelectionBackward(selection)
    };
  }

  function restoreDashboardTextSelection(snapshot) {
    if (!snapshot) return;
    const selection = window.getSelection?.();
    if (!selection) return;
    try {
      const restored = restoreSelectionSnapshot(snapshot);
      if (!restored) return;
      applySelectionRange(selection, restored, snapshot.backward);
    } catch {
      // If DOM changed too much to restore, skip silently
    }
  }

  function snapshotSelectionPosition(node, offset) {
    if (!node || !counterListEl || !counterListEl.contains(node)) {
      return null;
    }
    const path = getNodePathFromCounterList(node);
    if (!path) return null;
    return { path, offset };
  }

  function restoreSelectionPosition(snapshot) {
    if (!snapshot || !counterListEl) {
      return null;
    }
    let node = resolveNodeFromPath(snapshot.path);
    if (!node) return null;
    const maxOffset =
      node.nodeType === Node.TEXT_NODE
        ? node.textContent
          ? node.textContent.length
          : 0
        : node.childNodes.length;
    const clampedOffset = Math.max(0, Math.min(snapshot.offset, maxOffset));
    return { node, offset: clampedOffset };
  }

  function isSelectionBackward(selection) {
    if (!selection?.anchorNode || !selection.focusNode) {
      return false;
    }
    if (selection.anchorNode === selection.focusNode) {
      return selection.anchorOffset > selection.focusOffset;
    }
    const position = selection.anchorNode.compareDocumentPosition(
      selection.focusNode
    );
    return Boolean(position & Node.DOCUMENT_POSITION_PRECEDING);
  }

  function isSelectionInsideCounterList(selection) {
    if (
      !selection ||
      selection.isCollapsed ||
      selection.rangeCount === 0 ||
      !counterListEl
    ) {
      return false;
    }
    const range = selection.getRangeAt(0);
    const container = range.commonAncestorContainer;
    const containerEl =
      container.nodeType === Node.ELEMENT_NODE
        ? container
        : container.parentElement;
    return Boolean(containerEl && counterListEl.contains(containerEl));
  }

  function restoreSelectionSnapshot(snapshot) {
    const anchor = restoreSelectionPosition(snapshot.anchor);
    const focus = restoreSelectionPosition(snapshot.focus);
    if (!anchor || !focus) {
      return null;
    }
    return { anchor, focus };
  }

  function applySelectionRange(selection, restored, backward) {
    const { anchor, focus } = restored;
    selection.removeAllRanges();
    if (typeof selection.setBaseAndExtent === 'function') {
      if (backward) {
        selection.setBaseAndExtent(
          focus.node,
          focus.offset,
          anchor.node,
          anchor.offset
        );
      } else {
        selection.setBaseAndExtent(
          anchor.node,
          anchor.offset,
          focus.node,
          focus.offset
        );
      }
      return;
    }
    const range = document.createRange();
    range.setStart(anchor.node, anchor.offset);
    range.setEnd(focus.node, focus.offset);
    selection.addRange(range);
  }

  function getNodePathFromCounterList(node) {
    const path = [];
    let current = node;
    while (current && current !== counterListEl) {
      const parent = current.parentNode;
      if (!parent) return null;
      const index = Array.prototype.indexOf.call(parent.childNodes, current);
      if (index < 0) return null;
      path.push(index);
      current = parent;
    }
    if (current !== counterListEl) return null;
    return path.reverse();
  }

  function resolveNodeFromPath(path) {
    if (!Array.isArray(path) || !counterListEl) return null;
    let node = counterListEl;
    for (let i = 0; i < path.length; i += 1) {
      const idx = path[i];
      if (!node?.childNodes || idx < 0 || idx >= node.childNodes.length) {
        return null;
      }
      node = node.childNodes[idx];
    }
    return node;
  }

  /* -------------------------------------------------------------------------- */
  /* Counter fetch + cache                                                      */
  /* -------------------------------------------------------------------------- */
  // What the list is narrowed down to: search, mode, tags and owner
  function getFilterParams() {
    const params = new URLSearchParams();

    if (state.searchQuery) {
      params.append('q', state.searchQuery);
    }

    if (state.modeFilter && state.modeFilter !== 'all') {
      params.append('mode', state.modeFilter);
    }

    // "Inactive only" is in the sort menu, but it filters
    if (state.sort === 'inactive') {
      params.append('inactive', '1');
    }

    if (state.tagFilter && state.tagFilter.length) {
      state.tagFilter.forEach((tagId) => {
        params.append('tags', tagId);
      });
    }

    if (state.ownerOnly && state.isAdmin) {
      params.append('owner', 'me');
    }
    return params;
  }

  async function fetchCounters(page) {
    const params = getFilterParams();
    params.append('page', String(page));
    params.append('pageSize', String(state.pageSize));
    if (state.sort && !['newest', 'inactive'].includes(state.sort)) {
      params.append('sort', state.sort);
    }

    const url = `/api/counters?${params.toString()}`;
    const res = await authFetch(url);
    if (res.status === 401 || res.status === 403) {
      const err = await res.json().catch(() => ({}));
      throw buildUnauthorizedError(err?.message || 'unauthorized');
    }

    if (res.status === 429) {
      const err = await res.json().catch(() => ({}));
      const rateError = new Error(
        err?.message || 'Too many attempts. Try again soon.'
      );

      rateError.retryAfterSeconds = err?.retryAfterSeconds;
      rateError.code = 'rate_limit';
      throw rateError;
    }
    if (!res.ok) {
      const generic = new Error('Failed to load counters');
      generic.code = 'network';
      throw generic;
    }
    return res.json();
  }

  function updateCounterCache(counters = []) {
    if (!state.counterCache) {
      state.counterCache = new Map();
    }
    counters.forEach((counter) => {
      if (counter?.id) {
        state.counterCache.set(counter.id, counter);
      }
    });
  }

  function canInsertCreatedCounter() {
    return (
      state.page === 1 &&
      !state.searchQuery &&
      state.modeFilter === 'all' &&
      state.sort === 'newest' &&
      (!state.tagFilter || state.tagFilter.length === 0)
    );
  }

  function prependCreatedCounter(counter) {
    if (!counter?.id || !canInsertCreatedCounter()) {
      return false;
    }

    const nextCounters = [
      counter,
      ...state.latestCounters.filter((entry) => entry?.id !== counter.id)
    ].slice(0, state.pageSize);

    renderCounterList(nextCounters);
    state.latestCounters = nextCounters;
    nextCounters.forEach((counter) => state.knownTags.set(counter.id, extractTagIds(counter.tags)));
    updateCounterCache([counter]);
    state.page = 1;
    state.total = Math.max(0, Number(state.total) || 0) + 1;
    state.totalOverall = Math.max(0, Number(state.totalOverall) || 0) + 1;
    state.totalPages = Math.max(
      1,
      Math.ceil(Math.max(state.total, 1) / state.pageSize)
    );
    
    updatePagination();
    updateCounterTotal();
    updateTagCounterHints();
    updateDeleteFilteredState();
    updateSelectionToolbar();
    adminControls?.classList.remove('hidden');
    adminControls?.classList.remove('is-loading');
    return true;
  }

  return {
    applyCounterResponse,
    fetchCounters,
    getFilterParams,
    updateCounterCache,
    canInsertCreatedCounter,
    prependCreatedCounter
  };
}

export { createDashboardData };
