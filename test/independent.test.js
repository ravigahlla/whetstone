// Reads the exact wording the user sees and solves it with separate code, then compares answers.
import test from 'node:test';
import assert from 'node:assert/strict';
import * as C from '../src/core.js';
import * as D from '../src/content.js';

function* subsets(list, i = 0, acc = []) {
  if (i === list.length) { yield acc; return; }
  yield* subsets(list, i + 1, acc);
  yield* subsets(list, i + 1, [...acc, list[i]]);
}
const read = (text, terms) => {
  const m = text.match(/^(All|No|Some) (.+?) are (not )?(.+)$/);
  assert.ok(terms.includes(m[2]) && terms.includes(m[4]), text);
  const [, quant, a, not, b] = m;
  return (world) => {
    const as = world.filter((x) => x.has(a));
    if (quant === 'All') return as.every((x) => x.has(b));
    if (quant === 'No') return !as.some((x) => x.has(b));
    return as.some((x) => (not ? !x.has(b) : x.has(b)));
  };
};
test('syllogisms: worded argument agrees with a set-based solver', () => {
  const r = C.makeRng(11);
  for (let i = 0; i < 400; i++) {
    const q = C.genSyllogism(1 + (i % 8), r, D.TERM_SETS);
    const set = D.TERM_SETS.find((s) => [...q.premises, q.conclusion].every((p) => s.filter((t) => p.includes(` ${t}`)).length >= 2));
    const terms = set.filter((t) => q.premises.some((p) => p.split(/ are (?:not )?|^(?:All|No|Some) /).includes(t)));
    assert.equal(terms.length, 3);
    const things = [...subsets(terms)].map((s) => new Set(s));
    const rules = q.premises.map((p) => read(p, terms)), claim = read(q.conclusion, terms);
    let valid = true, possible = false;
    for (const world of subsets(things)) {
      if (!terms.every((t) => world.some((x) => x.has(t))) || !rules.every((f) => f(world))) continue;
      possible = true;
      if (!claim(world)) { valid = false; break; }
    }
    assert.ok(possible);
    assert.equal(q.valid, valid, JSON.stringify(q));
  }
});

test('conditionals: every worded form agrees with a separate truth table', () => {
  const r = C.makeRng(12), P = [['p1', 'p0'], ['q1', 'q0']], seen = new Set();
  for (let i = 0; i < 4000; i++) {
    const c = C.genConditional(20, r, P), rule = c.premises[0].toLowerCase();
    const [x, y] = rule.match(/[pq]1/g).map((v) => v[0]);
    const form = rule.startsWith('if ') ? 'if' : rule.includes('if and only if') ? 'iff' : rule.includes('only if') ? 'only' : 'unless';
    seen.add(form);
    const truth = { if: (w) => !(w[x] && !w[y]), only: (w) => !(w[x] && !w[y]), iff: (w) => w[x] === w[y], unless: (w) => w[y] || w[x] }[form];
    const lit = (s) => (w) => w[s[0].toLowerCase()] === (s[1] === '1');
    const worlds = [0, 1, 2, 3].map((k) => ({ p: k > 1, q: k % 2 === 1 })).filter((w) => truth(w) && lit(c.premises[1])(w));
    assert.ok(worlds.length);
    assert.equal(c.valid, worlds.every(lit(c.conclusion)), JSON.stringify(c));
  }
  assert.equal(seen.size, 4);
});

test('races: worded clues lead to exactly the stored answer', () => {
  const r = C.makeRng(13), ord = ['first', 'second', 'third', 'fourth', 'fifth', 'sixth'];
  for (let L = 1; L <= 20; L++) for (let i = 0; i < 30; i++) {
    const p = C.genOrdering(L, r, D.NAMES);
    const rules = p.clueTexts.map((t) => {
      let m;
      if ((m = t.match(/^(\w+) finished before (\w+)$/))) return (o) => o[m[1]] < o[m[2]];
      if ((m = t.match(/^(\w+) finished immediately after (\w+)$/))) return (o) => o[m[1]] - o[m[2]] === 1;
      if ((m = t.match(/^Exactly one person finished between (\w+) and (\w+)$/))) return (o) => Math.abs(o[m[1]] - o[m[2]]) === 2;
      if ((m = t.match(/^(\w+) and (\w+) did not finish next to each other$/))) return (o) => Math.abs(o[m[1]] - o[m[2]]) !== 1;
      m = t.match(/^(\w+) did not finish (\w+)$/);
      return (o) => o[m[1]] !== ord.indexOf(m[2]);
    });
    const place = ord.indexOf(p.question.match(/finished (\w+)\?/)[1]), winners = [];
    const go = (o, k) => {
      if (k === p.people.length) { if (rules.every((f) => f(o))) winners.push(Object.keys(o).find((n) => o[n] === place)); return; }
      for (const n of p.people) if (!(n in o)) go({ ...o, [n]: k }, k + 1);
    };
    go({}, 0);
    assert.deepEqual(winners, [p.answer], JSON.stringify(p));
  }
});

test('evidence: answer agrees with Bayes worked from the wording', () => {
  const r = C.makeRng(14);
  for (let i = 0; i < 4000; i++) {
    const q = C.genEvidence(1 + (i % 20), r, D.EVIDENCE), n = q.text.match(/\d+(\.\d+)?/g).map(Number);
    if (q.text.startsWith('A headline')) { assert.equal(Number(q.answer), (n[1] * 10 * n[0]) / 100, q.text); continue; }
    const [prior, hit, alarm] = n.map((x) => x / 100), odds = (prior / (1 - prior)) * (hit / alarm);
    const shown = Number(q.answer.match(/\d+/)[0]);
    assert.ok(Math.abs(shown - (odds / (1 + odds)) * 100) <= 0.51, JSON.stringify(q));
    for (const o of q.options) if (o !== q.answer) assert.ok(Math.abs(Number(o.match(/\d+/)[0]) - shown) > 6);
  }
});
