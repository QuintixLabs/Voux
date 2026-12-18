/*
  public/js/dashboard/features/tags/filters/filters.js

  Tag filter menu and filter list behavior.
*/

import { buildTagChip } from '../render/selectors.js';

function createTagFilterHelpers(deps) {
  const {
    // Shared state
    state,
    TAG_LIMIT,

    // Counter data
    refreshCounters,

    // Tag filter controls
    tagFilterControls,
    tagFilterButton,
    tagFilterMenu,
    tagFilterList,
    clearTagFilterBtn,

    // Tag count hints
    tagFilterCountHint,

    // Tag actions
    openTagEditDialog,
    confirmTagDeletion,
    handleTagContextMenu
  } = deps;

  let tagFilterMenuOpen = false;

  document
    .querySelector('#resetFilters')
    ?.addEventListener('click', () => resetAllFilters());
  // the dot is inside the checkbox's label, so clicking it would check the box
  document
    .querySelector('#ownerFilterWrap .ui-dot')
    ?.addEventListener('click', (event) => event.preventDefault());

/* -------------------------------------------------------------------------- */
/* Tag filter list                                                            */
/* -------------------------------------------------------------------------- */
function renderTagFilterList() {
  if (!tagFilterList) return;
  const scrollTop = tagFilterList.scrollTop;
  tagFilterList.innerHTML = '';
  if (!state.tags.length) {
    const empty = document.createElement('p');
    empty.className = 'ui-muted';
    empty.textContent = 'No tags yet.';
    tagFilterList.appendChild(empty);
    return;
  }
  state.tags.forEach((tag) => {
    const item = buildTagChip(tag, {
      checked: state.tagFilter.includes(tag.id),
      onChange: (checked) =>
        setTagFilter(
          checked
            ? [...state.tagFilter, tag.id]
            : state.tagFilter.filter((value) => value !== tag.id)
        ),
      onEdit: openTagEditDialog,
      onDelete: confirmTagDeletion
    });
    item.addEventListener('contextmenu', (event) =>
      handleTagContextMenu(event, tag)
    );
    tagFilterList.appendChild(item);
  });
  tagFilterList.scrollTop = scrollTop;
}

// Shows how many filters are on (sort, mode, tags and "my counters only")
function updateTagFilterButton() {
  if (tagFilterButton) {
    const count =
      state.tagFilter.length +
      (state.sort && state.sort !== 'newest' ? 1 : 0) +
      (state.modeFilter !== 'all' ? 1 : 0) +
      (state.ownerOnly && !state.ownerOnlyForced ? 1 : 0) +
      (state.activityRange !== '7d' ? 1 : 0);
    tagFilterButton.innerHTML = `Filter${count ? ` (${count})` : ''} <i class="icon" style="--icon:url('/assets/icons/ui/arrow-down.svg')" aria-hidden="true"></i>`;
    document
      .querySelector('#sortFilterTitle')
      ?.classList.toggle('is-changed', Boolean(state.sort && state.sort !== 'newest'));
    document
      .querySelector('#modeFilterTitle')
      ?.classList.toggle('is-changed', state.modeFilter !== 'all');
    document
      .querySelector('#tagFilterLabel')
      ?.classList.toggle('is-changed', state.tagFilter.length > 0);
    document
      .querySelector('#ownerFilterWrap')
      ?.classList.toggle('is-changed', Boolean(state.ownerOnly && !state.ownerOnlyForced));
    document
      .querySelector('#rangeLabel')
      ?.classList.toggle('is-changed', state.activityRange !== '7d');
    const reset = document.querySelector('#resetFilters');
    if (reset) reset.disabled = count === 0;
  }
  if (clearTagFilterBtn) {
    clearTagFilterBtn.disabled = state.tagFilter.length === 0;
  }
}

/* -------------------------------------------------------------------------- */
/* Filter menu                                                                */
/* -------------------------------------------------------------------------- */
function handleTagFilterToggle(event) {
  event?.preventDefault();
  event?.stopPropagation();
  toggleTagFilterMenu(!tagFilterMenuOpen);
}

function toggleTagFilterMenu(force) {
  if (!tagFilterMenu) return;
  const next = typeof force === 'boolean' ? force : !tagFilterMenuOpen;
  tagFilterMenuOpen = next;
  tagFilterMenu.classList.toggle('hidden', !next);
  tagFilterButton?.setAttribute('aria-expanded', next ? 'true' : 'false');
}

function closeTagFilterMenu() {
  toggleTagFilterMenu(false);
}

function handleDocumentClick(event) {
  if (!tagFilterMenuOpen) return;
  if (!tagFilterControls) return;
  if (
    event.target.closest('.pcr-app') ||
    event.target.closest('.pickr') ||
    event.target.closest('.modal') ||
    event.target.closest('.modal-overlay')
  ) {
    return;
  }

  if (!tagFilterControls.contains(event.target)) {
    closeTagFilterMenu();
  }
}

function handleGlobalKeydown(event) {
  if (event.key !== 'Escape' || !tagFilterMenuOpen) {
    return;
  }

  if (document.querySelector('.modal-overlay.modal-overlay--open')) {
    return;
  }
  closeTagFilterMenu();
  tagFilterButton?.focus();
}

// Puts sort, mode, tags and "my counters only" back to their defaults
function resetAllFilters() {
  const sortSelect = document.querySelector('#sortFilter');
  const modeSelect = document.querySelector('#modeFilter');
  const ownerToggle = document.querySelector('#ownerFilterToggle');
  state.sort = 'newest';
  state.modeFilter = 'all';
  state.tagFilter = [];
  if (sortSelect) sortSelect.value = 'newest';
  if (modeSelect) modeSelect.value = 'all';
  renderTagFilterList();
  // back to 7 days, the click saves it and redraws the stats
  document.querySelector('#activityRangeControls [data-range="7d"]')?.click();
  if (state.ownerOnly && !state.ownerOnlyForced && ownerToggle) {
    // turns it off, saves that and refreshes the list
    ownerToggle.click();
    return;
  }
  updateTagFilterButton();
  refreshCounters(1).catch((err) =>
    console.warn('Failed to refresh counters', err)
  );
}

function clearTagFilterSelection(event) {
  event?.preventDefault();
  if (!state.tagFilter.length) return;
  setTagFilter([]);
  closeTagFilterMenu();
}

/* -------------------------------------------------------------------------- */
/* Filter state                                                               */
/* -------------------------------------------------------------------------- */
function updateTagCounterHints() {
  const count = Math.max(
    0,
    Array.isArray(state.tags) ? state.tags.length : 0
  );

  if (tagFilterCountHint) {
    const text = `${count.toLocaleString()} / ${TAG_LIMIT.toLocaleString()}`;
    tagFilterCountHint.textContent = text;
  }
}

function setTagFilter(ids) {
  const normalized = Array.isArray(ids)
    ? ids
        .map((id) => String(id || '').trim())
        .filter(
          (id, index, arr) =>
            id &&
            arr.indexOf(id) === index &&
            state.tags.some((tag) => tag.id === id)
        )
    : [];
  const changed =
    normalized.length !== state.tagFilter.length ||
    normalized.some((id, idx) => id !== state.tagFilter[idx]);
  state.tagFilter = normalized;
  updateTagFilterButton();
  renderTagFilterList();
  updateTagCounterHints();
  if (changed) {
    refreshCounters(1).catch((err) =>
      console.warn('Failed to refresh counters', err)
    );
  }
}

  return {
    // Filter list
    renderTagFilterList,
    updateTagFilterButton,

    // Filter menu
    handleTagFilterToggle,
    closeTagFilterMenu,
    handleDocumentClick,
    handleGlobalKeydown,
    clearTagFilterSelection,

    // Filter state
    updateTagCounterHints,
    setTagFilter
  };
}

export { createTagFilterHelpers };
