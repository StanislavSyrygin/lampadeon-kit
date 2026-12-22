// The pacing rules. Pure functions: no files, no clock, no network.
// All amounts are percentages of the plan's own window, 0 to 100.

const HOUR = 3600_000;
export const WEEK = 7 * 24 * HOUR;
const REMAINDER_WINDOW = 36 * HOUR;

// offset: how far above or below the even spending line the total may go.
// cap: the total never goes above it. session: do not start above it.
// share: Lampadeon's part of the week.
export const STRATEGIES = {
  cautious: { offset: -10, cap: 85, session: 40, share: 10 },
  even: { offset: 0, cap: 90, session: 60, share: 20 },
  active: { offset: 20, cap: 95, session: 80, share: 40 },
  remainder: { offset: null, cap: 90, session: 60, share: 30 },
};

export const DEFAULT_COST = 3;

/** The part of the week that has passed, 0 to 100. */
export function elapsed(resetsAt, now) {
  return Math.min(100, Math.max(0, 100 * (1 - (resetsAt - now) / WEEK)));
}

/** The most the week's usage may reach at `now`. */
export function limitAt(strategy, resetsAt, now) {
  const s = STRATEGIES[strategy];
  if (s.offset === null) return resetsAt - now <= REMAINDER_WINDOW ? s.cap : 0;
  return Math.min(s.cap, Math.max(0, elapsed(resetsAt, now) + s.offset));
}

/** When usage `need` first fits under the line, or null if not before the reset. */
export function fitsAt(strategy, resetsAt, need) {
  const s = STRATEGIES[strategy];
  if (need > s.cap) return null;
  if (s.offset === null) return resetsAt - REMAINDER_WINDOW;
  const at = resetsAt - WEEK * (1 - (need - s.offset) / 100);
  return at <= resetsAt ? at : null;
}

/** The middle cost of the last ten measured tasks. */
export function typicalCost(costs) {
  const last = costs.slice(-10).sort((a, b) => a - b);
  if (!last.length) return DEFAULT_COST;
  const mid = last.length >> 1;
  return last.length % 2 ? last[mid] : (last[mid - 1] + last[mid]) / 2;
}

/**
 * usage: { weekly: [{ name, percent, resetsAt }], session: { percent, resetsAt } | null }
 * spent: what Lampadeon tasks used in this week.
 * Every weekly meter has to allow the task, so the strictest one decides.
 */
export function decide({ strategy, share, usage, spent, cost, now }) {
  const weekly = (usage?.weekly ?? []).filter((m) => m.resetsAt > now);
  if (!weekly.length) {
    return { verdict: 'unknown', reasons: ['The weekly usage or its reset time is not known.'], meters: [], next: null };
  }
  const s = STRATEGIES[strategy];
  const reasons = [];
  const waits = [];
  const block = (reason, at) => { reasons.push(reason); waits.push(at); };

  const meters = weekly.map((m) => {
    const limit = limitAt(strategy, m.resetsAt, now);
    const reserve = limit - m.percent;
    if (reserve < cost) {
      block(
        `${m.name}: ${round(m.percent)}% used, the "${strategy}" line is at ${round(limit)}%, a task needs about ${round(cost)}%.`,
        fitsAt(strategy, m.resetsAt, m.percent + cost) ?? m.resetsAt,
      );
    }
    return { ...m, elapsed: elapsed(m.resetsAt, now), limit, reserve };
  });

  const weekEnd = Math.max(...weekly.map((m) => m.resetsAt));
  if (spent + cost > share) {
    block(`Lampadeon has used ${round(spent)}% of this week and its share is ${round(share)}%.`, weekEnd);
  }
  if (usage.session && usage.session.percent > s.session) {
    block(`The 5-hour window is ${round(usage.session.percent)}% used; "${strategy}" starts below ${s.session}%.`,
      usage.session.resetsAt ?? null);
  }
  const known = waits.filter((w) => w !== null);
  return {
    verdict: reasons.length ? 'wait' : 'go',
    reasons,
    meters,
    next: known.length ? Math.max(...known) : null,
  };
}

export const round = (n) => Math.round(n * 10) / 10;

/** Usage from the messages of `claude -p "/usage" --output-format stream-json`. */
export function parseUsage(text, model = null) {
  let limits = null;
  for (const line of text.split('\n')) {
    if (!line.includes('usage_report')) continue;
    try {
      limits = JSON.parse(line).usage_report?.rate_limits?.limits ?? limits;
    } catch { /* not a message */ }
  }
  if (!Array.isArray(limits)) return null;
  const weekly = [];
  let session = null;
  for (const row of limits) {
    if (typeof row?.percent !== 'number') continue;
    const at = Date.parse(row.resets_at ?? '');
    const resetsAt = Number.isNaN(at) ? null : at;
    if (row.kind === 'session') {
      session = { percent: row.percent, resetsAt };
    } else if (String(row.kind).startsWith('weekly')) {
      const scope = row.scope?.model?.display_name ?? null;
      if (scope && model && !scope.toLowerCase().includes(model.toLowerCase())) continue;
      weekly.push({ name: scope ? `Week, ${scope}` : 'Week, all models', percent: row.percent, resetsAt });
    }
  }
  return weekly.length ? { weekly, session } : null;
}
