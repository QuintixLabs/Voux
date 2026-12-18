/*
  public/js/dashboard/core/list/filters.js

  Search, filters, activity range, and pagination helpers.
*/

import { saveStatsRangePreference } from '../../shared/state.js';

/* -------------------------------------------------------------------------- */
/* Filters manager                                                            */
/* -------------------------------------------------------------------------- */
function createDashboardFilters(deps) {
  const {
    // State
    state,

    // Filter controls
    counterSearchInput,
    counterSearchClear,
    ownerFilterToggle,
    modeFilterSelect,
    sortFilterSelect,
    activityRangeControls,

    // Pagination controls
    paginationEl,
    pageInput,
    pageTotal,
    prevPageBtn,
    nextPageBtn,

    // Totals + persistence
    counterTotalValue,
    counterTotalBottom,
    moreWrap,
    deleteAllBtn,
    deleteFilteredBtn,
    saveOwnerFilterPreference,

    // Counter data
    refreshCounters,
    renderCounterList,
    updateDeleteFilteredState,
    updateTagFilterButton,
    togglePageSelection
  } = deps;

  let searchDebounce = null;

  /* -------------------------------------------------------------------------- */
  /* Search + owner filters                                                     */
  /* -------------------------------------------------------------------------- */
  function handleSearchInput() {
    if (!counterSearchInput) return;
    toggleSearchClear();

    const value = counterSearchInput.value.trim().slice(0, 80);
    clearTimeout(searchDebounce);
    searchDebounce = setTimeout(() => {

      if (value === state.searchQuery) return;
      state.searchQuery = value;

      if (state.user) {
        refreshCounters(1);
      }
    }, 250);
  }

  function handleSearchClear() {
    if (!counterSearchInput) return;
    counterSearchInput.value = '';
    toggleSearchClear();

    if (!state.searchQuery) return;
    state.searchQuery = '';

    if (state.user) {
      refreshCounters(1);
    }
  }

  function handleOwnerFilterToggle() {
    if (!state.isAdmin) return;
    state.ownerOnly = !state.ownerOnly;

    saveOwnerFilterPreference(state.ownerOnly);
    syncOwnerFilterToggle();
    updateTagFilterButton();
    if (state.user) {
      refreshCounters(1);
    }
  }

  function syncOwnerFilterToggle() {
    if (!ownerFilterToggle) return;
    ownerFilterToggle.checked = state.ownerOnly;
  }

  function handleModeFilterChange() {
    if (!modeFilterSelect) return;
    state.modeFilter = modeFilterSelect.value;
    updateDeleteFilteredState();
    updateTagFilterButton();
    if (state.user) {
      refreshCounters(1);
    }
  }

  function handleSortChange() {
    if (!sortFilterSelect) return;
    state.sort = sortFilterSelect.value || 'newest';
    updateTagFilterButton();
    if (state.user) {
      refreshCounters(1);
    }
  }

  function toggleSearchClear() {
    if (!counterSearchClear || !counterSearchInput) return;
    counterSearchClear.classList.toggle(
      'hidden',
      counterSearchInput.value.trim().length === 0
    );
  }

  /* -------------------------------------------------------------------------- */
  /* Activity range + totals                                                    */
  /* -------------------------------------------------------------------------- */
  function handleActivityRangeClick(event) {
    const button = event.target.closest('button[data-range]');
    if (!button) return;

    const range = button.dataset.range;
    if (!range || range === state.activityRange) return;
    state.activityRange = range;
    saveStatsRangePreference(range);
    updateActivityRangeButtons();
    updateTagFilterButton();
    renderCounterList(state.latestCounters);
  }

  function updateActivityRangeButtons() {
    if (!activityRangeControls) return;
    const buttons =
      activityRangeControls.querySelectorAll('button[data-range]');
    buttons.forEach((button) => {
      const isActive = button.dataset.range === state.activityRange;
      button.setAttribute('aria-pressed', isActive ? 'true' : 'false');
    });
  }

  function updatePagination() {
    if (!paginationEl || !pageInput || !prevPageBtn || !nextPageBtn)
      return;

    if (state.totalPages <= 1) {
      paginationEl.classList.add('hidden');
      return;
    }

    paginationEl.classList.remove('hidden');
    pageTotal.textContent = state.totalPages.toLocaleString();
    pageInput.maxLength = String(state.totalPages).length;
    // the list refreshes by itself, don't touch what someone is typing
    if (document.activeElement !== pageInput) resetPageInput();

    prevPageBtn.disabled = state.page <= 1;
    nextPageBtn.disabled = state.page >= state.totalPages;
  }

  function updateCounterTotal() {
    if (!counterTotalValue) return;
    const total = Math.max(0, Number(state.total) || 0);
    const text = total
      ? `${total.toLocaleString()} counter${total === 1 ? '' : 's'}`
      : '';
    counterTotalValue.textContent = text;
    counterTotalBottom.textContent = text;
    // nothing to page through when the list is empty
    counterTotalBottom.parentElement.classList.toggle('hidden', total === 0);
    // "..." stays while a search finds nothing, so "New counter" doesn't jump
    moreWrap.classList.toggle(
      'hidden',
      !Number(state.totalOverall) ||
        [deleteAllBtn, deleteFilteredBtn].every((button) =>
          button.classList.contains('hidden')
        )
    );
  }

  /* -------------------------------------------------------------------------- */
  /* Pagination controls                                                        */
  /* -------------------------------------------------------------------------- */
  function handlePaginationHotkeys(event) {
    const { activeElement } = document;
    if (activeElement) {
      const tag = activeElement.tagName;
      const type = (activeElement.getAttribute('type') || '').toLowerCase();
      const isTextInput =
        tag === 'TEXTAREA' ||
        (tag === 'INPUT' &&
          ['text', 'search', 'password', 'email', 'url', 'number'].includes(
            type
          ));
      if (isTextInput) return;
    }

    const keepScroll = () => {
      const top = window.scrollY;
      requestAnimationFrame(() =>
        window.scrollTo({ top, left: 0, behavior: 'auto' })
      );
    };

    if (event.key === 'ArrowLeft' && !prevPageBtn?.disabled) {
      event.preventDefault();
      handlePageNavigation(Math.max(1, state.page - 1), { skipScroll: true });
      keepScroll();
    }

    if (event.key === 'ArrowRight' && !nextPageBtn?.disabled) {
      event.preventDefault();
      handlePageNavigation(Math.min(state.totalPages, state.page + 1), {
        skipScroll: true
      });
      keepScroll();
    }
    
    if (event.shiftKey && (event.key === 'A' || event.key === 'a')) {
      event.preventDefault();
      togglePageSelection();
    }
  }

  /* -------------------------------------------------------------------------- */
  /* Page number                                                                */
  /* -------------------------------------------------------------------------- */
  function setPageInputWidth(digits) {
    pageInput.style.setProperty('--digits', Math.max(1, digits));
  }

  function resetPageInput() {
    pageInput.value = state.page;
    setPageInputWidth(pageInput.value.length);
  }

  function goToTypedPage() {
    const typed = Number(pageInput.value);
    const page = typed ? Math.min(typed, state.totalPages) : state.page;
    if (page === state.page) {
      resetPageInput();
      return;
    }
    pageInput.value = page;
    setPageInputWidth(pageInput.value.length);
    handlePageNavigation(page);
  }

  function bindPageInput() {
    if (!pageInput) return;
    pageInput.addEventListener('click', () => pageInput.select());
    pageInput.addEventListener('focus', () => pageInput.select());

    // Make room before the digit is there. Afterwards is too late, the browser
    // would scroll the number sideways and cut it off for a moment
    pageInput.addEventListener('beforeinput', (event) => {
      if (event.data && /\D/.test(event.data)) {
        event.preventDefault();
        return;
      }
      const { value, selectionStart, selectionEnd } = pageInput;
      const next =
        value.length -
        (selectionEnd - selectionStart) +
        (event.data?.length || 0);
      // no room for a digit that the limit won't let in
      setPageInputWidth(
        Math.max(value.length, Math.min(next, pageInput.maxLength))
      );
    });
    pageInput.addEventListener('input', () => {
      pageInput.value = pageInput.value.replace(/\D/g, '');
      setPageInputWidth(pageInput.value.length);
    });

    pageInput.addEventListener('keydown', (event) => {
      if (event.key === 'Enter') pageInput.blur();
      if (event.key === 'Escape') {
        resetPageInput();
        pageInput.blur();
      }
    });
    // Phones have no Enter on the number keyboard, so leaving it also counts
    pageInput.addEventListener('blur', (event) => {
      if (event.relatedTarget?.closest('#adminPagination')) resetPageInput();
      else goToTypedPage();
    });
  }

  async function handlePageNavigation(nextPage, options = {}) {
    try {
      await refreshCounters(nextPage);
      if (!options.skipScroll) {
        ensurePaginationInView();
      }
    } catch (error) {
      console.warn('Page change failed', error);
    }
  }

  function ensurePaginationInView() {
    if (!paginationEl) return;
    const rect = paginationEl.getBoundingClientRect();
    const inView = rect.top >= 0 && rect.bottom <= window.innerHeight;
    if (!inView) {
      paginationEl.scrollIntoView({ block: 'center', behavior: 'smooth' });
    }
  }

  return {
    // Search + owner filters
    handleSearchInput,
    handleSearchClear,
    handleOwnerFilterToggle,
    syncOwnerFilterToggle,
    handleModeFilterChange,
    handleSortChange,
    toggleSearchClear,

    // Activity range + totals
    handleActivityRangeClick,
    updateActivityRangeButtons,
    updatePagination,
    updateCounterTotal,

    // Pagination controls
    handlePaginationHotkeys,
    handlePageNavigation,
    bindPageInput
  };
}

export { createDashboardFilters };
