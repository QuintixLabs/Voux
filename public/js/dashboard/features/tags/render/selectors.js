/*
  public/js/dashboard/features/tags/render/selectors.js

  Tag UI helpers shared across dashboard sections.
*/

import {
  normalizeHexColor,
  getTagContrastColor
} from '../../../shared/helpers.js';

/* -------------------------------------------------------------------------- */
/* Tag helpers                                                                */
/* -------------------------------------------------------------------------- */
function applyTagStyles(element, color, options = {}) {
  if (!element) return;
  const normalized = normalizeHexColor(color) || '#4c6ef5';
  element.style.setProperty('--tag-color', normalized);
  const shouldApplyText = options.textContrast !== false;

  if (shouldApplyText) {
    element.style.setProperty(
      '--tag-text-color',
      getTagContrastColor(normalized)
    );
  } else {
    element.style.removeProperty('--tag-text-color');
  }
}

// Tag with a colored border
function buildTag(tag) {
  const el = document.createElement('span');
  el.className = 'ui-tag';
  applyTagStyles(el, tag.color, { textContrast: false });
  el.textContent = tag.name || tag.id || String(tag);
  return el;
}

// Tag that can be turned on and off, with a pencil to edit and an x to delete it
function buildTagChip(tag, { checked, onChange, onEdit, onDelete }) {
  const text = tag.name || tag.id;
  const chip = document.createElement('label');
  chip.className = 'ui-chip';
  applyTagStyles(chip, tag.color, { textContrast: false });
  const input = document.createElement('input');
  input.type = 'checkbox';
  input.checked = checked;
  input.setAttribute('aria-label', text);
  input.addEventListener('change', () => onChange(input.checked));
  const name = document.createElement('span');
  name.textContent = text;
  name.title = text;
  chip.append(
    input,
    name,
    buildChipButton(`Edit ${text}`, 'edit-2', () => onEdit(tag)),
    buildChipButton(`Delete ${text}`, 'close', () => onDelete(tag))
  );
  return chip;
}

function buildChipButton(label, icon, onClick) {
  const icons = {
    'edit-2': "url('/assets/icons/ui/edit-2.svg')",
    close: "url('/assets/icons/ui/close.svg')"
  };
  const button = document.createElement('button');
  button.type = 'button';
  button.setAttribute('aria-label', label);
  button.innerHTML = '<i class="icon" aria-hidden="true"></i>';
  button.firstChild.style.setProperty('--icon', icons[icon]);
  button.addEventListener('click', (event) => {
    // don't turn the tag on or off, and keep the filter menu open
    event.preventDefault();
    event.stopPropagation();
    onClick();
  });
  return button;
}

// Cards show two rows of tags. The rest is behind a "+5" button
const TAG_ROWS = 2;

function buildTagBadges(tags) {
  if (!Array.isArray(tags) || !tags.length) return null;
  const wrapper = document.createElement('div');
  wrapper.className = 'counter-tags';
  wrapper.dataset.key = getTagsKey(tags);

  tags.forEach((tag) => {
    if (tag) wrapper.appendChild(buildTag(tag));
  });

  const more = document.createElement('button');
  more.type = 'button';
  more.className = 'counter-tags__more hidden';
  more.addEventListener('click', () => {
    wrapper.classList.toggle('is-open');
    fitTagBadges(wrapper);
  });
  wrapper.appendChild(more);
  return wrapper;
}

// Changes when a tag is added, removed, renamed or gets another color
function getTagsKey(tags) {
  return JSON.stringify((tags || []).map((tag) => [tag?.name, tag?.color]));
}

// Hides the tags that don't fit. The wrapper has to be on the page already
function fitTagBadges(wrapper) {
  const more = wrapper.querySelector('.counter-tags__more');
  const tags = Array.from(wrapper.querySelectorAll('.ui-tag'));
  const countRows = () =>
    new Set(
      Array.from(wrapper.children)
        .filter((el) => el.offsetWidth)
        .map((el) => el.offsetTop)
    ).size;

  tags.forEach((tag) => tag.classList.remove('hidden'));
  more.classList.add('hidden');
  if (countRows() <= TAG_ROWS) return;

  const isOpen = wrapper.classList.contains('is-open');
  more.classList.remove('hidden');
  more.setAttribute('aria-expanded', String(isOpen));
  more.textContent = 'Show less';
  more.removeAttribute('aria-label');
  if (isOpen) return;

  let hiddenCount = 0;
  while (hiddenCount < tags.length - 1) {
    hiddenCount += 1;
    tags[tags.length - hiddenCount].classList.add('hidden');
    more.textContent = `+${hiddenCount}`;
    if (countRows() <= TAG_ROWS) break;
  }
  more.setAttribute('aria-label', `Show ${hiddenCount} more tags`);
}

function toggleTagSelection(selected, tagId) {
  const current = Array.isArray(selected) ? [...selected] : [];
  if (!tagId) return current;
  if (current.includes(tagId)) {
    return current.filter((id) => id !== tagId);
  }
  return [...current, tagId];
}

/* -------------------------------------------------------------------------- */
/* Tag selector registry                                                      */
/* -------------------------------------------------------------------------- */
function createTagSelectorHelpers(deps) {
  const {
    // Shared state
    state,
    tagSelectorRegistry,

    // Tag actions
    openTagEditDialog,
    confirmTagDeletion,
    handleTagContextMenu
  } = deps;

  function registerTagSelector(container, config = {}) {
    if (!container) return null;
    const entry = {
      container,
      getSelected: config.getSelected || (() => []),
      setSelected: config.setSelected || (() => {}),
      emptyMessage: config.emptyMessage || 'No tags yet.',
      // optional: which tags to show, and what to say when none of them are
      filter: config.filter || null,
      filteredEmptyMessage: config.filteredEmptyMessage || ''
    };
    entry.render = () => renderTagSelectorEntry(entry);
    tagSelectorRegistry.add(entry);
    renderTagSelectorEntry(entry);
    return entry;
  }

  function renderTagSelectorEntry(entry) {
    if (!entry || !entry.container) return;
    const container = entry.container;
    const scrollTop = container.querySelector('.ui-tag-box')?.scrollTop || 0;
    container.innerHTML = '';

    if (!state.tags.length) {
      const empty = document.createElement('p');
      empty.className = 'ui-muted';
      empty.textContent = entry.emptyMessage || 'No tags yet.';
      container.appendChild(empty);
      return;
    }

    const shown = entry.filter ? state.tags.filter(entry.filter) : state.tags;
    if (!shown.length) {
      const empty = document.createElement('p');
      empty.className = 'ui-muted';
      empty.textContent = entry.filteredEmptyMessage || entry.emptyMessage;
      container.appendChild(empty);
      return;
    }

    const list = document.createElement('div');
    list.className = 'ui-tag-box';
    const selected = entry.getSelected ? entry.getSelected() : [];
    shown.forEach((tag) => {
      const option = buildTagChip(tag, {
        checked: Array.isArray(selected) && selected.includes(tag.id),
        onChange: () =>
          entry.setSelected?.(toggleTagSelection(entry.getSelected(), tag.id)),
        onEdit: openTagEditDialog,
        onDelete: confirmTagDeletion
      });
      option.addEventListener('contextmenu', (event) =>
        handleTagContextMenu(event, tag)
      );
      list.appendChild(option);
    });
    container.appendChild(list);
    list.scrollTop = scrollTop;
  }

  function refreshTagSelectorEntry(entry) {
    if (!entry || !entry.container) return;
    if (!entry.container.isConnected) {
      tagSelectorRegistry.delete(entry);
      return;
    }
    renderTagSelectorEntry(entry);
  }

  function refreshTagSelectors() {
    cleanupTagSelectors();
    tagSelectorRegistry.forEach((entry) => {
      renderTagSelectorEntry(entry);
    });
  }

  function cleanupTagSelectors() {
    tagSelectorRegistry.forEach((entry) => {
      if (!entry.container || !entry.container.isConnected) {
        tagSelectorRegistry.delete(entry);
      }
    });
  }

  return {
    registerTagSelector,
    refreshTagSelectorEntry,
    refreshTagSelectors,
    cleanupTagSelectors
  };
}

export {
  // Tag badges
  buildTagChip,
  buildTagBadges,
  fitTagBadges,
  getTagsKey,

  // Tag picker
  createTagSelectorHelpers
};
