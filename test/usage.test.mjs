import assert from 'node:assert/strict';
import { test } from 'node:test';
import { parseClaude, parseCodex } from '../plugins/lampadeon/skills/pace/scripts/usage.mjs';

const at = '2027-01-11T09:00:00Z';
const reset = Date.parse(at);
const claude = (limits) => ({ type: 'assistant', usage_report: { rate_limits: limits && { limits } } });

test('Claude Code: the session, the week, and a model\'s own week', () => {
  const message = claude([
    { kind: 'session', percent: 12, resets_at: '2027-01-07T23:00:00Z' },
    { kind: 'weekly_all', percent: 30, resets_at: at },
    { kind: 'weekly_scoped', percent: 55, resets_at: at, scope: { model: { display_name: 'Opus' } } },
  ]);
  const usage = parseClaude(message);
  assert.equal(usage.session.percent, 12);
  assert.deepEqual(usage.weekly.map((m) => m.percent), [30, 55]);
  assert.equal(usage.weekly[0].resetsAt, reset);
  assert.equal(parseClaude(message, 'sonnet').weekly.length, 1);
  assert.equal(parseClaude(message, 'opus').weekly.length, 2);
});

test('Claude Code: a report without limits is no data', () => {
  assert.equal(parseClaude(claude(null)), null);
  assert.equal(parseClaude(claude([])), null);
  assert.equal(parseClaude({}), null);
});

test('Codex: windows are told apart by their length', () => {
  const week = { usedPercent: 40, windowDurationMins: 10080, resetsAt: reset / 1000 };
  const usage = parseCodex({ rateLimits: { primary: { usedPercent: 9, windowDurationMins: 300, resetsAt: 1 }, secondary: week } });
  assert.deepEqual(usage, { weekly: [{ name: 'Week, all models', percent: 40, resetsAt: reset }], session: { percent: 9, resetsAt: 1000 } });
  const byId = parseCodex({ rateLimitsByLimitId: { a: { primary: week }, b: { limitName: 'Small', primary: { ...week, usedPercent: 70 } } } });
  assert.deepEqual(byId.weekly.map((m) => m.name), ['Week, all models', 'Week, Small']);
});

test('Codex: no windows or an error is no data', () => {
  assert.equal(parseCodex(undefined), null);
  assert.equal(parseCodex({ rateLimits: { primary: null, secondary: null } }), null);
});
