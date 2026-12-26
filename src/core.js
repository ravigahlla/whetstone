// Pure training logic: no DOM, no storage, no clock. Everything here is unit tested.

export const clamp = (x, lo, hi) => Math.min(hi, Math.max(lo, x));

export function makeRng(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
export const int = (r, lo, hi) => lo + Math.floor(r() * (hi - lo + 1));
export const pick = (r, list) => list[Math.floor(r() * list.length)];
export function shuffle(r, list) {
  const a = [...list];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(r() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

// ---------- Dates (local calendar days as YYYY-MM-DD) ----------
export function dayKey(d) {
  const p = (n) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
}
const dayNumber = (key) => {
  const [y, m, d] = key.split('-').map(Number);
  return Math.round(Date.UTC(y, m - 1, d) / 86400000);
};
export const dayDiff = (from, to) => dayNumber(to) - dayNumber(from);
export const addDays = (key, n) => new Date((dayNumber(key) + n) * 86400000).toISOString().slice(0, 10);

// ---------- Adaptive difficulty ----------
export const MAX_LEVEL = 20;
// 75% is the balance point: above it gets harder, below it eases off.
export function nextLevel(level, score) {
  return Math.round(clamp(level + clamp((score - 0.75) * 2, -0.5, 0.5), 1, MAX_LEVEL) * 100) / 100;
}

// ---------- XP, ranks, streaks ----------
export const xpFor = (score, level) => Math.round(20 + 30 * clamp(score, 0, 1) + 2 * level);
export const SESSION_BONUS = 50;
export const GRITS = [
  { grit: 120, xp: 0 }, { grit: 220, xp: 300 }, { grit: 400, xp: 1000 },
  { grit: 800, xp: 2500 }, { grit: 1000, xp: 5000 }, { grit: 2000, xp: 9000 },
  { grit: 4000, xp: 16000 }, { grit: 6000, xp: 27000 }, { grit: 8000, xp: 42000 },
  { grit: 12000, xp: 65000 }, { grit: 30000, xp: 100000 },
];
export function rank(xp) {
  let i = 0;
  while (i + 1 < GRITS.length && xp >= GRITS[i + 1].xp) i++;
  const next = GRITS[i + 1] || null;
  return {
    index: i, grit: GRITS[i].grit, next,
    progress: next ? (xp - GRITS[i].xp) / (next.xp - GRITS[i].xp) : 1,
  };
}

export const STREAK_MIN = 3; // exercises needed for a day to count
export const MAX_FREEZES = 2;
export function recordStreakDay(s, today) {
  if (s.last && dayDiff(s.last, today) <= 0) return s;
  const missed = s.last ? dayDiff(s.last, today) - 1 : 0;
  const kept = s.last && missed <= s.freezes;
  const count = kept ? s.count + 1 : 1;
  let freezes = kept ? s.freezes - missed : s.freezes;
  if (count % 7 === 0) freezes = Math.min(MAX_FREEZES, freezes + 1);
  return { count, last: today, freezes, best: Math.max(s.best, count) };
}
export function liveStreak(s, today) {
  if (!s.last) return 0;
  return dayDiff(s.last, today) - 1 <= s.freezes ? s.count : 0;
}

// Picks exercises by skill, favouring those left longest. A short day covers three skills
// (always a focus drill and the month's emphasis); a long day adds a second exercise for that focus.
export function buildPlan(exercises, records, dueCards, rng, { length = 'standard' } = {}) {
  const last = (e) => records[e.id]?.last || '';
  // Whatever has been left longest comes first.
  const take = (test, n) => shuffle(rng, exercises.filter(test)).sort((a, b) => last(a).localeCompare(last(b))).slice(0, n).map((e) => e.id);
  const core = (skill, n) => take((e) => e.daily && e.skill === skill, n);
  return [
    ...(dueCards > 0 ? ['recall'] : []),
    ...core('memory', length === 'short' ? 1 : 2),
    ...core('calculation', length === 'long' ? 2 : 1),
    ...(length === 'long' ? take((e) => e.drill, 1) : []),
    ...core('focus', 1),
  ];
}

// ---------- Spaced repetition ----------
export function reviewCard(card, grade, today) {
  let { interval = 0, ease = 2.5, reps = 0, lapses = 0 } = card;
  if (grade === 'again') {
    lapses += reps > 0 ? 1 : 0;
    reps = 0; interval = 0; ease = Math.max(1.3, ease - 0.2);
  } else {
    const old = interval;
    if (reps === 0) interval = grade === 'easy' ? 3 : 1;
    else if (reps === 1) interval = grade === 'hard' ? 2 : grade === 'easy' ? 6 : 4;
    else interval = Math.round(old * (grade === 'hard' ? 1.2 : grade === 'easy' ? ease * 1.3 : ease));
    if (reps > 0) interval = Math.max(old + 1, interval);
    interval = Math.min(interval, 3650);
    if (grade === 'hard') ease = Math.max(1.3, ease - 0.15);
    if (grade === 'easy') ease += 0.1;
    reps += 1;
  }
  return { ...card, interval, ease, reps, lapses, due: addDays(today, interval), seen: true };
}
export function dueQueue(cards, today, newAllowance) {
  const review = cards.filter((c) => c.seen && dayDiff(c.due, today) >= 0);
  const fresh = cards.filter((c) => !c.seen).slice(0, Math.max(0, newAllowance));
  return [...review, ...fresh];
}

// ---------- Calculation ----------
// Works a problem out again from the text on screen, sharing no code with the generators.
export function solveText(text) {
  const n = text.match(/\d+/g).map(Number);
  if (text.startsWith('√')) return Math.sqrt(n[0]);
  if (text.includes('% of')) return (n[1] / 100) * n[0];
  if (text.includes('²')) return n[0] * n[0];
  if (text.includes('÷')) return n[0] / n[1];
  if (text.includes('−')) return n[0] - n[1];
  if (text.includes('×')) return n[0] * n[1] + (n[2] || 0);
  return n.reduce((a, b) => a + b, 0);
}
// Never lets a problem reach the screen unless the second method agrees.
function checked(make) {
  for (let i = 0; i < 20; i++) {
    const q = make();
    if (Math.abs(solveText(q.text) - q.answer) < 1e-6) return q;
  }
  throw new Error('No verified problem available');
}
export function genArithmetic(level, r) {
  const kinds = ['add', 'sub'];
  if (level >= 2) kinds.push('table');
  if (level >= 4) kinds.push('mul1', 'div');
  if (level >= 7) kinds.push('pct', 'chain');
  if (level >= 9) kinds.push('mul2', 'square');
  if (level >= 14) kinds.push('mul3');
  const kind = pick(r, kinds.slice(-5));
  return { ...checked(() => problem(kind, level, r)), kind };
}
function problem(kind, L, r) {
  const top = L < 3 ? 40 : L < 6 ? 99 : L < 12 ? 999 : 9999;
  const low = L < 3 ? 5 : L < 6 ? 12 : L < 12 ? 100 : 1000;
  let a = int(r, low, top), b = int(r, low, top);
  switch (kind) {
    case 'add': return { text: `${a} + ${b}`, answer: a + b };
    case 'sub': if (b > a) [a, b] = [b, a]; return { text: `${a} − ${b}`, answer: a - b };
    case 'table': a = int(r, 3, 12); b = int(r, 3, 12); return { text: `${a} × ${b}`, answer: a * b };
    case 'mul1': a = int(r, 13, L < 9 ? 99 : 499); b = int(r, 3, 9); return { text: `${a} × ${b}`, answer: a * b };
    case 'div': b = int(r, 3, L < 9 ? 12 : 25); a = int(r, 6, L < 9 ? 25 : 60); return { text: `${a * b} ÷ ${b}`, answer: a };
    case 'pct': a = pick(r, [5, 10, 15, 20, 25, 30, 40, 60, 75]); b = int(r, 2, L < 12 ? 20 : 60) * 20; return { text: `${a}% of ${b}`, answer: (a * b) / 100 };
    case 'chain': a = int(r, 4, 15); b = int(r, 4, 12); { const c = int(r, 5, 60); return { text: `${a} × ${b} + ${c}`, answer: a * b + c }; }
    case 'square': a = int(r, 13, L < 14 ? 60 : 99); return { text: `${a}²`, answer: a * a };
    case 'mul2': a = int(r, 11, L < 13 ? 49 : 99); b = int(r, 11, L < 13 ? 29 : 99); return { text: `${a} × ${b}`, answer: a * b };
    default: a = int(r, 101, 999); b = int(r, 11, 99); return { text: `${a} × ${b}`, answer: a * b };
  }
}
export const sprintTarget = (level, seconds) => seconds / (3 + 0.4 * level);

export const genEstimate = (level, r) => checked(() => estimateProblem(level, r));
function estimateProblem(level, r) {
  const big = level < 5 ? 99 : level < 11 ? 999 : 9999;
  const kind = pick(r, level < 4 ? ['mul', 'sum'] : ['mul', 'sum', 'div', 'root', 'pct']);
  if (kind === 'sum') {
    const xs = Array.from({ length: level < 8 ? 4 : 6 }, () => int(r, Math.ceil(big / 9), big));
    return { text: xs.join(' + '), answer: xs.reduce((a, b) => a + b, 0) };
  }
  if (kind === 'div') { const a = int(r, 2000, 90000), b = int(r, 12, 98); return { text: `${a} ÷ ${b}`, answer: a / b }; }
  if (kind === 'root') { const a = int(r, 200, level < 11 ? 9999 : 250000); return { text: `√${a}`, answer: Math.sqrt(a) }; }
  if (kind === 'pct') { const a = int(r, 11, 94), b = int(r, 120, 9800); return { text: `${a}% of ${b}`, answer: (a * b) / 100 }; }
  const a = int(r, Math.ceil(big / 9), big), b = int(r, 12, 99);
  return { text: `${a} × ${b}`, answer: a * b };
}
// Full marks inside the tolerance, falling to zero at five times it.
export const estimateTolerance = (level) => Math.max(0.02, 0.1 - 0.005 * (level - 1));
export function estimateScore(guess, answer, level) {
  const tol = estimateTolerance(level);
  const err = Math.abs(guess - answer) / answer;
  return err <= tol ? 1 : clamp(1 - (err - tol) / (4 * tol), 0, 1);
}

// ---------- Logic: syllogisms, checked against every possible world ----------
// A "world" is the set of non-empty regions of a Venn diagram, held as a bitmask.
// Every group is assumed to have at least one member (the app says so).
const FORMS = ['all', 'no', 'some', 'somenot'];
function regionMasks(n) {
  return Array.from({ length: n }, (_, t) => {
    let m = 0;
    for (let region = 0; region < 1 << n; region++) if (region & (1 << t)) m |= 1 << region;
    return m;
  });
}
function holds(st, world, masks) {
  const both = world & masks[st.a] & masks[st.b], only = world & masks[st.a] & ~masks[st.b];
  if (st.form === 'all') return only === 0;
  if (st.form === 'no') return both === 0;
  if (st.form === 'some') return both !== 0;
  return only !== 0;
}
export function judgeSyllogism(premises, conclusion, n) {
  const masks = regionMasks(n);
  const worlds = 2 ** (1 << n);
  let consistent = false, counter = null, counterSize = 99;
  for (let w = 1; w < worlds; w++) {
    if (masks.some((m) => (w & m) === 0)) continue;
    if (!premises.every((p) => holds(p, w, masks))) continue;
    consistent = true;
    if (!holds(conclusion, w, masks)) {
      let size = 0;
      for (let x = w; x; x &= x - 1) size++;
      if (size < counterSize) { counter = w; counterSize = size; }
    }
  }
  return { consistent, valid: consistent && counter === null, counter };
}
export function sentence(st, terms) {
  const A = terms[st.a], B = terms[st.b];
  return { all: `All ${A} are ${B}`, no: `No ${A} are ${B}`, some: `Some ${A} are ${B}`, somenot: `Some ${A} are not ${B}` }[st.form];
}
function describeWorld(world, terms) {
  const out = [];
  for (let region = 1; region < 1 << terms.length; region++) {
    if (!(world & (1 << region))) continue;
    const yes = terms.filter((_, t) => region & (1 << t));
    const no = terms.filter((_, t) => !(region & (1 << t)));
    out.push(`something in ${yes.join(' and ')}${no.length ? ` but not ${no.join(' or ')}` : ''}`);
  }
  return out.join('; ');
}
export function genSyllogism(level, r, termSets) {
  const n = level >= 9 ? 4 : 3;
  const terms = shuffle(r, pick(r, termSets)).slice(0, n);
  const wantValid = r() < 0.5;
  for (;;) {
    const premises = [];
    for (let i = 0; i + 1 < n; i++) {
      const flip = r() < 0.4;
      premises.push({ form: pick(r, FORMS), a: flip ? i + 1 : i, b: flip ? i : i + 1 });
    }
    const flip = r() < 0.4;
    const conclusion = { form: pick(r, FORMS), a: flip ? n - 1 : 0, b: flip ? 0 : n - 1 };
    const verdict = judgeSyllogism(premises, conclusion, n);
    if (!verdict.consistent || verdict.valid !== wantValid) continue;
    return {
      premises: shuffle(r, premises).map((p) => sentence(p, terms)),
      conclusion: sentence(conclusion, terms), valid: verdict.valid,
      why: verdict.valid
        ? 'There is no possible arrangement where the premises are true and the conclusion is false.'
        : `Counterexample: suppose there is only ${describeWorld(verdict.counter, terms)}. Every premise holds, yet the conclusion fails.`,
    };
  }
}

// ---------- Logic: conditionals, checked by truth table ----------
const CONDITIONALS = [
  { make: (p, q) => `If ${p[0]}, then ${q[0]}`, test: (p, q) => !p || q, min: 1 },
  { make: (p, q) => `${cap(p[0])} only if ${q[0]}`, test: (p, q) => !p || q, min: 3 },
  { make: (p, q) => `${cap(q[0])} unless ${p[0]}`, test: (p, q) => p || q, min: 5 },
  { make: (p, q) => `${cap(p[0])} if and only if ${q[0]}`, test: (p, q) => p === q, min: 7 },
];
export const cap = (s) => s[0].toUpperCase() + s.slice(1);
export function genConditional(level, r, propositions) {
  const [p, q] = shuffle(r, propositions);
  const rule = pick(r, CONDITIONALS.filter((c) => c.min <= level));
  const aboutP = r() < 0.5, factTrue = r() < 0.5, claimTrue = r() < 0.5;
  const worlds = [[true, true], [true, false], [false, true], [false, false]]
    .filter(([x, y]) => rule.test(x, y) && (aboutP ? x : y) === factTrue);
  const claim = ([x, y]) => (aboutP ? y : x) === claimTrue;
  const valid = worlds.every(claim);
  const [fact, target] = aboutP ? [p, q] : [q, p];
  const say = (prop, truth) => cap(prop[truth ? 0 : 1]);
  const counter = worlds.find((w) => !claim(w));
  return {
    premises: [rule.make(p, q), say(fact, factTrue)],
    conclusion: say(target, claimTrue), valid,
    why: valid
      ? 'The rule and the fact together leave no other possibility.'
      : `The rule still allows this: ${p[counter[0] ? 0 : 1]}, and ${q[counter[1] ? 0 : 1]}.`,
  };
}

// ---------- Logic: ordering puzzles with exactly one solution ----------
export function permutations(list) {
  if (list.length <= 1) return [list];
  return list.flatMap((x, i) => permutations([...list.slice(0, i), ...list.slice(i + 1)]).map((p) => [x, ...p]));
}
const ORDINALS = ['first', 'second', 'third', 'fourth', 'fifth', 'sixth'];
export const ordinal = (i) => ORDINALS[i];
export function checkClue(c, order) {
  const a = order.indexOf(c.a), b = order.indexOf(c.b);
  switch (c.type) {
    case 'before': return a < b;
    case 'next': return b === a + 1;
    case 'gap': return Math.abs(a - b) === 2;
    case 'notadjacent': return Math.abs(a - b) !== 1;
    default: return a !== c.pos;
  }
}
const clueText = (c) => ({
  before: `${c.a} finished before ${c.b}`,
  next: `${c.b} finished immediately after ${c.a}`,
  gap: `Exactly one person finished between ${c.a} and ${c.b}`,
  notadjacent: `${c.a} and ${c.b} did not finish next to each other`,
  notpos: `${c.a} did not finish ${ordinal(c.pos)}`,
}[c.type]);
export function genOrdering(level, r, names) {
  const n = level < 3 ? 3 : level < 7 ? 4 : level < 13 ? 5 : 6;
  const people = shuffle(r, names).slice(0, n);
  const all = permutations(people);
  const truth = pick(r, all);
  const pool = [];
  for (const a of people) {
    for (const b of people) {
      if (a === b) continue;
      pool.push({ type: 'before', a, b });
      if (level < 13) pool.push({ type: 'next', a, b });
      if (level >= 4 && a < b) pool.push({ type: 'gap', a, b }, { type: 'notadjacent', a, b });
    }
    for (let pos = 0; pos < n; pos++) pool.push({ type: 'notpos', a, pos });
  }
  let clues = [], left = all;
  for (const c of shuffle(r, pool)) {
    if (left.length === 1) break;
    if (!checkClue(c, truth)) continue;
    const next = left.filter((o) => checkClue(c, o));
    if (next.length < left.length) { clues.push(c); left = next; }
  }
  for (const c of [...clues]) {
    const without = clues.filter((x) => x !== c);
    if (all.filter((o) => without.every((x) => checkClue(x, o))).length === 1) clues = without;
  }
  const solutions = all.filter((o) => clues.every((c) => checkClue(c, o)));
  if (solutions.length !== 1) throw new Error('Puzzle is not uniquely solvable');
  const pos = int(r, 0, n - 1);
  return { people, clues, clueTexts: shuffle(r, clues.map(clueText)), question: `Who finished ${ordinal(pos)}?`, answer: truth[pos], order: truth };
}

// ---------- Discernment: weighing evidence ----------
const pctText = (x) => `${Math.round(x * 1000) / 10}%`;
export function genEvidence(level, r, scenarios) {
  if (r() < 0.25) {
    const base = pick(r, [1, 2, 4, 5, 10]), rise = pick(r, [20, 50, 100, 200]);
    const extra = (base * rise) / 100 * 10;
    const options = distinctOptions(r, extra, [rise * 10, base * 10 + extra, extra * 10, extra * 5]);
    return {
      text: `A headline says a food “raises your risk of an illness by ${rise}%”. Without it, ${base} in 1,000 people get the illness. How many extra cases is that per 10,000 people?`,
      options: options.map(String), answer: String(extra),
      why: `The baseline is ${base * 10} in 10,000. A ${rise}% rise on ${base * 10} is ${extra} more. Always ask: ${rise}% of what?`,
    };
  }
  const s = pick(r, scenarios);
  const base = pick(r, level < 6 ? [0.01, 0.05, 0.1, 0.2] : [0.002, 0.01, 0.02, 0.03, 0.15]);
  const hit = pick(r, [0.8, 0.9, 0.95, 0.99]), fa = pick(r, level < 6 ? [0.05, 0.1, 0.2] : [0.01, 0.03, 0.05, 0.08]);
  const truePos = base * hit, falsePos = (1 - base) * fa;
  const post = truePos / (truePos + falsePos);
  const answer = Math.max(1, Math.round(post * 100));
  const wrong = [hit * 100, (1 - fa) * 100, base * 100, post * 200, post * 50, 50, 25, 75].map(Math.round);
  const options = distinctOptions(r, answer, wrong, 6);
  const T = 10000, tp = Math.round(T * truePos), fp = Math.round(T * falsePos);
  return {
    text: `${s.base(pctText(base))} ${s.hit(pctText(hit))} ${s.fa(pctText(fa))} ${s.ask}`,
    options: options.map((o) => `About ${o}%`), answer: `About ${answer}%`,
    why: `Picture 10,000 cases. ${tp} are real and flagged; ${fp} are false alarms. So ${tp} out of ${tp + fp} flags are real: about ${answer}%.`,
  };
}
function distinctOptions(r, answer, candidates, minGap = 0) {
  const out = [answer];
  for (const c of candidates) {
    if (out.length === 4) break;
    if (c > 0 && (minGap === 0 || c < 100) && out.every((o) => Math.abs(o - c) > minGap)) out.push(c);
  }
  return out.sort((a, b) => a - b);
}

// ---------- Focus ----------
export function nbackMode(level) {
  const modes = [[1, true], [2, false], [2, true], [3, false], [3, true], [4, false], [4, true], [5, false], [5, true], [6, true]];
  const [n, dual] = modes[clamp(Math.floor((level - 1) / 2), 0, modes.length - 1)];
  return { n, dual };
}
export const LETTERS = ['C', 'H', 'K', 'L', 'Q', 'R', 'S', 'T'];
function nbackStream(n, trials, size, targets, r) {
  const hits = new Set(shuffle(r, Array.from({ length: trials }, (_, i) => i + n)).slice(0, targets));
  const out = [];
  for (let i = 0; i < trials + n; i++) {
    if (hits.has(i)) { out.push(out[i - n]); continue; }
    let v = int(r, 0, size - 1);
    while (i >= n && v === out[i - n]) v = int(r, 0, size - 1);
    out.push(v);
  }
  return out;
}
export function genNback(n, r, trials = 20, targets = 6) {
  return { positions: nbackStream(n, trials, 9, targets, r), letters: nbackStream(n, trials, LETTERS.length, targets, r) };
}
export function scoreNback(seq, presses, n) {
  let hits = 0, targets = 0, falseAlarms = 0;
  for (let i = n; i < seq.length; i++) {
    const target = seq[i] === seq[i - n];
    if (target) targets++;
    if (presses.has(i)) target ? hits++ : falseAlarms++;
  }
  return { hits, targets, falseAlarms, score: targets ? clamp((hits - falseAlarms) / targets, 0, 1) : 0 };
}
export function genHold(r, blocks = 6) {
  const out = [];
  for (let b = 0; b < blocks; b++) {
    let block = shuffle(r, [1, 2, 3, 4, 5, 6, 7, 8, 9]);
    while (out.length && block[0] === out[out.length - 1]) block = shuffle(r, block);
    out.push(...block);
  }
  return out;
}
// Multiplying means neither "always tap" nor "never tap" can score.
export function scoreHold(digits, reactions) {
  let go = 0, goHit = 0, stop = 0, stopHeld = 0;
  const times = [];
  digits.forEach((d, i) => {
    const rt = reactions[i];
    if (d === 3) { stop++; if (rt == null) stopHeld++; }
    else { go++; if (rt != null) { goHit++; times.push(rt); } }
  });
  const mean = times.length ? times.reduce((a, b) => a + b, 0) / times.length : 0;
  const sd = times.length ? Math.sqrt(times.reduce((a, b) => a + (b - mean) ** 2, 0) / times.length) : 0;
  return { score: (goHit / go) * (stopHeld / stop), slips: stop - stopHeld, stops: stop, missed: go - goHit, mean, sd };
}

// ---------- Memory ----------
export const vaultLength = (level) => 3 + Math.round(level * 1.5);
export const palaceLength = (level) => 4 + Math.floor(level * 0.8);
export function genDigits(n, r) {
  const out = [];
  while (out.length < n) {
    const d = int(r, 0, 9);
    if (d !== out[out.length - 1]) out.push(d);
  }
  return out;
}
export const positionScore = (truth, given) => truth.filter((x, i) => x === given[i]).length / truth.length;

// ---------- Monthly check: the same fixed tasks every time, so results compare ----------
export const CHECK_EVERY = 30;
export function startLevels(c) {
  const lv = (x) => Math.round(clamp(x, 1, 12) * 10) / 10;
  const calc = 6 * (c.calc / sprintTarget(6, 60));
  return {
    vault: lv((c.digits - 3) / 1.5), palace: lv(Math.min(6, (c.digits - 3) / 1.5)),
    sprint: lv(calc), estimate: lv(calc - 1),
    nback: c.focus >= 75 ? 5 : c.focus >= 50 ? 3 : 1, hold: c.focus >= 50 ? 3 : 1,
  };
}
export const planMonth = (start, today) => clamp(Math.floor(dayDiff(start, today) / CHECK_EVERY) + 1, 1, 12);
// Goals for the end of a month: start from the baseline, and stay ahead of the latest result.
const DIGIT_GAIN = [1, 1, 2, 2, 3, 3, 4, 4, 5, 5, 6, 6];
export function monthTargets(checks, month) {
  const base = checks[0], last = checks[checks.length - 1];
  const ahead = (from, now, step, max) => Math.min(max, Math.max(from, now + step));
  return {
    digits: ahead(base.digits + DIGIT_GAIN[month - 1], last.digits, 1, 20),
    calc: ahead(Math.ceil(base.calc * (1 + 0.07 * month)), last.calc, 1, 60),
    focus: ahead(Math.min(95, base.focus + 3 * month), last.focus, 0, 100),
  };
}

// ---------- Understanding speech ----------
const UNITS = { zero: 0, oh: 0, o: 0, one: 1, won: 1, two: 2, to: 2, too: 2, three: 3, four: 4, for: 4, five: 5, six: 6, seven: 7, eight: 8, ate: 8, nine: 9 };
const TEENS = { ten: 10, eleven: 11, twelve: 12, thirteen: 13, fourteen: 14, fifteen: 15, sixteen: 16, seventeen: 17, eighteen: 18, nineteen: 19 };
const TENS = { twenty: 20, thirty: 30, forty: 40, fifty: 50, sixty: 60, seventy: 70, eighty: 80, ninety: 90 };
const tokens = (text) => text.toLowerCase().replace(/(\d),(?=\d{3})/g, '$1').replace(/[’']/g, '').split(/[^a-z0-9.]+/).map((t) => t.replace(/\.+$/, '')).filter(Boolean);
export function spokenNumber(text) {
  let sum = 0, part = 0, found = false;
  for (const t of tokens(text)) {
    const v = /^\d+(\.\d+)?$/.test(t) ? Math.round(Number(t)) : UNITS[t] ?? TEENS[t] ?? TENS[t];
    if (v !== undefined) { part += v; found = true; }
    else if (t === 'hundred') { part = (part || 1) * 100; found = true; }
    else if (t === 'thousand') { sum += (part || 1) * 1000; part = 0; found = true; }
  }
  return found ? sum + part : null;
}
export function spokenDigits(text) {
  let out = '', tens = null;
  const flush = () => { if (tens !== null) out += tens; tens = null; };
  for (const t of tokens(text)) {
    if (/^\d+$/.test(t)) { flush(); out += t; }
    else if (t in TENS) { flush(); tens = TENS[t]; }
    else if (t in UNITS) { if (tens !== null && UNITS[t]) { out += tens + UNITS[t]; tens = null; } else { flush(); out += UNITS[t]; } }
    else if (t in TEENS) { flush(); out += TEENS[t]; }
  }
  flush();
  return out;
}
export function matchOption(text, options) {
  const plain = (x) => ` ${x.toLowerCase().replace(/[’']/g, '').replace(/does not/g, 'doesnt').replace(/[^a-z0-9]+/g, ' ').trim()} `;
  const said = plain(text);
  const hits = options.map((o, i) => [i, plain(o)]).filter(([, o]) => said.includes(o) || said.includes(` ${o.replace(/^ it /, '')}`));
  if (hits.length) return hits.sort((a, b) => b[1].length - a[1].length)[0][0];
  const n = spokenNumber(text);
  const same = n === null ? [] : options.map((o, i) => [i, o.match(/\d+/)]).filter(([, m]) => m && Number(m[0]) === n);
  return same.length === 1 ? same[0][0] : -1;
}

// ---------- Deep Focus: lengthen only once the shorter block is comfortable ----------
export function suggestFocus(done) {
  if ((done[50] || 0) > 0 || (done[25] || 0) >= 8) return 50;
  return (done[25] || 0) > 0 || (done[10] || 0) >= 5 ? 25 : 10;
}

// Steady Breath grows towards the 13 minutes a day used in a published trial.
export function suggestBreath(done) {
  if ((done[13] || 0) > 0 || (done[10] || 0) >= 10) return 13;
  return (done[10] || 0) > 0 || (done[5] || 0) >= 10 ? 10 : 5;
}

// ---------- Missed sums: asked again after 1, 3, 7 and 16 days ----------
const SUM_GAPS = [1, 3, 7, 16];
export function addMissed(list, items, today) {
  const fresh = [...new Map(items.map(({ text, answer }) => [text, { text, answer, step: 0, due: addDays(today, SUM_GAPS[0]) }])).values()];
  return [...list.filter((x) => !fresh.some((f) => f.text === x.text)), ...fresh].slice(-60);
}
export const dueSums = (list, today) => list.filter((x) => dayDiff(x.due, today) >= 0).slice(0, 5);
export function reviewSum(list, text, ok, today) {
  return list.flatMap((x) => {
    if (x.text !== text) return [x];
    const step = ok ? x.step + 1 : 0;
    return step < SUM_GAPS.length ? [{ ...x, step, due: addDays(today, SUM_GAPS[step]) }] : [];
  });
}

// ---------- Report ----------
// Keeps a running tally that leans towards recent answers.
export function tally(old, ok) {
  const t = old || { n: 0, right: 0 };
  const k = t.n >= 40 ? 0.5 : 1;
  return { n: t.n * k + 1, right: t.right * k + (ok ? 1 : 0) };
}
// The average level of several exercises on each day any of them was played.
export function skillSeries(records) {
  const now = records.map((r) => r?.start ?? 1);
  const events = records.flatMap((r, i) => (r?.history || []).map(([d, level]) => ({ d, level, i })));
  events.sort((a, b) => a.d.localeCompare(b.d));
  const out = new Map();
  for (const e of events) {
    now[e.i] = e.level;
    out.set(e.d, now.reduce((a, b) => a + b, 0) / now.length);
  }
  return [...out].map(([d, level]) => ({ d, level }));
}
const TOPICS = {
  add: 'addition', sub: 'subtraction', table: 'times tables', mul1: 'multiplying by one digit', div: 'division', pct: 'percentages',
  chain: 'multi-step sums', mul2: 'two-digit multiplication', square: 'squares', mul3: 'three-digit multiplication',
};
// Finds weak spots only where there is enough data to say something.
export function weakSpots(all, records, detail, today) {
  const exercises = all.filter((e) => !e.extra), extras = all.filter((e) => e.extra).map((e) => e.id);
  const found = [];
  const played = exercises.filter((e) => e.rated && (records[e.id]?.plays || 0) >= 3);
  const avg = played.reduce((a, e) => a + records[e.id].level, 0) / (played.length || 1);
  for (const e of played) {
    const { level, history, last } = records[e.id];
    const recent = history.slice(-5), score = recent.reduce((a, h) => a + h[2], 0) / recent.length;
    const away = dayDiff(last, today);
    if (score < 0.6) found.push({ id: e.id, weight: 3 + (0.6 - score) * 5, title: e.name, why: `Your last ${recent.length} rounds averaged ${Math.round(score * 100)}%, below the 75% that moves you up.` });
    else if (played.length >= 3 && avg - level >= 1.5) found.push({ id: e.id, weight: 1 + avg - level, title: e.name, why: `Level ${level.toFixed(1)}, against an average of ${avg.toFixed(1)} across your exercises.` });
    else if (history.length >= 8 && level < MAX_LEVEL && level - history[history.length - 8][1] < 0.1) found.push({ id: e.id, weight: 1.5, title: e.name, why: 'Your level hasn’t risen in your last 8 rounds. A change of technique may help more than repetition.' });
    else if (away >= 10) found.push({ id: e.id, weight: 1, title: e.name, why: `You haven’t trained this for ${away} days.` });
  }
  for (const [key, t] of Object.entries(detail)) {
    const [id, topic] = key.split(':'), rate = t.right / t.n;
    if (extras.includes(id)) continue;
    if (t.n >= 8 && rate < 0.65) found.push({ id, weight: 2.5 + (0.65 - rate) * 3, title: cap(TOPICS[topic] || topic), why: `You get ${Math.round(rate * 100)}% of these right.` });
  }
  return { spots: found.sort((a, b) => b.weight - a.weight).slice(0, 4), enough: played.length >= 3 };
}

// ---------- Number code (Major System) ----------
// The coded sounds in one of our picture words, by spelling: 'tyre' gives [['t', 1], ['r', 4]].
const CODE = { s: 0, z: 0, t: 1, d: 1, n: 2, m: 3, r: 4, l: 5, sh: 6, ch: 6, j: 6, ck: 7, k: 7, c: 7, g: 7, f: 8, v: 8, p: 9, b: 9 };
export const codeSounds = (word) => (word.toLowerCase().replace(/mb$/, 'm').match(/sh|ch|ck|[a-z]/g) || []).filter((x) => x in CODE).map((x) => [x, CODE[x]]);

// ---------- The bell that starts and ends timed sessions, as a WAV file ----------
export function bellWav({ rate = 22050, seconds = 3, pitch = 660, level = 1 } = {}) {
  const n = rate * seconds, bytes = new Uint8Array(44 + n * 2), view = new DataView(bytes.buffer);
  const word = (at, s) => { for (let i = 0; i < s.length; i++) bytes[at + i] = s.charCodeAt(i); };
  word(0, 'RIFF'); view.setUint32(4, 36 + n * 2, true); word(8, 'WAVEfmt '); view.setUint32(16, 16, true);
  view.setUint16(20, 1, true); view.setUint16(22, 1, true); view.setUint32(24, rate, true); view.setUint32(28, rate * 2, true);
  view.setUint16(32, 2, true); view.setUint16(34, 16, true); word(36, 'data'); view.setUint32(40, n * 2, true);
  for (let i = 0; i < n; i++) {
    const t = i / rate, fade = Math.min(1, t / 0.005) * Math.min(1, (seconds - t) / 0.05);
    const tone = 0.5 * Math.sin(2 * Math.PI * pitch * t) * Math.exp(-1.6 * t) + 0.2 * Math.sin(2 * Math.PI * pitch * 2 * t) * Math.exp(-2.6 * t) + 0.1 * Math.sin(2 * Math.PI * pitch * 3.01 * t) * Math.exp(-4 * t);
    view.setInt16(44 + i * 2, Math.round(32767 * level * fade * tone), true);
  }
  return bytes;
}

// ---------- Helper bell: a soft reminder in Steady Breath that fades out over time ----------
export const BELL_STAGES = [30, 60, 120, 0]; // seconds between bells; 0 is no bell
export const BELL_SESSIONS = 5;
// The stage to suggest next, or null to stay put. Only ever a suggestion.
export const nextBell = ({ every, sessions }) => (every && sessions >= BELL_SESSIONS ? BELL_STAGES[BELL_STAGES.indexOf(every) + 1] : null);
// When to ring, in ms from the start. Uneven, so it can't be anticipated, and never close to the end bell.
export function bellTimes(minutes, every, rng) {
  const times = [], last = minutes * 60000 - 15000;
  if (!every) return times;
  for (let t = 0; ;) {
    t += every * 1000 * (0.75 + rng() * 0.5);
    if (t > last) return times;
    times.push(Math.round(t));
  }
}
