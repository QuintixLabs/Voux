/*
  public/js/dashboard/features/counters/actions/edit.js

  This file opens the edit window, fills the form, and saves updates.
*/

import { openModal, bindModal } from '../../../shared/ui.js';
import {
  formatDigits,
  formatDigitsInput
} from '../../../../utils/forms/numberInput.js';
import {
  // Popup
  editModal,
  editForm,
  editSaveBtn,

  // Fields
  editLabelInput,
  editValueInput,
  editNoteInput,

  // Tags
  editTagPicker,
  editTagCreateBtn,
  editTagDisabledHint
} from '../../../shared/dom.js';

function createCounterEditHandlers(deps) {
  const {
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
  } = deps;

  let activeCounter = null;
  let selectedTags = [];

  /* -------------------------------------------------------------------------- */
  /* Form wiring (one window is shared by every counter)                        */
  /* -------------------------------------------------------------------------- */
  const tagSelector = registerTagSelector(editTagPicker, {
    getSelected: () => selectedTags.slice(),
    setSelected: (next) => {
      selectedTags = next;
    },
    emptyMessage: 'No tags yet.'
  });

  attachNoteMarkdownPasteBehavior(editNoteInput);

  const closeEdit = bindModal(editModal, () => {
    if (!activeCounter) return;
    activeCounter = null;
    changeEditPanelCount(-1);
  });

  formatDigitsInput(editValueInput, START_VALUE_DIGIT_LIMIT);

  editNoteInput?.addEventListener('keydown', (event) => {
    if (event.key === 'Enter' && !event.shiftKey) {
      event.preventDefault();
      editForm.requestSubmit();
    }
  });

  editTagCreateBtn?.addEventListener('click', () => handleTagCreate('edit'));
  editForm?.addEventListener('submit', submitEdit);

  function readDigits(value) {
    return String(value || '')
      .replace(/[^\d]/g, '')
      .slice(0, START_VALUE_DIGIT_LIMIT);
  }

  /* -------------------------------------------------------------------------- */
  /* Open + save                                                                */
  /* -------------------------------------------------------------------------- */
  function openEdit(counterId, fallback) {
    // the list refreshes on its own, so always start from the latest data
    const counter = state.counterCache?.get(counterId) || fallback;
    const canEditTags = counter.canEditTags !== false;
    activeCounter = { id: counter.id, canEditTags };

    editLabelInput.value = counter.label || '';
    editValueInput.value = formatDigits(counter.value, START_VALUE_DIGIT_LIMIT);
    editNoteInput.value = counter.note || '';

    selectedTags = extractTagIds(counter.tags);
    refreshTagSelectorEntry(tagSelector);
    editTagPicker.classList.toggle('hidden', !canEditTags);
    editTagCreateBtn.classList.toggle('hidden', !canEditTags);
    editTagDisabledHint.classList.toggle('hidden', canEditTags);
    editTagDisabledHint.textContent = canEditTags
      ? ''
      : `Tags are disabled because this counter is owned by ${counter.ownerUsername || 'someone else'}.`;

    changeEditPanelCount(1);
    openModal(editModal, editLabelInput);
  }

  async function submitEdit(event) {
    event.preventDefault();
    if (!activeCounter) return;
    const { id, canEditTags } = activeCounter;

    const payload = {
      label: editLabelInput.value.trim(),
      value: readDigits(editValueInput.value) || '0',
      note: editNoteInput.value.trim()
    };
    if (canEditTags) {
      payload.tags = selectedTags.slice();
    }

    editSaveBtn.disabled = true;
    try {
      await updateCounterMetadataRequest(id, payload);
      closeEdit();
      await refreshCounters(state.page);
      showToast(`Updated ${id}`);
    } catch (error) {
      await showAlert(normalizeAuthMessage(error, 'Failed to update counter'));
    } finally {
      editSaveBtn.disabled = false;
    }
  }

  function attachCounterEditBehavior(counter, rowEntry) {
    rowEntry.editBtn.addEventListener('click', () =>
      openEdit(counter.id, counter)
    );
  }

  return { attachCounterEditBehavior };
}

export { createCounterEditHandlers };
