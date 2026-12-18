/*
  public/js/dashboard/features/tags/dialogs/tagDialog.js

  The new tag and edit tag dialog, and deleting a tag.
*/

import { normalizeHexColor } from '../../../shared/helpers.js';

function createTagDialog(deps) {
  const {
    // Shared state
    state,

    // Feedback
    showConfirm,

    // Tag limits
    TAG_LIMIT,

    // Tag UI helpers
    ensurePickrLoaded,

    // Tag requests
    updateTagRequest,
    deleteTagRequest,

    // Tag sync
    updateTagCounterHints
  } = deps;

/* -------------------------------------------------------------------------- */
/* Tag dialog UI                                                              */
/* -------------------------------------------------------------------------- */
// Stays open until save() works, so nothing typed is lost
function openTagDialog(existingCount, defaults, save) {
  return new Promise((resolve) => {
    const isEdit = Boolean(defaults && defaults.id);
    const defaultName = (defaults && defaults.name) || '';
    const defaultColor =
      normalizeHexColor(defaults && defaults.color) || '#4c6ef5';

    const overlay = document.createElement('div');
    overlay.classList.add('modal-overlay', 'tag-dialog-overlay');
    // lets the shared handler in utils/ui/modal.js close this on Escape
    overlay.dataset.modalEscape = '.tag-dialog__actions .ghost';
    // Enter is handled below, so it only saves from the name input
    overlay.dataset.modalAllowEnter = 'false';
    const dialog = document.createElement('div');
    dialog.className = 'modal tag-dialog';

    const title = document.createElement('h3');
    title.className = 'tag-dialog__title';
    title.textContent = isEdit ? 'Edit tag' : 'New tag';
    const limitHint = document.createElement('p');
    limitHint.className = 'tag-dialog__hint';
    if (isEdit) {
      limitHint.textContent = 'Update the tag name or color.';
    } else {
      const remaining = Math.max(0, TAG_LIMIT - existingCount);
      limitHint.textContent = `You can create up to ${TAG_LIMIT} tags. ${remaining} left.`;
    }

    const nameField = document.createElement('div');
    nameField.className = 'tag-dialog__field';
    const nameLabel = document.createElement('div');
    nameLabel.className = 'ui-title';
    nameLabel.textContent = 'Name';
    const nameInput = document.createElement('input');
    nameInput.type = 'text';
    nameInput.maxLength = 40;
    nameInput.placeholder = 'Blog posts';
    nameInput.value = defaultName;
    nameField.append(nameLabel, nameInput);

    const colorField = document.createElement('div');
    colorField.className = 'tag-dialog__field';
    const colorLabel = document.createElement('div');
    colorLabel.className = 'ui-title';
    colorLabel.textContent = 'Color';
    const colorInput = document.createElement('input');
    colorInput.type = 'hidden';
    colorInput.value = defaultColor;
    const colorPickerRow = document.createElement('div');
    colorPickerRow.className = 'tag-dialog__color-row';
    const colorSwatch = document.createElement('button');
    colorSwatch.type = 'button';
    colorSwatch.className = 'tag-dialog__color-swatch';
    colorSwatch.setAttribute('aria-label', 'Pick a color');
    const colorValue = document.createElement('span');
    colorValue.className = 'tag-dialog__color-value';
    colorPickerRow.append(colorSwatch, colorValue);
    colorField.append(colorLabel, colorPickerRow, colorInput);
    let pickrInstance = null;

    const updateColor = (hex) => {
      if (!hex) return;
      colorInput.value = hex;
      colorSwatch.style.background = hex;
      colorValue.textContent = hex.toUpperCase();
    };

    let savedColor = colorInput.value;
    updateColor(colorInput.value);

    ensurePickrLoaded()
      .then(() => {
        if (!window.Pickr || typeof window.Pickr.create !== 'function')
          return;
        pickrInstance = window.Pickr.create({
          el: colorSwatch,
          theme: 'monolith',
          useAsButton: true,
          default: colorInput.value,
          components: {
            preview: true,
            opacity: false,
            hue: true,
            interaction: {
              input: true,
              save: true,
              cancel: true,
              clear: false
            }
          }
        });

        const root = pickrInstance?.getRoot?.();
        if (root?.app) {
          ['mousedown', 'click'].forEach((evt) => {
            root.app.addEventListener(evt, (e) => e.stopPropagation());
          });
          const lastColor = root.app.querySelector('.pcr-last-color');
          if (lastColor) {
            lastColor.addEventListener('click', (e) => {
              e.stopPropagation();
              pickrInstance.show();
            });
          }
        }

        pickrInstance.on('change', (color) => {
          const hex = color?.toHEXA?.()?.toString();
          if (hex) updateColor(hex);
        });

        pickrInstance.on('save', (color) => {
          const hex = color?.toHEXA?.()?.toString();
          if (hex) {
            updateColor(hex);
            savedColor = hex;
          }
          pickrInstance.hide();
        });

        pickrInstance.on('cancel', () => {
          updateColor(savedColor);
          if (pickrInstance && typeof pickrInstance.setColor === 'function') {
            pickrInstance.setColor(savedColor, true);
          }
          pickrInstance.hide();
        });
        
        pickrInstance.on('swatchselect', (color) => {
          const hex = color?.toHEXA?.()?.toString();
          if (hex) updateColor(hex);
        });
      })
      .catch(() => {
        colorSwatch.addEventListener('click', () => {
          const tempInput = document.createElement('input');
          tempInput.type = 'color';
          tempInput.value = colorInput.value || '#4c6ef5';
          tempInput.addEventListener('change', () => {
            updateColor(tempInput.value);
          });
          tempInput.click();
        });
      });

    const actions = document.createElement('div');
    actions.className = 'tag-dialog__actions';
    const saveBtn = document.createElement('button');
    saveBtn.type = 'button';
    saveBtn.className = 'savebtn';
    saveBtn.textContent = 'Save';
    const cancelBtn = document.createElement('button');
    cancelBtn.type = 'button';
    cancelBtn.className = 'ghost';
    cancelBtn.textContent = 'Close';
    actions.append(saveBtn, cancelBtn);

    dialog.append(title);
    dialog.append(limitHint);
    dialog.append(nameField);
    dialog.append(colorField);
    dialog.append(actions);

    overlay.appendChild(dialog);
    document.body.appendChild(overlay);
    requestAnimationFrame(() => {
      overlay.classList.add('modal-overlay--open');
    });
    document.body.classList.add('modal-open');
    nameInput.focus();

    let closed = false;
    function cleanup(result) {
      if (closed) return;
      closed = true;
      document.body.classList.remove('modal-open');
      overlay.classList.remove('modal-overlay--open');
      const removeOverlay = () => {
        overlay.removeEventListener('transitionend', removeOverlay);
        overlay.remove();
      };
      overlay.addEventListener('transitionend', removeOverlay);
      setTimeout(removeOverlay, 250);
      document.removeEventListener('keydown', onKeyDown);
      if (pickrInstance && pickrInstance.destroyAndRemove) {
        pickrInstance.destroyAndRemove();
      }
      resolve(result);
    }

    function onKeyDown(event) {
      if (event.key === 'Enter' && event.target === nameInput) {
        event.preventDefault();
        submit();
      }
    }

    async function submit() {
      if (saveBtn.disabled) return;
      const name = nameInput.value.trim();
      if (!name) {
        nameInput.classList.add('input-error');
        nameInput.focus();
        return;
      }
      const color = colorInput.value || '#4c6ef5';
      saveBtn.disabled = true;
      const saved = await save({ name, color });
      saveBtn.disabled = false;
      if (saved) {
        cleanup(saved);
      } else if (!closed) {
        nameInput.focus();
        nameInput.select();
      }
    }

    nameInput.addEventListener('input', () => {
      nameInput.classList.remove('input-error');
    });
    overlay.addEventListener('click', (event) => {
      if (event.target === overlay) {
        cleanup(null);
      }
    });
    cancelBtn.addEventListener('click', () => cleanup(null));
    saveBtn.addEventListener('click', submit);
    document.addEventListener('keydown', onKeyDown);
  });
}

/* -------------------------------------------------------------------------- */
/* Dialog actions                                                             */
/* -------------------------------------------------------------------------- */
function handleTagContextMenu(event, tag) {
  if (!tag || !tag.id) return;
  event.preventDefault();
  event.stopPropagation();
  confirmTagDeletion(tag);
}

async function openTagEditDialog(tag) {
  await openTagDialog(
    state.tags.length,
    { id: tag?.id, name: tag?.name, color: tag?.color },
    (values) => updateTagRequest(tag.id, values)
  );
}

async function confirmTagDeletion(tag) {
  const name = tag.name || tag.id;
  const confirmed = await showConfirm({
    title: 'Delete tag?',
    message: `"${name}" will be removed from all filters and counters.`,
    messageParts: [
      '"',
      { strong: name },
      '" will be removed from all filters and counters.'
    ],
    confirmLabel: 'Delete tag',
    variant: 'danger'
  });
  if (!confirmed) return;
  await deleteTagRequest(tag.id, name);
  updateTagCounterHints();
}

  return { openTagDialog, openTagEditDialog, confirmTagDeletion, handleTagContextMenu };
}

export { createTagDialog };
