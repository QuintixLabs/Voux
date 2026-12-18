/*
  public/js/dashboard/core/startup/bootstrap.js

  Dashboard bootstrap helpers and startup wiring.
*/

import { formatDigitsInput } from '../../../utils/forms/numberInput.js';

/* -------------------------------------------------------------------------- */
/* Shared library helpers                                                     */
/* -------------------------------------------------------------------------- */
function ensurePickrLoaded() {
  if (window.Pickr && typeof window.Pickr.create === 'function') {
    return Promise.resolve(window.Pickr);
  }
  return Promise.reject(new Error('Pickr not loaded'));
}

/* -------------------------------------------------------------------------- */
/* Shared bootstrap helpers                                                   */
/* -------------------------------------------------------------------------- */
function createDashboardBootstrapHelpers(deps) {
  const {
    // State
    state,
    START_VALUE_DIGIT_LIMIT,

    // Requests + auth
    authFetch,
    buildUnauthorizedError,
    buildForbiddenError,
    assertAuthorizedResponseUi,
    setUserSession
  } = deps;

  async function ensureSessionForAction() {
    const res = await authFetch('/api/session', { cache: 'no-store' });
    if (res.status === 401) {
      await setUserSession(null);
      throw buildUnauthorizedError();
    }
    if (res.status === 403) {
      throw buildForbiddenError();
    }
  }

  async function assertAuthorizedResponse(res) {
    await assertAuthorizedResponseUi(res, () => {
      setUserSession(null);
    });
  }

  function canDangerOnCounter(counter) {
    if (!state.isAdmin) return true;
    if (state.user?.adminPermissions?.danger === true) return true;
    return Boolean(counter?.ownerId && counter.ownerId === state.user?.id);
  }

  function readStartValue(input) {
    if (!input) return '0';
    const digits = (input.value || '')
      .replace(/[^\d]/g, '')
      .slice(0, START_VALUE_DIGIT_LIMIT);
    return digits || '0';
  }

  return {
    ensureSessionForAction,
    assertAuthorizedResponse,
    canDangerOnCounter,
    readStartValue
  };
}

/* -------------------------------------------------------------------------- */
/* Dashboard startup wiring                                                   */
/* -------------------------------------------------------------------------- */
function initDashboardBootstrap(deps) {
  const {
    state,
    START_VALUE_DIGIT_LIMIT,

    // Login controls
    hasSessionHint,
    revealLoginCard,

    // Counter creation controls
    createForm,
    createStartInput,
    createTagPicker,
    createTagManageBtn,
    handleCreateCounter,

    // Counter filters + pagination
    prevPageBtn,
    nextPageBtn,
    modeFilterSelect,
    sortFilterSelect,
    ownerFilterToggle,
    adminCooldownSelect,
    counterSearchInput,
    counterSearchClear,
    activityRangeControls,
    handlePageNavigation,
    handleModeFilterChange,
    handleSortChange,
    handleOwnerFilterToggle,
    refreshAdminModeControls,
    handleSearchInput,
    handleSearchClear,
    handleActivityRangeClick,
    handlePaginationHotkeys,
    toggleSearchClear,
    updateDeleteFilteredState,
    updateActivityRangeButtons,

    // Bulk counter actions
    bindPageInput,
    moreButton,
    moreMenu,
    deleteAllBtn,
    deleteFilteredBtn,
    selectAllBtn,
    downloadSelectedBtn,
    addTagsSelectedBtn,
    deleteSelectedBtn,
    clearSelectionBtn,
    handleDeleteAll,
    handleDeleteFiltered,
    handleSelectAll,
    handleDownloadSelected,
    handleAddTagsSelected,
    handleDeleteSelected,
    clearSelection,

    // Tag filter controls
    tagFilterButton,
    clearTagFilterBtn,
    tagFilterCreateBtn,
    handleTagFilterToggle,
    clearTagFilterSelection,
    handleTagCreate,
    registerTagSelector,
    renderTagFilterList,
    updateTagFilterButton,
    updateTagCounterHints,

    // Global dashboard handlers
    handleDocumentClick,
    handleGlobalKeydown,
    fetchConfig,
    checkSession
  } = deps;

  // digits only, shown with commas like 999,999
  function limitStartValueInput(input) {
    formatDigitsInput(input, START_VALUE_DIGIT_LIMIT);
  }

  function init() {
    if (deleteAllBtn) deleteAllBtn.disabled = true;

    // Login wiring

    // Pagination controls
    prevPageBtn?.addEventListener('click', () => {
      if (state.page > 1) {
        handlePageNavigation(state.page - 1);
      }
    });
    nextPageBtn?.addEventListener('click', () => {
      if (state.page < state.totalPages) {
        handlePageNavigation(state.page + 1);
      }
    });
    window.addEventListener('keydown', handlePaginationHotkeys);
    bindPageInput();

    // Counter creation controls
    createForm?.addEventListener('submit', handleCreateCounter);
    limitStartValueInput(createStartInput);

    // Counter filters.
    modeFilterSelect?.addEventListener('change', handleModeFilterChange);
    sortFilterSelect?.addEventListener('change', handleSortChange);
    ownerFilterToggle?.addEventListener('click', handleOwnerFilterToggle);
    adminCooldownSelect?.addEventListener('change', refreshAdminModeControls);
    counterSearchInput?.addEventListener('input', handleSearchInput);
    counterSearchInput?.addEventListener('search', handleSearchInput);
    counterSearchClear?.addEventListener('click', handleSearchClear);
    activityRangeControls?.addEventListener('click', handleActivityRangeClick);

    // "..." menu next to New counter
    const toggleMoreMenu = (open) => {
      moreMenu.classList.toggle('hidden', !open);
      moreButton.setAttribute('aria-expanded', String(open));
    };
    moreButton?.addEventListener('click', () =>
      toggleMoreMenu(moreMenu.classList.contains('hidden'))
    );
    // Before the button's own click, so the popup gives the focus back to "..."
    moreMenu?.addEventListener(
      'click',
      () => {
        toggleMoreMenu(false);
        moreButton.focus();
      },
      true
    );
    document.addEventListener('click', (event) => {
      if (!event.target.closest('#moreWrap')) toggleMoreMenu(false);
    });
    document.addEventListener('keydown', (event) => {
      if (event.key !== 'Escape' || moreMenu.classList.contains('hidden'))
        return;
      toggleMoreMenu(false);
      moreButton.focus();
    });

    // Bulk actions
    deleteAllBtn?.addEventListener('click', handleDeleteAll);
    deleteFilteredBtn?.addEventListener('click', handleDeleteFiltered);
    selectAllBtn?.addEventListener('click', handleSelectAll);
    downloadSelectedBtn?.addEventListener('click', handleDownloadSelected);
    addTagsSelectedBtn?.addEventListener('click', handleAddTagsSelected);
    deleteSelectedBtn?.addEventListener('click', handleDeleteSelected);
    clearSelectionBtn?.addEventListener('click', () => clearSelection());

    // Tag controls
    tagFilterButton?.addEventListener('click', handleTagFilterToggle);
    clearTagFilterBtn?.addEventListener('click', clearTagFilterSelection);
    tagFilterCreateBtn?.addEventListener('click', (event) => {
      event.stopPropagation();
      handleTagCreate('filter');
    });
    createTagManageBtn?.addEventListener('click', () =>
      handleTagCreate('create')
    );
    if (createTagPicker) {
      registerTagSelector(createTagPicker, {
        getSelected: () => state.createTags.slice(),
        setSelected: (next) => {
          state.createTags = next;
        },
        emptyMessage: 'No tags yet.'
      });
    }
    renderTagFilterList();
    updateTagFilterButton();
    updateTagCounterHints();

    // Global document handlers
    document.addEventListener('click', handleDocumentClick);
    document.addEventListener('keydown', handleGlobalKeydown);
    const closeCopyMenus = () => {
      document
        .querySelectorAll('.counter-copy__menu.is-open')
        .forEach((menu) => {
          menu.classList.remove('is-open');
        });
    };
    document.addEventListener('click', closeCopyMenus);
    document.addEventListener('keydown', (event) => {
      if (event.key === 'Escape') closeCopyMenus();
    });
    // Esc unselects everything, unless it has something else to close first.
    // Runs before the other Esc handlers, so it still sees what is open
    window.addEventListener(
      'keydown',
      (event) => {
        if (event.key !== 'Escape' || event.repeat || !state.selectedIds.size)
          return;
        const somethingIsOpen = document.querySelector(
          '.modal-overlay--open, .account-menu--open, .counter-copy__menu.is-open, #tagFilterMenu:not(.hidden), #moreMenu:not(.hidden), .ui-select[aria-expanded="true"], .pcr-app.visible'
        );
        const field = document.activeElement;
        const isTyping =
          field?.id === 'pageInput' ||
          (field?.matches('textarea, input:not([type="checkbox"])') &&
            field.value);
        if (somethingIsOpen || isTyping) return;
        clearSelection();
      },
      true
    );
    window.addEventListener('pageshow', (event) => {
      if (event.persisted && hasSessionHint()) {
        checkSession();
      }
    });

    // Initial UI state
    toggleSearchClear();
    updateDeleteFilteredState();
    updateActivityRangeButtons();

    // Session bootstrap
    if (!hasSessionHint()) {
      revealLoginCard();
    }
    fetchConfig()
      .then(() => {
        checkSession();
      })
      .catch((err) => {
        console.warn('Admin init failed', err);
        revealLoginCard();
      });
  }

  return init();
}

export {
  ensurePickrLoaded,
  createDashboardBootstrapHelpers,
  initDashboardBootstrap
};
