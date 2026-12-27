import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import * as C from '../src/core.js';
import { DEMO, demoState } from '../src/demo.js';
import { validState } from '../src/store.js';
import { EXERCISES } from '../src/exercises.js';

const TODAY = '2026-12-27', s = demoState(TODAY, EXERCISES), sum = (a) => a.reduce((x, y) => x + y, 0);
test('demo progress is valid and its numbers agree with each other', () => {
  assert.equal(DEMO, false); assert.ok(validState(s)); assert.deepEqual(demoState(TODAY, EXERCISES), s);
  assert.equal(s.xp, sum(Object.values(s.days).map((d) => d.xp)));
  assert.equal(sum(Object.values(s.ex).map((e) => e.plays)), sum(Object.values(s.days).map((d) => d.done.length)));
  for (const [id, e] of Object.entries(s.ex)) { assert.equal(e.plays, e.history.length, id); if (e.plays) assert.equal(e.level, e.history.at(-1)[1], id); }
  let streak = { count: 0, last: null, freezes: 1, best: 0 };
  for (const d of Object.keys(s.days).sort()) { assert.ok(s.days[d].done.length >= C.STREAK_MIN); streak = C.recordStreakDay(streak, d); }
  assert.deepEqual(s.streak, streak); assert.ok(C.liveStreak(s.streak, TODAY) >= 7);
});
test('the demo opens on an unfinished day with something to show', () => {
  assert.equal(s.days[TODAY], undefined);
  assert.ok(C.dayDiff(s.checks.at(-1).day, TODAY) < C.CHECK_EVERY && s.checks.length === 3);
  assert.ok(C.dueQueue(s.cards, TODAY, 3).length > 0);
  assert.ok(C.weakSpots(EXERCISES, s.ex, s.detail, TODAY).spots.length > 0);
  for (const id of ['vault', 'palace', 'sprint', 'estimate']) assert.ok(s.ex[id].level > s.ex[id].start && s.ex[id].level < 15, `${id} ${s.ex[id].level}`);
});
test('the demo code never touches storage', () => {
  assert.ok(!/localStorage|sessionStorage|indexedDB|caches|fetch\(/.test(readFileSync(new URL('../src/demo.js', import.meta.url), 'utf8')));
});
