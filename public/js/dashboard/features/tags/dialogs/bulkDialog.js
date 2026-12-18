/*
  public/js/dashboard/features/tags/dialogs/bulkDialog.js

  Add or remove tags on the selected counters.
*/

function createBulkTagDialog(deps) {
  const { registerTagSelector } = deps;

/* -------------------------------------------------------------------------- */
/* Bulk tag dialog                                                            */
/* -------------------------------------------------------------------------- */
// One counter: edit its tags. More: add tags to them, or remove tags from them.
// usedTags: the tags at least one of them has, or null when not known
// Stays open until save() works
function openBulkTagDialog(selectedCount, currentTags, usedTags, save) {
  const single = Array.isArray(currentTags);
  let mode = 'add';
  return new Promise((resolve) => {
    const overlay = document.createElement('div');
    overlay.classList.add('modal-overlay', 'tag-dialog-overlay');
    // lets the shared handler in utils/ui/modal.js close this on Escape
    overlay.dataset.modalEscape = '.tag-dialog__actions .ghost';
    const dialog = document.createElement('div');
    dialog.className = 'modal tag-dialog';
    dialog.tabIndex = -1;

    const title = document.createElement('h3');
    title.className = 'tag-dialog__title';
    title.textContent = 'Edit tags';

    const hint = document.createElement('p');
    hint.className = 'tag-dialog__hint';
    hint.textContent = 'Pick the tags for this counter.';

    // Add | Remove, same look as Script | SVG on the homepage
    const segment = document.createElement('div');
    segment.className = 'ui-segment tag-dialog__mode';
    segment.setAttribute('role', 'group');
    segment.setAttribute('aria-label', 'Add or remove tags');
    segment.hidden = single;
    [
      ['add', 'Add'],
      ['remove', 'Remove']
    ].forEach(([value, label]) => {
      const button = document.createElement('button');
      button.type = 'button';
      button.dataset.mode = value;
      button.textContent = label;
      segment.appendChild(button);
    });

    const tagsField = document.createElement('div');
    tagsField.className = 'tag-dialog__field';
    const tagsLabel = document.createElement('div');
    tagsLabel.className = 'ui-title';
    tagsLabel.textContent = 'Tags';
    const tagsPicker = document.createElement('div');
    tagsField.append(tagsLabel, tagsPicker);

    let selectedTags = single ? currentTags.slice() : [];
    const pickerEntry = registerTagSelector(tagsPicker, {
      getSelected: () => selectedTags.slice(),
      setSelected: (next) => {
        selectedTags = next;
      },
      emptyMessage: 'No tags yet. Use "New tag" to create one.',
      filter: (tag) =>
        mode !== 'remove' || !Array.isArray(usedTags) || usedTags.includes(tag.id),
      filteredEmptyMessage: 'These counters have no tags.'
    });

    const actions = document.createElement('div');
    actions.className = 'tag-dialog__actions';
    const cancelBtn = document.createElement('button');
    cancelBtn.type = 'button';
    cancelBtn.className = 'ghost';
    cancelBtn.textContent = 'Cancel';
    const saveBtn = document.createElement('button');
    saveBtn.type = 'button';
    saveBtn.className = 'savebtn';
    actions.append(saveBtn, cancelBtn);

    // Title, text and button follow the mode
    function showMode() {
      if (!single) {
        title.textContent = mode === 'add' ? 'Add tags' : 'Remove tags';
        hint.textContent =
          mode === 'add'
            ? `Add tags to ${selectedCount} selected counters. The tags they already have stay.`
            : `Remove tags from ${selectedCount} selected counters. Their other tags stay.`;
      }
      segment.querySelectorAll('button').forEach((button) => {
        button.setAttribute('aria-pressed', String(button.dataset.mode === mode));
      });
      saveBtn.textContent = single ? 'Save' : mode === 'add' ? 'Add tags' : 'Remove tags';
      saveBtn.classList.toggle('modal__button--danger', !single && mode === 'remove');
    }
    segment.addEventListener('click', (event) => {
      const button = event.target.closest('button');
      if (!button || button.dataset.mode === mode) return;
      mode = button.dataset.mode;
      selectedTags = [];
      pickerEntry?.render();
      showMode();
    });
    showMode();

    let closing = false;
    let openFrame = null;
    const closeDialog = (result = null) => {
      if (closing) return;
      closing = true;
      if (openFrame) {
        cancelAnimationFrame(openFrame);
        openFrame = null;
      }
      document.body.classList.remove('modal-open');
      overlay.classList.remove('modal-overlay--open');
      const removeOverlay = () => {
        overlay.removeEventListener('transitionend', removeOverlay);
        overlay.remove();
        resolve(result);
      };
      overlay.addEventListener('transitionend', removeOverlay);
      setTimeout(removeOverlay, 250);
    };

    cancelBtn.addEventListener('click', () => closeDialog());
    overlay.addEventListener('click', (event) => {
      if (event.target === overlay) closeDialog();
    });
    saveBtn.addEventListener('click', async () => {
      saveBtn.disabled = true;
      const saved = await save({
        tags: selectedTags.slice(),
        mode: single ? 'replace' : mode
      });
      saveBtn.disabled = false;
      if (saved) closeDialog(saved);
    });
    dialog.addEventListener('keydown', (event) => {
      if (
        event.key === 'Enter' &&
        event.target !== cancelBtn &&
        event.target?.tagName !== 'BUTTON'
      ) {
        event.preventDefault();
        saveBtn.click();
      }
    });

    dialog.append(title, hint, segment, tagsField, actions);
    overlay.appendChild(dialog);
    document.body.appendChild(overlay);
    overlay.classList.remove('modal-overlay--open');
    void overlay.offsetWidth;
    document.body.classList.add('modal-open');
    openFrame = requestAnimationFrame(() => {
      overlay.classList.add('modal-overlay--open');
      openFrame = null;
      dialog.focus();
    });
  });
}

  return { openBulkTagDialog };
}

export { createBulkTagDialog };
