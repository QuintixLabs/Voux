/*
  public/js/dashboard/features/counters/updates/patch.js

  This file patches existing counter rows after data changes.
*/

import { fitTagBadges, getTagsKey } from '../../tags/render/selectors.js';

function createCounterRowPatcher(deps) {
  const {
    // Row container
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
    getOwnerText,
    isInactive,
    buildOwner,
    buildNote,
    buildActivityBlock,
    updateActivityBlockData
  } = deps;

  /* -------------------------------------------------------------------------- */
  /* Patch checks                                                               */
  /* -------------------------------------------------------------------------- */
  function canPatchCounters(previous = [], next = []) {
    if (!counterListEl) return false;
    if (!Array.isArray(previous) || !Array.isArray(next)) return false;
    if (previous.length !== next.length) return false;
    for (let i = 0; i < next.length; i += 1) {
      if (!previous[i] || previous[i].id !== next[i].id) {
        return false;
      }
    }
    return true;
  }

  /* -------------------------------------------------------------------------- */
  /* Row patching                                                               */
  /* -------------------------------------------------------------------------- */
  function patchCounterRows(counters = []) {
    if (!counterListEl) return false;
    for (let i = 0; i < counters.length; i += 1) {
      const counter = counters[i];
      const row = counterListEl.querySelector(
        `.counter-row[data-counter-id="${counter.id}"]`
      );
      if (!row) {
        return false;
      }
      updateCounterRow(row, counter);
    }
    return true;
  }

  function setText(row, selector, text) {
    const el = row.querySelector(selector);
    if (el && el.textContent !== text) el.textContent = text;
  }

  function updateCounterRow(row, counter) {
    setText(row, '.counter-meta__label', getCounterTitle(counter));
    setText(row, '.counter-meta__value', formatNumber(counter.value));
    setText(row, '.counter-meta__range', getRangeText(counter));
    setText(row, '.counter-fact__last-hit', getLastHitText(counter));
    row
      .querySelector('.counter-fact--last')
      ?.classList.toggle('is-inactive', isInactive(counter));

    const modeEl = row.querySelector('.counter-fact--mode');
    const mode = `${counter.cooldownMode}|${counter.cooldownLabel}`;
    if (modeEl && modeEl.dataset.mode !== mode) {
      modeEl.dataset.mode = mode;
      modeEl.innerHTML = getModeMarkup(counter);
    }

    updateOwner(row, counter);
    updateTags(row, counter);
    updateNote(row, counter);
    updateActivity(row, counter);
  }

  /* -------------------------------------------------------------------------- */
  /* Section updates                                                            */
  /* -------------------------------------------------------------------------- */
  function updateOwner(row, counter) {
    const current = row.querySelector('.counter-fact--owner');
    if ((current?.textContent || '') === getOwnerText(counter)) return;
    current?.remove();
    const owner = buildOwner(counter);
    if (owner) row.querySelector('.counter-fact--last')?.after(owner);
  }

  function updateTags(row, counter) {
    const current = row.querySelector('.counter-tags');
    const hasTags = Array.isArray(counter.tags) && counter.tags.length > 0;
    // same tags: leave them, so a card that shows all of them stays like that
    if (current && hasTags && current.dataset.key === getTagsKey(counter.tags))
      return;
    current?.remove();
    const tags = buildTagBadges(counter.tags);
    if (!tags) return;
    row.querySelector('.counter-top')?.after(tags);
    fitTagBadges(tags);
  }

  function updateNote(row, counter) {
    const noteEl = row.querySelector('.counter-meta__note');
    if (!counter.note) {
      noteEl?.remove();
    } else if (noteEl) {
      if (noteEl.dataset.note === counter.note) return;
      noteEl.dataset.note = counter.note;
      applyNoteMarkdown(noteEl, counter.note);
    } else {
      const above =
        row.querySelector('.counter-tags') ||
        row.querySelector('.counter-top');
      above?.after(buildNote(counter));
    }
  }

  // Changes the bars that are there instead of making new ones
  function updateActivity(row, counter) {
    const activityEl = row.querySelector('.counter-activity');
    if (activityEl && counter.activity?.trend?.length) {
      updateActivityBlockData(activityEl, counter.activity);
      return;
    }
    activityEl?.remove();
    const newActivity = buildActivityBlock(counter.activity);
    if (newActivity) row.querySelector('.counter-bottom')?.before(newActivity);
  }

  return {
    // Patch checks
    canPatchCounters,

    // Row patching
    patchCounterRows
  };
}

export { createCounterRowPatcher };
