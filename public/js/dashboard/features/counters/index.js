/*
  public/js/dashboard/features/counters/index.js

  Renders the list, wires row helpers together, and handles row patching.
*/

import {
  applyNoteMarkdown,
  attachNoteMarkdownPasteBehavior
} from '../../../utils/content/markdown.js';
import { createCounterRowPatcher } from './updates/patch.js';
import { createCounterRowHelpers } from './render/row.js';
import { createCounterMetaHelpers } from './render/meta.js';
import { createCounterEditHandlers } from './actions/edit.js';
import { fitTagBadges } from '../tags/render/selectors.js';

/* -------------------------------------------------------------------------- */
/* Counters manager                                                           */
/* -------------------------------------------------------------------------- */
function createDashboardCounters(deps) {
  const {
    // State
    state,
    counterListEl,
    START_VALUE_DIGIT_LIMIT,

    // Counter formatting
    truncateQuery,
    formatNumber,
    formatLastHit,
    extractTagIds,
    buildTagBadges,

    // Counter actions
    canDangerOnCounter,
    toggleSelection,
    copyEmbedSnippet,
    handleTagCreate,
    registerTagSelector,
    refreshTagSelectorEntry,
    changeEditPanelCount,

    // Feedback + auth
    showAlert,
    showToast,
    normalizeAuthMessage,
    updateCounterMetadataRequest,

    // Counter data
    refreshCounters,
    handleDownloadSingle,
    removeCounter,
    updateSelectionToolbar,

    // Activity stats
    getRangeLabel,
    getRangeValue,

    // Cleanup
    cleanupTagSelectors
  } = deps;

  const {
    // Meta builders
    getCounterTitle,
    getRangeText,
    getModeMarkup,
    getLastHitText,
    isInactive,
    buildCounterTop,
    buildCounterBottom,
    buildNote,

    // Activity
    buildActivityBlock,
    updateActivityBlockData
  } = createCounterMetaHelpers({
    // Counter formatting
    formatNumber,
    formatLastHit,
    getRangeLabel,
    getRangeValue,

    // Counter UI helpers
    applyNoteMarkdown,

    // Shared state
    state
  });

  const { createCounterRowElement } = createCounterRowHelpers({
    // Shared state
    state,

    // Counter actions
    copyEmbedSnippet,
    handleDownloadSingle,
    removeCounter,
    canDangerOnCounter,
    toggleSelection,

    // Meta builders
    buildCounterTop,
    buildCounterBottom,
    buildTagBadges,
    buildNote,
    buildActivityBlock
  });

  const { attachCounterEditBehavior } = createCounterEditHandlers({
    // Shared state
    state,

    // Input helpers
    START_VALUE_DIGIT_LIMIT,
    attachNoteMarkdownPasteBehavior,

    // Tag helpers
    extractTagIds,
    handleTagCreate,
    registerTagSelector,
    refreshTagSelectorEntry,

    // Edit UI state
    changeEditPanelCount,

    // Requests + feedback
    updateCounterMetadataRequest,
    showAlert,
    showToast,
    normalizeAuthMessage,

    // Counter refresh
    refreshCounters
  });

/* -------------------------------------------------------------------------- */
/* Row render pipeline                                                        */
/* -------------------------------------------------------------------------- */
function renderCounterList(counters = state.latestCounters) {
  if (!counterListEl) return;
  cleanupTagSelectors();

  const list = Array.isArray(counters) ? counters : [];
  counterListEl.innerHTML = '';

  if (!list.length) {
    const empty = document.createElement('p');
    empty.className = 'counter-empty';
    empty.textContent = state.searchQuery
      ? `No counters match "${truncateQuery(state.searchQuery)}".`
      : state.tagFilter.length ||
          state.modeFilter !== 'all' ||
          state.inactiveOnly
        ? 'No counters match the current filters.'
        : 'No counters yet.';
    counterListEl.appendChild(empty);
    return;
  }

  const fragment = document.createDocumentFragment();
  list.forEach((counter) => {
    const rowEntry = createCounterRowElement(counter);
    attachCounterEditBehavior(counter, rowEntry);
    fragment.appendChild(rowEntry.row);
  });
  counterListEl.appendChild(fragment);
  fitAllTags();
  updateSelectionToolbar();
}

function fitAllTags() {
  counterListEl.querySelectorAll('.counter-tags').forEach(fitTagBadges);
}

// How many tags fit depends on the width of the list. This empty line has the
// same width, but never a height, so hiding tags doesn't trigger it again. That
// way it can run before the browser paints, and you never see too many tags
if (counterListEl) {
  const ruler = document.createElement('div');
  counterListEl.before(ruler);
  new ResizeObserver(fitAllTags).observe(ruler);
  // the first time, the font may arrive after the list
  document.fonts?.ready.then(fitAllTags);
}

const { canPatchCounters, patchCounterRows } = createCounterRowPatcher({
  // Shared state
  counterListEl,

  // Counter formatting
  formatNumber,

  // Counter UI helpers
  buildTagBadges,
  applyNoteMarkdown,

  // Meta builders
  getCounterTitle,
  getRangeText,
  getModeMarkup,
  getLastHitText,
  isInactive,
  buildNote,
  buildActivityBlock,
  updateActivityBlockData
});

return {
  // List rendering
  renderCounterList,

  // Row patching
  canPatchCounters,
  patchCounterRows
};
}

export { createDashboardCounters };
