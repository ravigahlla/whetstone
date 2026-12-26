import test from 'node:test';
import assert from 'node:assert/strict';
import * as C from '../src/core.js';
import * as D from '../src/content.js';
import { freshState, validState, migrate } from '../src/store.js';
import { EXERCISES, byId } from '../src/exercises.js';

const levels = Array.from({ length: 20 }, (_, i) => i + 1);

test('dates cross month, year and leap boundaries', () => {
  assert.equal(C.addDays('2026-12-31', 1), '2027-01-01');
  assert.equal(C.addDays('2028-02-28', 1), '2028-02-29');
  assert.equal(C.dayDiff('2026-12-24', '2027-01-03'), 10);
});

test('level holds at 75%, moves with performance and stays in range', () => {
  assert.equal(C.nextLevel(5, 0.75), 5);
  assert.equal(C.nextLevel(5, 1), 5.5);
  assert.equal(C.nextLevel(5, 0), 4.5);
  assert.equal(C.nextLevel(1, 0), 1);
  assert.equal(C.nextLevel(20, 1), 20);
});

test('streaks: consecutive, repeated, frozen, broken', () => {
  let s = { count: 0, last: null, freezes: 1, best: 0 };
  s = C.recordStreakDay(s, '2026-01-01');
  s = C.recordStreakDay(s, '2026-01-02');
  assert.equal(s.count, 2);
  assert.equal(C.recordStreakDay(s, '2026-01-02'), s);
  assert.equal(C.recordStreakDay(s, '2026-01-01'), s);
  assert.equal(C.liveStreak(s, '2026-01-04'), 2);
  s = C.recordStreakDay(s, '2026-01-04');
  assert.deepEqual([s.count, s.freezes], [3, 0]);
  assert.equal(C.liveStreak(s, '2026-01-06'), 0);
  s = C.recordStreakDay(s, '2026-01-06');
  assert.deepEqual([s.count, s.best], [1, 3]);
});

test('seven straight days earn a freeze, capped', () => {
  let s = { count: 0, last: null, freezes: 0, best: 0 };
  for (let i = 0; i < 28; i++) s = C.recordStreakDay(s, C.addDays('2026-01-01', i));
  assert.deepEqual([s.count, s.freezes], [28, C.MAX_FREEZES]);
});

test('cards: spacing grows, misses return today', () => {
  let c = { id: 'x', front: 'f', back: 'b' };
  let last = -1;
  for (let i = 0; i < 6; i++) { c = C.reviewCard(c, 'good', '2026-01-01'); assert.ok(c.interval > last); last = c.interval; }
  for (const g of ['hard', 'good', 'easy']) assert.ok(C.reviewCard(c, g, '2026-01-01').interval > c.interval);
  c = C.reviewCard(c, 'again', '2026-02-01');
  assert.deepEqual([c.due, c.lapses, c.reps], ['2026-02-01', 1, 0]);
  assert.equal(C.dueQueue([c, { id: 'n' }], '2026-01-31', 0).length, 0);
  assert.equal(C.dueQueue([c, { id: 'n' }], '2026-02-01', 5).length, 2);
});

test('arithmetic: displayed problem equals stored whole-number answer', () => {
  const r = C.makeRng(1);
  for (const L of levels) for (let i = 0; i < 400; i++) {
    const q = C.genArithmetic(L, r);
    const js = q.text.replace('−', '-').replace('×', '*').replace('÷', '/').replace('²', '**2').replace('% of', '/100*');
    const value = Function(`return ${js}`)(); // our own generated text
    assert.ok(Math.abs(value - q.answer) < 1e-6, q.text);
    assert.ok(Number.isInteger(q.answer) && q.answer >= 0, q.text);
  }
});

test('estimates score by closeness', () => {
  assert.equal(C.estimateScore(105, 100, 1), 1);
  assert.equal(C.estimateScore(300, 100, 1), 0);
  const mid = C.estimateScore(125, 100, 1);
  assert.ok(mid > 0 && mid < 1);
  const r = C.makeRng(2);
  for (const L of levels) for (let i = 0; i < 100; i++) assert.ok(C.genEstimate(L, r).answer > 0);
});

test('syllogism judge agrees with textbook forms', () => {
  const j = (p, c) => C.judgeSyllogism(p, c, 3).valid;
  const s = (form, a, b) => ({ form, a, b });
  assert.ok(j([s('all', 0, 1), s('all', 1, 2)], s('all', 0, 2)));      // Barbara
  assert.ok(j([s('no', 1, 2), s('all', 0, 1)], s('no', 0, 2)));        // Celarent
  assert.ok(j([s('all', 1, 2), s('some', 0, 1)], s('some', 0, 2)));    // Darii
  assert.ok(j([s('all', 0, 1), s('all', 1, 2)], s('some', 2, 0)));     // needs members
  assert.ok(!j([s('all', 0, 1), s('all', 2, 1)], s('all', 0, 2)));     // undistributed middle
  assert.ok(!j([s('some', 0, 1), s('some', 1, 2)], s('some', 0, 2)));
  assert.equal(C.judgeSyllogism([s('all', 0, 1), s('no', 0, 1)], s('all', 0, 2), 3).consistent, false);
});

test('deduction items are balanced and conditionals are right', () => {
  const r = C.makeRng(3);
  let valid = 0;
  for (let i = 0; i < 300; i++) valid += C.genSyllogism(1 + (i % 8), r, D.TERM_SETS).valid;
  assert.ok(valid > 110 && valid < 190);
  for (let i = 0; i < 5; i++) assert.equal(C.genSyllogism(12, r, D.TERM_SETS).premises.length, 3);
  const P = [['P', 'not-P'], ['Q', 'not-Q']];
  let checked = 0;
  for (let i = 0; i < 600; i++) {
    const c = C.genConditional(1, r, P);
    const [, x, y] = c.premises[0].match(/If (\w), then (\w)/);
    const expected = { [x]: y, [`Not-${y}`]: `Not-${x}` }[c.premises[1]];
    assert.equal(c.valid, c.conclusion === expected, JSON.stringify(c));
    checked++;
  }
  assert.equal(checked, 600);
});

test('ordering puzzles have exactly one solution and no spare clues', () => {
  const r = C.makeRng(4);
  for (const L of levels) for (let i = 0; i < 25; i++) {
    const p = C.genOrdering(L, r, D.NAMES);
    const fits = (clues) => C.permutations(p.people).filter((o) => clues.every((c) => C.checkClue(c, o)));
    assert.deepEqual(fits(p.clues), [p.order]);
    for (const c of p.clues) assert.ok(fits(p.clues.filter((x) => x !== c)).length > 1);
    assert.ok(p.people.includes(p.answer));
  }
});

test('evidence questions offer the answer once among distinct options', () => {
  const r = C.makeRng(5);
  for (const L of levels) for (let i = 0; i < 300; i++) {
    const q = C.genEvidence(L, r, D.EVIDENCE);
    assert.equal(q.options.filter((o) => o === q.answer).length, 1);
    assert.equal(new Set(q.options).size, q.options.length);
    assert.ok(q.options.length >= 3, JSON.stringify(q));
  }
});

test('n-back has the promised matches and guessing does not pay', () => {
  const r = C.makeRng(7);
  for (let n = 1; n <= 6; n++) for (let i = 0; i < 50; i++) {
    const g = C.genNback(n, r);
    for (const seq of [g.positions, g.letters]) {
      const matches = seq.map((v, k) => k).filter((k) => k >= n && seq[k] === seq[k - n]);
      assert.equal(matches.length, 6);
      assert.equal(C.scoreNback(seq, new Set(matches), n).score, 1);
      assert.equal(C.scoreNback(seq, new Set(seq.keys()), n).score, 0);
      assert.equal(C.scoreNback(seq, new Set(), n).score, 0);
    }
  }
});

test('hold: always or never tapping scores zero', () => {
  const d = C.genHold(C.makeRng(8));
  assert.equal(d.length, 54);
  assert.ok(d.every((x, i) => i === 0 || x !== d[i - 1]));
  assert.equal(C.scoreHold(d, d.map(() => 300)).score, 0);
  assert.equal(C.scoreHold(d, d.map(() => null)).score, 0);
  assert.equal(C.scoreHold(d, d.map((x) => (x === 3 ? null : 300))).score, 1);
});

test('content is well formed', () => {
  assert.equal(new Set(D.WORDS).size, D.WORDS.length);
  assert.ok(D.WORDS.length >= 2 * C.palaceLength(20));
  assert.ok(C.palaceLength(20) <= D.DEFAULT_PALACE.length);
  for (const [text, flaw, why, avoid] of D.ARGUMENTS) {
    assert.ok(text && why);
    for (const a of avoid) assert.ok(D.FLAWS.includes(a), a);
    assert.ok(!avoid.includes(flaw));
  }
});

test('backups are validated before import', () => {
  const s = freshState();
  assert.ok(validState(JSON.parse(JSON.stringify(s))));
  for (const bad of [null, [], {}, { ...s, xp: 'lots' }, { ...s, cards: [{}] }, { ...s, days: { nope: {} } }, { ...s, palace: [] }]) assert.equal(validState(bad), false);
});

test('baseline sets sensible levels and goals stay reachable', () => {
  const weak = { day: '2026-01-01', digits: 3, calc: 0, focus: 0 };
  const strong = { day: '2026-01-01', digits: 20, calc: 40, focus: 100 };
  assert.ok(Object.values(C.startLevels(weak)).every((v) => v === 1));
  const a = C.startLevels(weak), b = C.startLevels(strong);
  for (const k of Object.keys(a)) assert.ok(b[k] >= a[k] && b[k] <= 12);
  for (const c of [weak, strong]) for (let m = 1; m <= 12; m++) {
    const t = C.monthTargets([c], m);
    assert.ok(t.digits <= 20 && t.focus <= 100);
    assert.ok(t.focus >= c.focus);
  }
  assert.equal(C.planMonth('2026-01-01', '2026-01-30'), 1);
  assert.equal(C.planMonth('2026-01-01', '2026-01-31'), 2);
  assert.equal(C.planMonth('2026-01-01', '2028-01-01'), 12);
  assert.equal(D.YEAR.length, 12);
});

test('spoken answers are understood', () => {
  assert.equal(C.spokenNumber('1,024'), 1024);
  assert.equal(C.spokenNumber('Four hundred and twelve.'), 412);
  assert.equal(C.spokenNumber('two thousand three hundred forty-five'), 2345);
  assert.equal(C.spokenNumber('hello'), null);
  assert.equal(C.spokenDigits('4 0 7, 12'), '40712');
  assert.equal(C.spokenDigits('four oh seven twenty one ninety'), '4072190');
  const follow = ['It follows', 'It doesn’t follow'];
  assert.equal(C.matchOption('it follows', follow), 0);
  assert.equal(C.matchOption("it doesn't follow", follow), 1);
  assert.equal(C.matchOption('does not follow', follow), 1);
  assert.equal(C.matchOption('eighty percent', ['50', '60', '70', '80', '90', '99']), 3);
  assert.equal(C.matchOption('about 9%', ['About 9%', 'About 90%']), 0);
  assert.equal(C.matchOption('banana', follow), -1);
});

test('report: weak spots need evidence, and name the right thing', () => {
  const ex = ['a', 'b', 'c'].map((id) => ({ id, name: id.toUpperCase(), rated: true }));
  const rec = (level, score, last = '2026-02-01', n = 5) => ({ level, start: 1, plays: n, last, history: Array.from({ length: n }, (_, i) => ['2026-02-01', level - (n - i) * 0.2, score]) });
  const run = (r, d = {}, list = ex) => C.weakSpots(list, r, d, '2026-02-01');
  assert.deepEqual(run({}), { spots: [], enough: false });
  assert.deepEqual(run({ a: rec(5, 0.8), b: rec(5, 0.8), c: rec(5, 0.8) }), { spots: [], enough: true });
  assert.equal(run({ a: rec(5, 0.4), b: rec(5, 0.8), c: rec(5, 0.8) }).spots[0].id, 'a');
  assert.equal(run({ a: rec(8, 0.8), b: rec(8, 0.8), c: rec(3, 0.8) }).spots[0].id, 'c');
  assert.match(run({ a: rec(5, 0.8, '2026-01-10') }).spots[0].why, /22 days/);
  assert.equal(run({}, { 'sprint:pct': { n: 10, right: 4 } }).spots[0].title, 'Percentages');
  assert.equal(run({}, { 'sprint:pct': { n: 3, right: 0 } }).spots.length, 0);
  // Optional extras are never called weak spots.
  assert.equal(run({ a: rec(5, 0.2) }, { 'a:x': { n: 20, right: 1 } }, [{ ...ex[0], extra: true }]).spots.length, 0);
});

test('report: skill trend averages its exercises from their starting levels', () => {
  const r = [{ start: 3, history: [['2026-01-01', 4, 1]] }, { start: 5, history: [['2026-01-02', 6, 1]] }, undefined];
  assert.deepEqual(C.skillSeries(r), [{ d: '2026-01-01', level: 10 / 3 }, { d: '2026-01-02', level: 11 / 3 }]);
});

test('focus blocks lengthen with completed sessions', () => {
  assert.deepEqual([{}, { 10: 5 }, { 25: 1 }, { 25: 8 }].map(C.suggestFocus), [10, 25, 25, 50]);
});

test('number code: picture words spell their numbers, and every starter card has help', () => {
  const cards = freshState().cards;
  for (const c of cards) {
    const help = D.cardHelp(c);
    assert.ok(help?.why && help.hint, c.front);
    const n = c.front.match(/(\d+)\?$/)[1];
    if (help.kind === 'picture') {
      assert.equal(C.codeSounds(c.back).map((x) => x[1]).join(''), n, c.back);
      assert.doesNotMatch(help.hint, new RegExp(`\\b${c.back}\\b`, 'i'));
    } else {
      // The table and the card must teach the same sounds, and the spelling rule must agree.
      for (const x of D.NUMBER_CODE[n][0].split(', ')) { assert.match(c.back, new RegExp(`\\b${x}\\b`)); assert.equal(C.codeSounds(x)[0][1], Number(n)); }
    }
  }
  assert.equal(cards.filter((c) => D.cardHelp(c).kind === 'sound').length, 10);
  assert.equal(D.cardHelp({ id: 'u1', front: 'Picture for 4?', back: 'Mine' }), null);
  for (const [word, n] of [['moon', '32'], ['tyre', '14'], ['ball', '955']]) assert.equal(C.codeSounds(word).map((x) => x[1]).join(''), n);
});

test('every flaw offered has a plain meaning, and lesson links exist', () => {
  assert.deepEqual(Object.keys(D.FLAW_MEANINGS).sort(), [...D.FLAWS].sort());
  for (const t of Object.values(D.LESSON_FOR)) assert.ok(D.LESSONS.some((l) => l.title === t), t);
});

test('every session trains memory, calculation and focus, and never an extra', () => {
  for (const [length, n] of [['short', 3], ['standard', 4], ['long', 6]]) for (let i = 0; i < 50; i++) {
    const plan = C.buildPlan(EXERCISES, {}, 0, C.makeRng(i), { length });
    assert.equal(plan.length, n); assert.equal(new Set(plan).size, n);
    assert.deepEqual([...new Set(plan.map((id) => byId[id].skill))].sort(), Object.keys(D.SKILLS).sort());
    assert.ok(plan.includes('breath') && plan.every((id) => !byId[id].extra));
  }
  assert.equal(C.buildPlan(EXERCISES, {}, 3, C.makeRng(1), { length: 'short' })[0], 'recall');
  assert.ok(C.buildPlan(EXERCISES, { vault: { last: '2026-01-02' }, palace: { last: '2026-01-01' } }, 0, C.makeRng(1), { length: 'short' }).includes('palace'));
  assert.ok(D.YEAR.every((x) => x.skill in D.SKILLS));
});

test('missed sums return after 1, 3, 7 and 16 days, then retire', () => {
  let list = C.addMissed([], [{ text: '7 × 8', answer: 56 }, { text: '7 × 8', answer: 56 }], '2026-01-01');
  assert.equal(list.length, 1);
  assert.equal(C.dueSums(list, '2026-01-01').length, 0);
  let day = '2026-01-01';
  for (const gap of [1, 3, 7, 16]) {
    day = C.addDays(day, gap);
    assert.equal(C.dueSums(list, C.addDays(day, -1)).length, 0); assert.equal(C.dueSums(list, day).length, 1);
    list = C.reviewSum(list, '7 × 8', true, day);
  }
  assert.deepEqual(list, []);
  list = C.reviewSum([{ text: 'a', answer: 1, step: 2, due: day }], 'a', false, day);
  assert.deepEqual([list[0].step, list[0].due], [0, C.addDays(day, 1)]);
  assert.equal(C.addMissed([], Array.from({ length: 99 }, (_, i) => ({ text: `${i}`, answer: i })), day).length, 60);
});

test('breath sessions lengthen with practice', () => {
  assert.deepEqual([{}, { 5: 10 }, { 10: 1 }, { 10: 10 }, { 13: 1 }].map(C.suggestBreath), [5, 10, 10, 13, 13]);
});

test('progress saved before the refocus loads with nothing lost', () => {
  const { breathDone, missedSums, ...now } = freshState();
  const play = { level: 4, start: 2, plays: 3, best: 8, last: '2026-12-24', history: [['2026-12-24', 4, 0.8]] };
  const old = { ...now, xp: 900, calibration: { 80: { n: 10, right: 7 } }, factChecks: { Russia: 'ok' }, ex: { calibrate: play, vault: play },
    checks: [{ day: '2026-12-24', digits: 7, calc: 12, logic: 4, judgement: 3, focus: 60 }],
    days: { '2026-12-24': { plan: ['vault', 'calibrate', 'hold'], done: ['vault', 'calibrate'], xp: 80 } } };
  assert.equal(validState(old), false);
  const next = migrate(JSON.parse(JSON.stringify(old)));
  assert.ok(validState(next));
  assert.deepEqual(next.days['2026-12-24'].plan, ['vault', 'hold']);
  for (const k of ['xp', 'cards', 'ex', 'checks', 'streak', 'calibration', 'factChecks']) assert.deepEqual(next[k], old[k]);
  assert.deepEqual(migrate(next), next);
  for (const bad of [null, [], 'x', { days: [] }]) assert.equal(validState(migrate(bad)), false);
});

test('every training exercise states its evidence, and never as clinical proof', () => {
  for (const e of EXERCISES.filter((x) => !x.extra)) {
    const r = D.RESEARCH[e.id];
    assert.ok(r?.text && r.strength, e.id);
    for (const x of r.sources) assert.match(x.url, /^https:\/\//);
  }
  assert.doesNotMatch(JSON.stringify(D.RESEARCH), /clinically proven/i);
});

test('the bell is a valid sound file that is loud enough, never clips and fades out', () => {
  const b = C.bellWav(), v = new DataView(b.buffer), text = (a, z) => String.fromCharCode(...b.slice(a, z));
  assert.equal(text(0, 4) + text(8, 16) + text(36, 40), 'RIFFWAVEfmt data');
  assert.equal(v.getUint32(4, true), b.length - 8); assert.equal(v.getUint32(40, true), b.length - 44);
  let peak = 0;
  for (let i = 44; i < b.length; i += 2) peak = Math.max(peak, Math.abs(v.getInt16(i, true)));
  assert.ok(peak > 15000 && peak < 32000, String(peak)); assert.ok(Math.abs(v.getInt16(b.length - 2, true)) < 50);
});

test('helper bells are uneven, near the chosen gap, and clear of the end bell', () => {
  for (const minutes of [5, 10, 13]) for (const every of [30, 60, 120]) for (let seed = 1; seed <= 200; seed++) {
    const t = C.bellTimes(minutes, every, C.makeRng(seed)), gaps = t.map((x, i) => x - (t[i - 1] || 0));
    assert.ok(t.length >= 1 && gaps.every((g) => g >= every * 750 - 1 && g <= every * 1250 + 1), `${minutes} ${every} ${gaps}`);
    assert.ok(t.at(-1) <= minutes * 60000 - 15000 && minutes * 60000 - t.at(-1) <= 15000 + every * 1250);
    if (t.length > 2) assert.ok(new Set(gaps).size > 1);
  }
  assert.deepEqual(C.bellTimes(5, 0, Math.random), []);
});
test('the helper bell steps down only after five full sessions, and only as a suggestion', () => {
  assert.deepEqual([[30, 4], [30, 5], [60, 5], [120, 7], [0, 9]].map(([every, sessions]) => C.nextBell({ every, sessions })), [null, 60, 120, 0, null]);
});
test('the helper bell is softer and shorter than the start and end bell', () => {
  const peak = (b) => { const v = new DataView(b.buffer); let p = 0; for (let i = 44; i < b.length; i += 2) p = Math.max(p, Math.abs(v.getInt16(i, true))); return p; };
  const full = C.bellWav(), soft = C.bellWav({ seconds: 1.5, pitch: 440, level: 0.45 });
  assert.ok(peak(soft) < peak(full) * 0.6 && peak(soft) > 5000); assert.ok(soft.length < full.length * 0.6);
});
test('progress saved before the helper bell still loads, with the bell off', () => {
  const { bell, ...older } = freshState(), now = migrate(JSON.parse(JSON.stringify({ ...older, xp: 321, breathDone: { 5: 3 } })));
  assert.deepEqual(now.bell, { every: 0, sessions: 0 }); assert.equal(now.xp, 321); assert.ok(validState(now));
  for (const bad of [null, {}, { every: 5, sessions: 0 }, { every: 30, sessions: -1 }]) assert.equal(validState({ ...now, bell: bad }), false);
  assert.deepEqual(migrate({ ...now, bell: { every: 60, sessions: 2 } }).bell, { every: 60, sessions: 2 });
});
