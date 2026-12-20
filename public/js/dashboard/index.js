/*
  public/js/dashboard/index.js

  Starts the dashboard.
*/

/* -------------------------------------------------------------------------- */
/* Imports                                                                    */
/* -------------------------------------------------------------------------- */
import { attachNoteMarkdownPasteBehavior } from '../utils/content/markdown.js';
import {
  // Formatting helpers
  formatNumber,
  formatLastHit,
  truncateQuery,
  slugifyFilename,

  // Counter helpers
  extractTagIds
} from './shared/helpers.js';

import {
  // Alert + confirm helpers
  showAlert,
  showConfirm,
  showConfirmWithInput,

  // Toast helpers
  showToast,
  showActionToast,

  // Auth UI helpers
  normalizeAuthMessage,
  buildUnauthorizedError,
  buildForbiddenError,
  assertAuthorizedResponse as assertAuthorizedResponseUi
} from './shared/ui.js';

import {
  // Session + auth requests
  authFetch,
  fetchRuntimeConfig,
  fetchSession
} from './shared/api.js';

import {
  // Dashboard UI
  dashboardCard,

  // Selection UI
  selectionToolbar,
  selectionCountEl,
  selectAllBtn,
  downloadSelectedBtn,
  addTagsSelectedBtn,
  deleteSelectedBtn,
  clearSelectionBtn,

  // Counter list UI
  adminControls,
  counterListEl,
  moreWrap,
  moreButton,
  moreMenu,
  deleteAllBtn,
  deleteFilteredBtn,
  paginationEl,
  prevPageBtn,
  nextPageBtn,
  pageInput,
  pageTotal,
  counterTotalValue,
  counterTotalBottom,

  // Counter filter UI
  counterSearchInput,
  counterSearchClear,
  modeFilterSelect,
  sortFilterSelect,
  activityRangeControls,
  ownerFilterWrap,
  ownerFilterToggle,
  adminCooldownSelect,

  // Counter creation UI
  createForm,
  createLabelInput,
  createNoteInput,
  createStartInput,
  createCard,
  createTagPicker,
  createTagManageBtn,

  // Tag filter UI
  tagFilterControls,
  tagFilterButton,
  tagFilterMenu,
  tagFilterList,
  clearTagFilterBtn,
  tagFilterCreateBtn,
  tagFilterCountHint,

  // Shared UI helpers
  themeHelper
} from './shared/dom.js';

import {
  // Shared state
  state,
  tagSelectorRegistry,

  // Limits + labels
  RANGE_LABELS,
  TAG_LIMIT,
  START_VALUE_DIGIT_LIMIT,

  // Preference helpers
  loadOwnerFilterPreference,
  hasSessionHint,
  saveOwnerFilterPreference
} from './shared/state.js';

// Dashboard feature modules
import { buildTagBadges } from './features/tags/render/selectors.js';
import { createDashboardTagManager } from './features/tags/index.js';
import { createDashboardSelection } from './features/selection/select.js';
import { createDashboardActions } from './features/actions/index.js';
import { createDashboardCounters } from './features/counters/index.js';
import { createDashboardAdminUi } from './features/admin/admin-ui.js';

// Dashboard core modules
import { createDashboardSession } from './core/startup/session.js';
import { createDashboardFilters } from './core/list/filters.js';
import { createDashboardData } from './core/list/data.js';
import { createDashboardRender } from './core/list/render.js';
import {
  ensurePickrLoaded,
  createDashboardBootstrapHelpers,
  initDashboardBootstrap
} from './core/startup/bootstrap.js';

function setSessionEventUser(user) {
  document.dispatchEvent(
    new CustomEvent('voux:session-updated', { detail: { user } })
  );
}

/* -------------------------------------------------------------------------- */
/* Shared bootstrap helpers                                                   */
/* -------------------------------------------------------------------------- */
const bootstrapHelpers = createDashboardBootstrapHelpers({
  // Shared state
  state,

  // Counter form limits
  START_VALUE_DIGIT_LIMIT,

  // Request and auth helpers
  authFetch,
  buildUnauthorizedError,
  buildForbiddenError,
  assertAuthorizedResponseUi,
  setUserSession: (...args) => setUserSession(...args)
});

const {
  // Session and auth
  ensureSessionForAction,
  assertAuthorizedResponse,

  // Counter permissions
  canDangerOnCounter,

  // Counter form helpers
  readStartValue
} = bootstrapHelpers;

attachNoteMarkdownPasteBehavior(createNoteInput);

/* -------------------------------------------------------------------------- */
/* Render manager                                                             */
/* -------------------------------------------------------------------------- */
const renderManager = createDashboardRender({
  // Shared state
  state,

  // Range labels
  RANGE_LABELS,

  // Request and auth helpers
  authFetch,
  assertAuthorizedResponse,

  // UI helpers
  showToast,
  getCounterDataOps: () => ({
    fetchCounters,
    applyCounterResponse
  })
});

const {
  // Range stats
  getRangeStatLabel,
  getRangeStatValue,

  // Counter rendering
  refreshCounters,
  updateCounterMetadataRequest,

  // Embed actions
  copyEmbedSnippet,

  // Render state
  cancelAutoRefresh,
  changeEditPanelCount,

  // Mode controls
  applyAllowedModesToSelect,
  getFirstAllowedMode,
  isModeAllowed
} = renderManager;

/* -------------------------------------------------------------------------- */
/* Tag manager                                                               */
/* -------------------------------------------------------------------------- */
const tagManager = createDashboardTagManager({
  state,
  TAG_LIMIT,
  tagSelectorRegistry,

  // Tag requests
  authFetch,
  assertAuthorizedResponse,
  refreshCounters,
  ensurePickrLoaded,

  // Tag feedback
  showAlert,
  showToast,
  normalizeAuthMessage,
  showConfirm,

  // Tag UI
  tagFilterControls,
  tagFilterButton,
  tagFilterMenu,
  tagFilterList,
  clearTagFilterBtn,
  tagFilterCountHint
});

const {
  // Tag filter UI
  fetchTags,
  renderTagFilterList,
  updateTagFilterButton,
  handleTagFilterToggle,
  closeTagFilterMenu,
  handleDocumentClick,
  handleGlobalKeydown,
  clearTagFilterSelection,
  updateTagCounterHints,

  // Tag CRUD
  handleTagCreate,

  // Tag selector registry
  registerTagSelector,
  refreshTagSelectorEntry,
  refreshTagSelectors,
  cleanupTagSelectors,

  // Tag dialogs
  openBulkTagDialog
} = tagManager;

/* -------------------------------------------------------------------------- */
/* Admin UI manager                                                          */
/* -------------------------------------------------------------------------- */
const adminUiManager = createDashboardAdminUi({
  state,

  // Filter controls
  modeFilterSelect,
  sortFilterSelect,
  ownerFilterWrap,
  adminCooldownSelect,

  // Danger controls
  deleteFilteredBtn,
  deleteAllBtn,
  deleteSelectedBtn,

  // Tag controls
  tagFilterCreateBtn,
  createTagManageBtn,

  // Create UI
  createCard,

  // Shared helpers
  saveOwnerFilterPreference,
  applyAllowedModesToSelect
});

const {
  syncOwnerFilterToggle,
  updateCreateCardVisibility,
  updateDeleteFilteredState,
  updateAdminVisibility,
  refreshAdminModeControls
} = adminUiManager;

/* -------------------------------------------------------------------------- */
/* Session manager                                                           */
/* -------------------------------------------------------------------------- */
const sessionManager = createDashboardSession({
  state,
  hasSessionHint,

  // Session requests
  fetchRuntimeConfig,
  fetchSession,
  setSessionEventUser,

  // Session persistence
  loadOwnerFilterPreference,
  saveOwnerFilterPreference,
  cancelAutoRefresh,

  // Login UI
  themeHelper,
  dashboardCard,

  // Dashboard shell
  adminControls,
  paginationEl,
  deleteAllBtn,

  // Tag state sync
  renderTagFilterList,
  updateTagFilterButton,
  refreshTagSelectors,
  closeTagFilterMenu,
  fetchTags,

  // Dashboard state sync
  syncOwnerFilterToggle,
  refreshCounters,
  updateAdminVisibility,
  updateCreateCardVisibility,
  refreshAdminModeControls,
  updateDeleteFilteredState
});

const {
  fetchConfig,
  checkSession,
  setUserSession,
  revealLoginCard
} = sessionManager;

/* -------------------------------------------------------------------------- */
/* Selection manager                                                         */
/* -------------------------------------------------------------------------- */
const selectionManager = createDashboardSelection({
  state,

  // Selection UI
  counterListEl,
  selectionToolbar,
  selectionCountEl,
  selectAllBtn,
  deleteSelectedBtn,
  downloadSelectedBtn,
  addTagsSelectedBtn,

  // Access + requests
  canDangerOnCounter,
  authFetch,
  assertAuthorizedResponse,
  refreshCounters,
  getFilterParams: () => getFilterParams(),

  // Selection actions
  openBulkTagDialog,
  slugifyFilename,

  // Selection feedback
  showAlert,
  showConfirm,
  showConfirmWithInput,
  showToast,
  showActionToast,
  normalizeAuthMessage
});

const {
  // Selecting
  toggleSelection,
  clearSelection,
  updateSelectionToolbar,
  handleSelectAll,
  togglePageSelection,

  // Actions
  handleDownloadSelected,
  handleAddTagsSelected,
  handleDownloadSingle,
  handleDeleteSelected
} = selectionManager;

/* -------------------------------------------------------------------------- */
/* Actions manager                                                           */
/* -------------------------------------------------------------------------- */
const actionsManager = createDashboardActions({
  state,

  // Requests + auth
  authFetch,
  assertAuthorizedResponse,
  ensureSessionForAction,
  refreshCounters,
  canInsertCreatedCounter: (...args) => canInsertCreatedCounter(...args),
  prependCreatedCounter: (...args) => prependCreatedCounter(...args),

  // Feedback
  showAlert,
  showConfirm,
  showConfirmWithInput,
  showToast,
  normalizeAuthMessage,

  // Selection sync
  clearSelection,
  updateSelectionToolbar,
  updateDeleteFilteredState,

  // Create counter controls
  readStartValue,
  createLabelInput,
  createNoteInput,
  createStartInput,
  adminCooldownSelect,
  isModeAllowed,
  getFirstAllowedMode,
  refreshTagSelectors,

  // Counter list UI
  deleteAllBtn,
  deleteFilteredBtn,
  counterListEl
});

const {
  handleDeleteAll,
  handleCreateCounter,
  removeCounter,
  handleDeleteFiltered
} = actionsManager;

/* -------------------------------------------------------------------------- */
/* Counters manager                                                          */
/* -------------------------------------------------------------------------- */
const countersManager = createDashboardCounters({
  state,
  counterListEl,
  START_VALUE_DIGIT_LIMIT,

  // Formatting helpers
  truncateQuery,
  formatNumber,
  formatLastHit,
  extractTagIds,

  // Tag helpers
  buildTagBadges,
  handleTagCreate,
  registerTagSelector,
  refreshTagSelectorEntry,
  cleanupTagSelectors,

  // Counter actions
  canDangerOnCounter,
  toggleSelection,
  copyEmbedSnippet,
  changeEditPanelCount,
  updateCounterMetadataRequest,
  refreshCounters,
  handleDownloadSingle,
  removeCounter,
  updateSelectionToolbar,

  // Counter feedback
  showAlert,
  showToast,
  normalizeAuthMessage,

  // Range
  getRangeLabel: getRangeStatLabel,
  getRangeValue: getRangeStatValue
});

const { renderCounterList, canPatchCounters, patchCounterRows } =
  countersManager;

/* -------------------------------------------------------------------------- */
/* Filters manager                                                           */
/* -------------------------------------------------------------------------- */
const filtersManager = createDashboardFilters({
  state,

  // Search + filter controls
  counterSearchInput,
  counterSearchClear,
  ownerFilterToggle,
  modeFilterSelect,
  sortFilterSelect,
  activityRangeControls,

  // Pagination UI
  paginationEl,
  pageInput,
  pageTotal,
  prevPageBtn,
  nextPageBtn,
  counterTotalValue,
  counterTotalBottom,
  moreWrap,
  deleteAllBtn,
  deleteFilteredBtn,

  // Filter state sync
  saveOwnerFilterPreference,
  refreshCounters,
  renderCounterList,
  updateDeleteFilteredState,
  updateTagFilterButton,
  togglePageSelection
});

const {
  // Search + filters
  handleSearchInput,
  handleSearchClear,
  toggleSearchClear,
  handleOwnerFilterToggle,
  handleModeFilterChange,
  handleSortChange,

  // Activity range
  handleActivityRangeClick,
  updateActivityRangeButtons,

  // Pagination
  updatePagination,
  updateCounterTotal,
  handlePaginationHotkeys,
  handlePageNavigation,
  bindPageInput
} = filtersManager;

/* -------------------------------------------------------------------------- */
/* Data manager                                                              */
/* -------------------------------------------------------------------------- */
const dataManager = createDashboardData({
  state,

  // Data requests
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
});

const {
  // Loading
  applyCounterResponse,
  fetchCounters,
  getFilterParams,

  // New counters
  canInsertCreatedCounter,
  prependCreatedCounter
} = dataManager;

// For plugins that add their own buttons to the dashboard
window.VouxDashboard = {
  getSelectedIds: () => [...state.selectedIds],
  clearSelection,
  refresh: () => refreshCounters(state.page)
};

/* -------------------------------------------------------------------------- */
/* Dashboard bootstrap                                                       */
/* -------------------------------------------------------------------------- */
document.addEventListener('DOMContentLoaded', () => {
  initDashboardBootstrap({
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
    registerTagSelector,
    handleTagCreate,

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

    bindPageInput,

    // Bulk actions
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
    renderTagFilterList,
    updateTagFilterButton,
    updateTagCounterHints,

    // Global dashboard handlers
    handleDocumentClick,
    handleGlobalKeydown,
    fetchConfig,
    checkSession
  });
});
