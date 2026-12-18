/*
  src/services/counters/stats.js

  Time/activity formatting helpers for counters.
*/

function createCounterStatsService(deps) {
  const { weekdayLabels, activityWindowDays, inactiveThresholdDays, dayMs } =
    deps;

  /* -------------------------------------------------------------------------- */
  /* Activity formatting                                                        */
  /* -------------------------------------------------------------------------- */
  function formatActivityTrend(trend = []) {
    const chronological = Array.isArray(trend)
      ? trend.slice(-activityWindowDays)
      : [];
    const total30d = chronological.reduce(
      (sum, item) => sum + (item.hits || 0),
      0
    );
    const recentWeek = chronological.slice(-7);
    // the newest day is always today
    const today = chronological[chronological.length - 1]?.day;
    const weekOrdered = orderWeekByLabel(recentWeek, today);
    const todayHits = chronological.length
      ? chronological[chronological.length - 1].hits || 0
      : 0;
    const total7d = recentWeek.reduce((sum, item) => sum + (item.hits || 0), 0);
    const maxHits = weekOrdered.reduce(
      (peak, item) => Math.max(peak, item.hits || 0),
      0
    );
    return {
      trend: weekOrdered,
      todayHits,
      total7d,
      total30d,
      maxHits
    };
  }

  /* -------------------------------------------------------------------------- */
  /* Week ordering                                                              */
  /* -------------------------------------------------------------------------- */
  function orderWeekByLabel(days, today) {
    const map = new Map();
    days.forEach((entry) => {
      const idx = getWeekdayIndex(entry.day);
      if (idx === null || idx === undefined) return;
      map.set(idx, entry);
    });

    const ordered = [];
    for (let i = 0; i < weekdayLabels.length; i += 1) {
      const found = map.get(i);
      ordered.push({
        day: found?.day || null,
        hits: found?.hits || 0,
        label: weekdayLabels[i],
        isToday: Boolean(found && found.day === today)
      });
    }
    return ordered;
  }

  function getWeekdayIndex(timestamp) {
    if (timestamp === null || timestamp === undefined) return null;
    const date = new Date(timestamp);
    
    if (Number.isNaN(date.getTime())) return null;
    const weekDay = date.getDay();
    return (weekDay + 6) % 7;
  }

  /* -------------------------------------------------------------------------- */
  /* Inactive status                                                            */
  /* -------------------------------------------------------------------------- */
  function buildInactiveStatus(counter, lastHit) {
    const reference = toSafeNumber(lastHit || counter.created_at || 0);
    if (!reference) {
      return {
        isInactive: true,
        days: inactiveThresholdDays,
        label: `Inactive ${inactiveThresholdDays}d`,
        thresholdDays: inactiveThresholdDays
      };
    }
    const elapsedMs = Date.now() - reference;
    const days = Math.max(0, Math.floor(elapsedMs / dayMs));
    const isInactive = elapsedMs >= inactiveThresholdDays * dayMs;
    return {
      isInactive,
      days,
      label: isInactive ? `Inactive ${inactiveThresholdDays}d` : '',
      thresholdDays: inactiveThresholdDays
    };
  }

  /* -------------------------------------------------------------------------- */
  /* Number helpers                                                             */
  /* -------------------------------------------------------------------------- */
  function toSafeNumber(value) {
    if (typeof value === 'bigint') {
      return Number(value);
    }
    const num = Number(value);
    return Number.isFinite(num) ? num : 0;
  }

  return {
    // Activity formatting
    formatActivityTrend,
    buildInactiveStatus,

    // Number helpers
    toSafeNumber
  };
}

module.exports = createCounterStatsService;
