/*
  public/js/dashboard/features/counters/render/meta.js

  This file handles the details area and weekly activity UI.
*/

function createCounterMetaHelpers(deps) {
  const {
    // Counter formatting
    formatNumber,
    formatLastHit,
    getRangeLabel,
    getRangeValue,

    // Counter UI helpers
    applyNoteMarkdown,

    // Shared state
    state
  } = deps;

  /* -------------------------------------------------------------------------- */
  /* Text helpers (shared with the row patcher)                                 */
  /* -------------------------------------------------------------------------- */
  function getCounterTitle(counter) {
    return counter.label || counter.id;
  }

  function getRangeText(counter) {
    return `${getRangeLabel()}: ${formatNumber(getRangeValue(counter))}`;
  }

  function isInactive(counter) {
    return Boolean(state.debugInactive || counter.inactive?.isInactive);
  }

  // Inactive counters say how long it has been instead of a date
  function getLastHitText(counter) {
    if (!isInactive(counter)) return formatLastHit(counter.lastHit);
    const days = counter.inactive?.days || 0;
    return `No hits for ${formatNumber(days)} ${days === 1 ? 'day' : 'days'}`;
  }

  function getModeMarkup(counter) {
    const icon =
      counter.cooldownMode === 'unlimited'
        ? "url('/assets/icons/ui/loop-right-fill.svg')"
        : "url('/assets/icons/ui/user.svg')";
    const labelText = counter.cooldownLabel || 'Unique visitors';
    return `<i class="icon" style="--icon:${icon}" aria-hidden="true"></i> ${labelText}`;
  }

  function buildNote(counter) {
    if (!counter.note) return null;
    const note = document.createElement('div');
    note.className = 'counter-meta__note';
    note.dataset.note = counter.note;
    applyNoteMarkdown(note, counter.note);
    return note;
  }

  /* -------------------------------------------------------------------------- */
  /* Counter details                                                            */
  /* -------------------------------------------------------------------------- */
  // Name and ID on the left, totals on the right
  function buildCounterTop(counter, selectWrapper) {
    const top = document.createElement('div');
    top.className = 'counter-top';

    const main = document.createElement('div');
    main.className = 'counter-main';

    const label = document.createElement('h2');
    label.className = 'counter-meta__label';
    label.textContent = getCounterTitle(counter);

    const line = document.createElement('div');
    line.className = 'counter-line';
    const id = document.createElement('code');
    id.textContent = counter.id;
    line.append(id);
    main.append(label, line);

    const total = document.createElement('div');
    total.className = 'counter-total';
    const value = document.createElement('div');
    value.className = 'counter-meta__value';
    value.textContent = formatNumber(counter.value);
    const range = document.createElement('div');
    range.className = 'counter-meta__range';
    range.textContent = getRangeText(counter);
    total.append(value, range);

    top.append(selectWrapper, main, total);
    return top;
  }

  // Whose counter it is, only on counters of other people
  function getOwnerText(counter) {
    if (!state.isAdmin) return '';
    if (counter.ownerId && counter.ownerId === state.user?.id) return '';
    return counter.ownerUsername || 'No owner';
  }

  function buildOwner(counter) {
    const text = getOwnerText(counter);
    if (!text) return null;
    const owner = document.createElement('span');
    owner.className = 'counter-fact counter-fact--owner';
    owner.title = text;
    owner.innerHTML = `<i class="icon" style="--icon:url('/assets/icons/ui/account-circle-fill.svg')" aria-hidden="true"></i>`;
    const name = document.createElement('span');
    name.className = 'counter-fact__owner';
    name.textContent = text;
    owner.append(name);
    return owner;
  }

  // Counting mode, last hit, owner and the action buttons
  function buildCounterBottom(counter, actions) {
    const bottom = document.createElement('div');
    bottom.className = 'counter-bottom';

    const mode = document.createElement('span');
    mode.className = 'counter-fact counter-fact--mode';
    mode.innerHTML = getModeMarkup(counter);
    mode.dataset.mode = `${counter.cooldownMode}|${counter.cooldownLabel}`;

    const lastHit = document.createElement('span');
    lastHit.className = 'counter-fact counter-fact--last';
    lastHit.classList.toggle('is-inactive', isInactive(counter));
    lastHit.innerHTML = `<i class="icon" style="--icon:url('/assets/icons/ui/time.svg')" aria-hidden="true"></i>`;
    const lastHitText = document.createElement('span');
    lastHitText.className = 'counter-fact__last-hit';
    lastHitText.textContent = getLastHitText(counter);
    lastHit.append(lastHitText);

    bottom.append(
      ...[mode, lastHit, buildOwner(counter), actions].filter(Boolean)
    );
    return bottom;
  }

  /* -------------------------------------------------------------------------- */
  /* Weekly activity                                                            */
  /* -------------------------------------------------------------------------- */
  // The best day fills its bar, but only from this many hits
  const FULL_BAR_HITS = 10;

  // Pointing at a bar changes its day into the number of hits
  function showBarHits(activityState, bar) {
    const previous = activityState.activeBar;
    activityState.activeBar = bar;
    [previous, bar].forEach((el) => {
      if (!el) return;
      const isActive = el === bar;
      el.classList.toggle('is-active', isActive);
      el.querySelector('.activity-bar__label').textContent = isActive
        ? formatNumber(el._day.hits)
        : el._day.label || '';
    });
  }

  function setBarDay(bar, day, maxHits) {
    bar._day = day;
    const fill = bar.querySelector('.activity-bar__fill');
    const ratio = day.hits / maxHits;
    fill.classList.toggle('activity-bar__fill--empty', !(ratio > 0));
    fill.style.height = ratio > 0 ? `${Math.max(12, ratio * 100)}%` : '4px';
    bar.classList.toggle('is-today', Boolean(day.isToday));
    bar.setAttribute(
      'aria-label',
      `${day.label || 'Day'}${day.isToday ? ' (today)' : ''} has ${formatNumber(day.hits)} hits`
    );
  }

  function buildActivityBlock(activity) {
    if (
      !activity ||
      !Array.isArray(activity.trend) ||
      activity.trend.length === 0
    ) {
      return null;
    }
    const wrapper = document.createElement('div');
    wrapper.className = 'counter-activity';
    const activityState = { bars: [], activeBar: null };
    wrapper._activityState = activityState;

    const bars = document.createElement('div');
    bars.className = 'activity-bars';
    const maxHits = Math.max(FULL_BAR_HITS, Number(activity.maxHits) || 0);
    activity.trend.forEach((day) => {
      const bar = document.createElement('div');
      bar.className = 'activity-bar';
      bar.innerHTML =
        '<span class="activity-bar__track"><span class="activity-bar__fill"></span></span><span class="activity-bar__label"></span>';
      bar.querySelector('.activity-bar__label').textContent = day.label || '';
      bar.tabIndex = 0;
      bar.setAttribute('role', 'img');
      setBarDay(bar, day, maxHits);

      const show = () => showBarHits(activityState, bar);
      const hide = () => {
        if (activityState.activeBar === bar) showBarHits(activityState, null);
      };
      bar.addEventListener('mouseenter', show);
      bar.addEventListener('mouseleave', hide);
      bar.addEventListener('focus', show);
      bar.addEventListener('blur', hide);
      bars.appendChild(bar);
      activityState.bars.push(bar);
    });
    wrapper.append(bars);
    return wrapper;
  }

  function updateActivityBlockData(activityEl, activity) {
    const activityState = activityEl?._activityState;
    if (!activityState || !Array.isArray(activity?.trend)) return;
    const maxHits = Math.max(FULL_BAR_HITS, Number(activity.maxHits) || 0);
    activityState.bars.forEach((bar, index) => {
      if (activity.trend[index]) setBarDay(bar, activity.trend[index], maxHits);
    });
    showBarHits(activityState, activityState.activeBar);
  }

  return {
    // Text helpers
    getCounterTitle,
    getRangeText,
    getModeMarkup,
    getLastHitText,
    getOwnerText,
    isInactive,

    // Counter details
    buildCounterTop,
    buildCounterBottom,
    buildOwner,
    buildNote,

    // Activity
    buildActivityBlock,
    updateActivityBlockData
  };
}

export { createCounterMetaHelpers };
