import test from 'node:test';
import assert from 'node:assert/strict';
import * as C from '../src/core.js';
import * as D from '../src/content.js';
import { freshState, validState } from '../src/store.js';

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

test('calibration rewards honest confidence', () => {
  assert.equal(C.calibrationScore([C.brier(0.5, true), C.brier(0.5, false)]), 0.5);
  assert.ok(C.calibrationScore([C.brier(0.99, false)]) === 0);
  const expected = (say, truth) => truth * C.brier(say, true) + (1 - truth) * C.brier(say, false);
  assert.ok(expected(0.7, 0.7) < expected(0.99, 0.7) && expected(0.7, 0.7) < expected(0.5, 0.7));
  const r = C.makeRng(6);
  let t = 0;
  for (let i = 0; i < 1000; i++) t += C.genClaim(r, D.FACT_TABLES).truth;
  assert.ok(t > 420 && t < 580);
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
  for (const t of D.FACT_TABLES) assert.equal(new Set(t.rows.map((x) => x[0])).size, t.rows.length);
});

test('daily plan covers all five skills and favours neglected exercises', () => {
  const ex = [{ id: 'a', skill: 'memory', daily: true }, { id: 'b', skill: 'memory', daily: true }];
  assert.deepEqual(C.buildPlan(ex, { a: { last: '2026-01-02' }, b: { last: '2026-01-01' } }, 3, C.makeRng(1)), ['recall', 'b']);
});

test('backups are validated before import', () => {
  const s = freshState();
  assert.ok(validState(JSON.parse(JSON.stringify(s))));
  for (const bad of [null, [], {}, { ...s, xp: 'lots' }, { ...s, cards: [{}] }, { ...s, days: { nope: {} } }, { ...s, palace: [] }]) assert.equal(validState(bad), false);
});

test('session length changes the plan', () => {
  const ex = ['memory', 'calculation', 'logic', 'discernment', 'focus'].flatMap((skill) => [1, 2].map((n) => ({ id: skill + n, skill, daily: true })));
  const plan = (length) => C.buildPlan(ex, {}, 0, C.makeRng(1), { length, focus: 'logic' });
  assert.equal(plan('standard').length, 5);
  assert.equal(plan('short').length, 3);
  assert.ok(plan('short').some((id) => id.startsWith('logic')));
  assert.ok(plan('short').some((id) => id.startsWith('focus')));
  assert.equal(plan('long').filter((id) => id.startsWith('logic')).length, 2);
});

test('baseline sets sensible levels and goals stay reachable', () => {
  const weak = { day: '2026-01-01', digits: 3, calc: 0, logic: 0, judgement: 0, focus: 0 };
  const strong = { day: '2026-01-01', digits: 20, calc: 40, logic: 6, judgement: 4, focus: 100 };
  assert.ok(Object.values(C.startLevels(weak)).every((v) => v === 1));
  const a = C.startLevels(weak), b = C.startLevels(strong);
  for (const k of Object.keys(a)) assert.ok(b[k] >= a[k] && b[k] <= 12);
  for (const c of [weak, strong]) for (let m = 1; m <= 12; m++) {
    const t = C.monthTargets([c], m);
    assert.ok(t.digits <= 20 && t.logic <= 6 && t.judgement <= 4 && t.focus <= 100);
    for (const k of ['logic', 'judgement', 'focus']) assert.ok(t[k] >= c[k]);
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
  const run = (r, d = {}, c = {}) => C.weakSpots(ex, r, d, c, '2026-02-01');
  assert.deepEqual(run({}), { spots: [], enough: false });
  assert.deepEqual(run({ a: rec(5, 0.8), b: rec(5, 0.8), c: rec(5, 0.8) }), { spots: [], enough: true });
  assert.equal(run({ a: rec(5, 0.4), b: rec(5, 0.8), c: rec(5, 0.8) }).spots[0].id, 'a');
  assert.equal(run({ a: rec(8, 0.8), b: rec(8, 0.8), c: rec(3, 0.8) }).spots[0].id, 'c');
  assert.match(run({ a: rec(5, 0.8, '2026-01-10') }).spots[0].why, /22 days/);
  assert.equal(run({}, { 'sprint:pct': { n: 10, right: 4 } }).spots[0].title, 'Percentages');
  assert.equal(run({}, { 'sprint:pct': { n: 3, right: 0 } }).spots.length, 0);
  assert.equal(run({}, {}, { 90: { n: 12, right: 7 } }).spots[0].title, 'Overconfidence');
});

test('report: skill trend averages its exercises from their starting levels', () => {
  const r = [{ start: 3, history: [['2026-01-01', 4, 1]] }, { start: 5, history: [['2026-01-02', 6, 1]] }, undefined];
  assert.deepEqual(C.skillSeries(r), [{ d: '2026-01-01', level: 10 / 3 }, { d: '2026-01-02', level: 11 / 3 }]);
});

test('focus blocks lengthen with completed sessions', () => {
  assert.deepEqual([{}, { 10: 5 }, { 25: 1 }, { 25: 8 }].map(C.suggestFocus), [10, 25, 25, 50]);
});

test('facts marked wrong are never asked again', () => {
  const r = C.makeRng(21), wrong = { Russia: 'wrong', Gold: 'wrong', Canada: 'ok' };
  for (let i = 0; i < 3000; i++) assert.ok(C.genClaim(r, D.FACT_TABLES, wrong).facts.every((f) => wrong[f.name] !== 'wrong'));
  const all = Object.fromEntries(D.FACT_TABLES.flatMap((t) => t.rows.map((x) => [x[0], 'wrong'])));
  assert.throws(() => C.genClaim(r, D.FACT_TABLES, all));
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
