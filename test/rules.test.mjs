import assert from 'node:assert/strict';
import { test } from 'node:test';
import { WEEK, decide, elapsed, fitsAt, limitAt, parseUsage, typicalCost } from '../plugins/lampadeon/skills/pace/scripts/rules.mjs';

// The week resets on Monday at 9:00; it is Thursday, 21:00: half has passed.
const reset = Date.parse('2027-01-11T09:00:00Z');
const now = Date.parse('2027-01-07T21:00:00Z');
const HOUR = 3600_000;
const ask = (strategy, percent, extra = {}) => decide({
  strategy, share: 40, spent: 0, cost: 3, now,
  usage: { weekly: [{ name: 'Week', percent, resetsAt: reset }], session: null }, ...extra,
});

test('half of the week has passed', () => {
  assert.equal(elapsed(reset, now), 50);
  assert.equal(elapsed(now, now), 100);
  assert.equal(elapsed(now + WEEK, now), 0);
});

test('at 42% used, cautious waits and even and active go', () => {
  assert.equal(ask('cautious', 42).verdict, 'wait');
  assert.equal(ask('even', 42).verdict, 'go');
  assert.equal(ask('even', 42).meters[0].reserve, 8);
  assert.equal(ask('active', 42).meters[0].reserve, 28);
});

test('the reserve has to cover a typical task', () => {
  assert.equal(ask('even', 47).verdict, 'go');
  assert.equal(ask('even', 47.5).verdict, 'wait');
});

test('the line never passes the cap', () => {
  assert.equal(limitAt('active', reset, reset - HOUR), 95);
  assert.equal(limitAt('cautious', now + WEEK, now), 0);
});

test('remainder opens 36 hours before the reset', () => {
  assert.equal(ask('remainder', 10).verdict, 'wait');
  assert.equal(ask('remainder', 10).next, reset - 36 * HOUR);
  assert.equal(ask('remainder', 10, { now: reset - 36 * HOUR }).verdict, 'go');
});

test('the next start is the moment the task fits', () => {
  const { next } = ask('cautious', 42);
  assert.equal(ask('cautious', 42, { now: next - HOUR }).verdict, 'wait');
  assert.equal(ask('cautious', 42, { now: next + 1000 }).verdict, 'go');
  assert.equal(fitsAt('cautious', reset, 86), null);
  assert.equal(ask('cautious', 90).next, reset);
});

test('the strictest weekly meter decides', () => {
  const usage = {
    weekly: [{ name: 'All', percent: 10, resetsAt: reset }, { name: 'One model', percent: 80, resetsAt: reset }],
    session: null,
  };
  const result = ask('even', 0, { usage });
  assert.equal(result.verdict, 'wait');
  assert.equal(result.reasons.length, 1);
  assert.match(result.reasons[0], /One model/);
});

test('the share and the 5-hour window can hold a task back', () => {
  assert.equal(ask('even', 10, { share: 10, spent: 8 }).verdict, 'wait');
  const usage = (percent) => ({ weekly: [{ name: 'Week', percent: 10, resetsAt: reset }], session: { percent, resetsAt: now + HOUR } });
  assert.equal(ask('even', 0, { usage: usage(60) }).verdict, 'go');
  assert.equal(ask('even', 0, { usage: usage(61) }).next, now + HOUR);
});

test('without data the answer is unknown, not go', () => {
  assert.equal(ask('active', 0, { usage: null }).verdict, 'unknown');
  assert.equal(ask('active', 0, { usage: { weekly: [{ name: 'Week', percent: 0, resetsAt: null }], session: null } }).verdict, 'unknown');
});

test('the typical cost is the middle of the last ten', () => {
  assert.equal(typicalCost([]), 3);
  assert.equal(typicalCost([1, 9, 2]), 2);
  assert.equal(typicalCost([90, 90, ...Array(10).fill(4)]), 4);
});

const report = (limits) => [
  JSON.stringify({ type: 'system' }),
  JSON.stringify({ type: 'assistant', usage_report: { rate_limits: limits && { limits } } }),
].join('\n');

test('usage is read from the /usage report', () => {
  const text = report([
    { kind: 'session', percent: 12, resets_at: '2027-01-07T23:00:00Z' },
    { kind: 'weekly_all', percent: 30, resets_at: '2027-01-11T09:00:00Z' },
    { kind: 'weekly_scoped', percent: 55, resets_at: '2027-01-11T09:00:00Z', scope: { model: { display_name: 'Opus' } } },
  ]);
  const usage = parseUsage(text);
  assert.equal(usage.session.percent, 12);
  assert.deepEqual(usage.weekly.map((m) => m.percent), [30, 55]);
  assert.equal(usage.weekly[0].resetsAt, reset);
  assert.equal(parseUsage(text, 'sonnet').weekly.length, 1);
  assert.equal(parseUsage(text, 'opus').weekly.length, 2);
});

test('a report without limits is no data', () => {
  assert.equal(parseUsage(report(null)), null);
  assert.equal(parseUsage(report([])), null);
  assert.equal(parseUsage('not json usage_report'), null);
});
