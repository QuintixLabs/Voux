/*
  public/js/dashboard/features/counters/render/row.js

  This file creates the counter card and its action buttons.
*/

import { createCounterCopyMenu } from '../actions/copy-menu.js';

function createCounterRowHelpers(deps) {
  const {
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
  } = deps;

  /* -------------------------------------------------------------------------- */
  /* Selection                                                                  */
  /* -------------------------------------------------------------------------- */
  function buildSelectionControl(counter, isSelected, canSelect) {
    const selectWrapper = document.createElement('label');
    selectWrapper.className = 'counter-select';
    const selectInput = document.createElement('input');
    selectInput.type = 'checkbox';
    selectInput.checked = isSelected;
    selectInput.setAttribute(
      'aria-label',
      `Select ${counter.label || counter.id}`
    );
    selectInput.addEventListener('change', (event) =>
      toggleSelection(
        counter.id,
        event.target.checked,
        event.target.closest('.counter-row')
      )
    );
    selectWrapper.appendChild(selectInput);

    if (!canSelect) {
      selectWrapper.classList.add('hidden');
      selectInput.disabled = true;
      selectInput.checked = false;
    }

    return selectWrapper;
  }

  /* -------------------------------------------------------------------------- */
  /* Row actions                                                                */
  /* -------------------------------------------------------------------------- */
  function buildIconButton(label, icon) {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'btn btn--icon btn--quiet';
    button.title = label;
    button.setAttribute('aria-label', label);
    const iconEl = document.createElement('i');
    iconEl.className = 'icon';
    iconEl.setAttribute('aria-hidden', 'true');
    iconEl.style.setProperty('--icon', icon);
    button.appendChild(iconEl);
    return button;
  }

  function buildCounterActions(counter) {
    const actions = document.createElement('div');
    actions.className = 'counter-actions';
    actions.append(createCounterCopyMenu(counter.id, copyEmbedSnippet));

    const dangerAllowed =
      !state.isAdmin || state.user?.adminPermissions?.danger === true;
    const isOwnerCounter =
      counter.ownerId && counter.ownerId === state.user?.id;
    const canEdit = !state.isAdmin || isOwnerCounter || dangerAllowed;

    const editBtn = buildIconButton('Edit', "url('/assets/icons/ui/edit.svg')");
    if (canEdit) {
      const downloadBtn = buildIconButton(
        'Download',
        "url('/assets/icons/ui/download.svg')"
      );
      downloadBtn.addEventListener('click', () =>
        handleDownloadSingle(
          counter.id,
          counter.label || counter.id,
          downloadBtn
        )
      );
      actions.append(editBtn, downloadBtn);
    }

    const canDelete =
      dangerAllowed ||
      (state.isAdmin && state.ownerOnly && counter.ownerId === state.user?.id);
    if (canDelete) {
      const deleteBtn = buildIconButton(
        'Delete',
        "url('/assets/icons/ui/delete.svg')"
      );
      deleteBtn.classList.add('btn--danger');
      deleteBtn.addEventListener('click', () => removeCounter(counter.id));
      actions.append(deleteBtn);
    }

    return { actions, editBtn };
  }

  /* -------------------------------------------------------------------------- */
  /* Row assembly                                                               */
  /* -------------------------------------------------------------------------- */
  function createCounterRowElement(counter) {
    const row = document.createElement('article');
    row.className = 'counter-row';
    row.dataset.counterId = counter.id;
    const isSelected = state.selectedIds.has(counter.id);
    const canSelect = canDangerOnCounter(counter);
    if (!canSelect && isSelected) {
      state.selectedIds.delete(counter.id);
    }
    if (isSelected) {
      row.classList.add('counter-row--selected');
    }

    const { actions, editBtn } = buildCounterActions(counter);

    row.append(
      ...[
        buildCounterTop(
          counter,
          buildSelectionControl(counter, isSelected, canSelect)
        ),
        buildTagBadges(counter.tags),
        buildNote(counter),
        buildActivityBlock(counter.activity),
        buildCounterBottom(counter, actions)
      ].filter(Boolean)
    );

    return { row, editBtn };
  }

  return { createCounterRowElement };
}

export { createCounterRowHelpers };
