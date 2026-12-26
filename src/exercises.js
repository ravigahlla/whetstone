// Each exercise's run(ctx) resolves with { score 0..1, detail, best?, review? }.
import * as C from './core.js';
import * as D from './content.js';
import * as voice from './voice.js';
import { h, put, sleep, until, press, button, choose, keypad, timerBar, fastTap } from './ui.js';

const mean = (xs) => xs.reduce((a, b) => a + b, 0) / xs.length;
const plural = (n, one, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;
const track = (ctx, key, ok) => { ctx.state.detail[key] = C.tally(ctx.state.detail[key], ok); };
const count = (i, n) => `${i + 1} of ${n}`;

async function vault(ctx) {
  const { stage, signal, rng, level } = ctx;
  const n = C.vaultLength(level), scores = [], review = [];
  for (let round = 0; round < 3; round++) {
    const digits = C.genDigits(n, rng);
    const ms = n * 1800 + 2000;
    const ready = button('I’ve got it', null);
    const pairs = [];
    for (let i = 0; i < n; i += 2) pairs.push(h('span', {}, digits.slice(i, i + 2).join('')));
    put(stage, h('p', { class: 'count' }, count(round, 3)), timerBar(ms), h('div', { class: 'digits' }, pairs), ready);
    await Promise.race([sleep(signal, ms), press(signal, ready)]);
    // A quick sum pushes the digits out of your inner echo, so recall relies on memory.
    const a = C.int(rng, 12, 49), b = C.int(rng, 3, 9);
    await keypad(ctx, { head: h('p', { class: 'count' }, 'Quick sum first'), prompt: `${a} + ${b}`, max: 3 });
    const typed = await keypad(ctx, { head: h('p', { class: 'count' }, `Now the ${n} digits`), prompt: 'What was the number?', max: n, group: 2, digits: true });
    const given = [...typed].map(Number);
    scores.push(C.positionScore(digits, given));
    review.push({ q: digits.join('').replace(/(..)(?=.)/g, '$1 '), yours: typed.replace(/(..)(?=.)/g, '$1 '), ok: scores[round] === 1 });
  }
  const perfect = scores.filter((x) => x === 1).length;
  return { score: mean(scores), detail: `${perfect} of 3 numbers perfect at ${n} digits`, best: perfect ? n : 0, review };
}

async function recallWalk(ctx, words, stops, title) {
  const { stage, signal, rng } = ctx;
  const extras = C.shuffle(rng, D.WORDS.filter((w) => !words.includes(w))).slice(0, Math.min(words.length, 8));
  const given = [];
  const where = h('div', { class: 'prompt big', 'aria-live': 'polite' });
  const grid = h('div', { class: 'words' });
  const head = h('p', { class: 'count' });
  put(stage, head, where, grid);
  await until(signal, (done) => {
    const show = () => { head.textContent = `${title}: stop ${count(given.length, words.length)}`; where.textContent = stops[given.length]; };
    for (const w of C.shuffle(rng, [...words, ...extras])) {
      const b = h('button', { type: 'button', class: 'option' }, w);
      b.addEventListener('click', () => {
        b.disabled = true;
        given.push(w);
        if (given.length === words.length) done(); else show();
      });
      grid.append(b);
    }
    show();
    const buttons = [...grid.children];
    return voice.hear((text) => {
      for (const t of text.toLowerCase().split(/[^a-z]+/)) buttons.find((b) => !b.disabled && b.textContent === t)?.click();
    });
  });
  return given;
}
async function palace(ctx) {
  const { stage, signal, rng, level, state, today } = ctx;
  let past = '';
  const old = state.lastPalace;
  if (old && C.dayDiff(old.day, today) >= 1) {
    const go = button('Walk it again', null), skip = button('Skip', null, 'btn quiet');
    put(stage, h('div', { class: 'prompt' }, `First, last time’s palace: ${old.words.length} objects from ${plural(C.dayDiff(old.day, today), 'day')} ago. This doesn’t affect your level.`), go, skip);
    const walk = await Promise.race([press(signal, go).then(() => true), press(signal, skip).then(() => false)]);
    if (walk) {
      const got = await recallWalk(ctx, old.words, old.stops, 'Last time');
      past = `. Last time’s list: ${old.words.filter((w, i) => w === got[i]).length} of ${old.words.length}`;
    }
  }
  const n = C.palaceLength(level);
  const stops = state.palace.slice(0, n);
  const words = C.shuffle(rng, D.WORDS.filter((w) => !old?.words.includes(w))).slice(0, n);
  for (let i = 0; i < n; i++) {
    const next = button(i + 1 < n ? 'Placed it' : 'Start recall', null);
    put(stage, h('p', { class: 'count' }, `Stop ${count(i, n)}`), h('div', { class: 'locus' }, h('p', {}, stops[i]), h('strong', {}, words[i])),
      h('p', { class: 'hint' }, 'See it there. Make it huge, loud or absurd.'), next);
    await press(signal, next);
  }
  const given = await recallWalk(ctx, words, stops, 'Walk your route');
  const score = C.positionScore(words, given);
  state.lastPalace = { words, stops, day: today };
  return {
    score, best: score === 1 ? n : 0, detail: `${Math.round(score * n)} of ${n} in place${past}`,
    review: words.map((w, i) => ({ q: `${stops[i]}: ${w}`, yours: given[i], ok: given[i] === w })),
  };
}

export const NEW_PER_DAY = 5;
export const codeHelp = () => [
  h('p', {}, 'Digits are hard to remember because they don’t look like anything. This code, called the Major System, gives each digit a sound. Add any vowels you like, and a number becomes a word you can picture.'),
  h('p', {}, h('strong', {}, 'Example: '), '14. The 1 is t and the 4 is r. Add vowels and you get “tyre”. A tyre is easier to remember than 14.'),
  h('table', { class: 'code' }, h('tbody', {}, D.NUMBER_CODE.map(([sounds, why], d) => h('tr', {}, h('th', { scope: 'row' }, String(d)), h('td', {}, h('strong', {}, sounds), h('small', {}, why)))))),
  h('p', { class: 'hint' }, 'Go by sound, not spelling. Vowels, h, w, y and silent letters don’t count.'),
];
async function recall(ctx) {
  const { stage, signal, state, day, today, save } = ctx;
  let queue = C.dueQueue(state.cards, today, NEW_PER_DAY - (day.newCards || 0));
  const total = queue.length, missed = new Set();
  let reviews = 0;
  // Teach before testing: starter cards you haven't yet got right are shown with their answers first.
  const lessons = queue.map((card) => ({ card, help: D.cardHelp(card) })).filter((x) => x.help && (!x.card.seen || !x.card.reps));
  if (lessons.some((x) => x.help.kind === 'sound')) {
    const go = button('Show me today’s cards', null);
    put(stage, h('h1', {}, 'Turn numbers into words'), codeHelp(), h('p', {}, 'No need to learn the whole table now. You’ll take a few at a time.'), go);
    await press(signal, go);
    scrollTo(0, 0);
  }
  for (const [i, { card, help }] of lessons.entries()) {
    const go = button(i + 1 < lessons.length ? 'Next' : 'Test me', null);
    put(stage, h('p', { class: 'count' }, `Learn ${count(i, lessons.length)}`), h('div', { class: 'card' }, h('p', {}, card.front), h('hr'), h('p', { class: 'back' }, card.back)),
      h('p', { class: 'why' }, help.why), go);
    await press(signal, go);
  }
  while (queue.length) {
    const card = queue.shift(), help = D.cardHelp(card);
    let helped = false;
    const show = button('Show answer', null);
    const hint = h('div', { 'aria-live': 'polite' }), ask = help && button('Give me a hint', () => { helped = true; ask.remove(); put(hint, h('p', { class: 'note' }, help.hint)); }, 'btn quiet');
    const table = help && h('details', { class: 'facts', ontoggle: () => { helped = true; } }, h('summary', {}, 'How the number code works'), codeHelp());
    put(stage, h('p', { class: 'count' }, `${queue.length + 1} left`), h('div', { class: 'card' }, h('p', {}, card.front)),
      h('p', { class: 'hint' }, 'Say the answer before you look.'), hint, show, ask, table);
    await press(signal, show);
    scrollTo(0, 0);
    const grades = [['again', 'Forgot'], ['hard', 'Hard'], ['good', 'Good'], ['easy', 'Easy']];
    const row = h('div', { class: 'grades' });
    put(stage, h('p', { class: 'count' }, `${queue.length + 1} left`), h('div', { class: 'card' }, h('p', {}, card.front), h('hr'), h('p', { class: 'back' }, card.back)),
      help && h('p', { class: 'why' }, help.why),
      h('p', { class: 'ask' }, helped ? 'You used some help, so choose Forgot or Hard.' : 'How well did you know it?'), row,
      h('p', { class: 'hint' }, 'The time under each choice is when you’ll see this card again.'));
    const grade = await until(signal, (done) => {
      for (const [g, label] of grades) {
        const d = C.reviewCard(card, g, today).interval;
        row.append(h('button', { type: 'button', class: 'option', onclick: () => done(g) }, label, h('small', {}, d ? plural(d, 'day') : 'today')));
      }
    });
    if (!card.seen) day.newCards = (day.newCards || 0) + 1;
    const updated = C.reviewCard(card, grade, today);
    state.cards = state.cards.map((c) => (c.id === card.id ? updated : c));
    reviews++;
    if (grade === 'again') { missed.add(card.id); queue = [...queue.slice(0, 3), updated, ...queue.slice(3)]; }
    save();
  }
  return { score: total ? 1 - missed.size / total : 1, detail: `${plural(total, 'card')} reviewed, ${total - missed.size} remembered first time`, xp: Math.min(60, 10 + 2 * reviews) };
}

const SPRINT_SECONDS = 90;
async function sprintRound(ctx, level, seconds) {
  const { rng } = ctx;
  const end = performance.now() + seconds * 1000;
  const bar = timerBar(seconds * 1000);
  let right = 0, done = 0;
  const review = [];
  while (performance.now() < end) {
    const q = C.genArithmetic(level, rng);
    const typed = await keypad(ctx, { head: [bar, h('p', { class: 'count' }, `${right} correct`)], prompt: q.text, deadline: end });
    if (typed === null) break;
    done++;
    const ok = Number(typed) === q.answer;
    track(ctx, `sprint:${q.kind}`, ok);
    if (ok) right++;
    else review.push({ q: `${q.text} = ${q.answer}`, yours: typed, ok, text: q.text, answer: q.answer });
  }
  return { right, done, review };
}
// Sums missed on earlier days, with no time limit, before the clock starts.
async function retrySums(ctx) {
  const { stage, signal, state, today, save } = ctx;
  const due = C.dueSums(state.missedSums, today);
  if (!due.length) return;
  for (const [i, q] of due.entries()) {
    const typed = await keypad(ctx, { head: h('p', { class: 'count' }, `Sums you missed before, ${count(i, due.length)}. Take your time`), prompt: q.text });
    const ok = Number(typed) === q.answer;
    state.missedSums = C.reviewSum(state.missedSums, q.text, ok, today);
    save();
    const next = button(i + 1 < due.length ? 'Next' : 'Continue', null);
    put(stage, h('div', { class: 'prompt big' }, `${q.text} = ${q.answer}`), h('p', { class: 'verdict center', 'aria-live': 'polite' }, ok ? '✓ Correct' : `✗ You: ${typed}. This one comes back tomorrow.`), next);
    await press(signal, next);
  }
  const go = button('Start the clock', null);
  put(stage, h('div', { class: 'prompt' }, `Now your ${SPRINT_SECONDS}-second sprint.`), go);
  await press(signal, go);
}
async function sprint(ctx) {
  const { level, state, today } = ctx;
  await retrySums(ctx);
  const { right, done, review } = await sprintRound(ctx, level, SPRINT_SECONDS);
  state.missedSums = C.addMissed(state.missedSums, review, today);
  const target = C.sprintTarget(level, SPRINT_SECONDS);
  return { score: done ? (right / done) * Math.min(1, right / target) : 0, best: right, detail: `${right} of ${done} correct in ${SPRINT_SECONDS} seconds${review.length ? '. The ones you missed will come back tomorrow' : ''}`, review };
}

async function estimate(ctx) {
  const { stage, signal, rng, level } = ctx;
  const scores = [], review = [];
  const tol = Math.round(C.estimateTolerance(level) * 1000) / 10;
  for (let i = 0; i < 8; i++) {
    const q = C.genEstimate(level, rng);
    const ms = 20000;
    const typed = await keypad(ctx, { head: [timerBar(ms), h('p', { class: 'count' }, `${count(i, 8)}. Full marks within ${tol}%`)], prompt: q.text, deadline: performance.now() + ms });
    const guess = Number(typed || 0);
    const sc = typed === null ? 0 : C.estimateScore(guess, q.answer, level);
    scores.push(sc);
    const exact = q.answer.toLocaleString('en', { maximumFractionDigits: 1 });
    const off = Math.abs(guess - q.answer) / q.answer * 100;
    review.push({ q: `${q.text} = ${exact}`, yours: typed === null ? 'out of time' : `${guess.toLocaleString('en')} (${off.toFixed(1)}% off)`, ok: sc === 1 });
    put(stage, h('div', { class: 'prompt big' }, exact), h('p', { class: 'verdict center', 'aria-live': 'polite' }, typed === null ? 'Out of time' : `You were ${off.toFixed(1)}% off`));
    await sleep(signal, 1400);
  }
  return { score: mean(scores), detail: `${plural(scores.filter((x) => x === 1).length, 'estimate')} of 8 within ${tol}%`, review };
}

async function askDeduction(ctx, level, i, n) {
  const { rng } = ctx;
    const q = i % 2 ? C.genConditional(level, rng, D.PROPOSITIONS) : C.genSyllogism(level, rng, level < 4 ? D.TERM_SETS.slice(0, 3) : D.TERM_SETS);
    const answer = q.valid ? 'It follows' : 'It doesn’t follow';
    const got = await choose(ctx, {
      head: count(i, n), options: ['It follows', 'It doesn’t follow'], answer, why: q.why,
      body: [q.premises.map((p) => h('p', {}, `${p}.`)), h('p', { class: 'therefore' }, `So: ${q.conclusion.replace(/^(?!Mara|Theo)./, (c) => c.toLowerCase())}.`)],
    });
  track(ctx, `deduction:${i % 2 ? 'cond' : 'group'}`, got === answer);
  return got === answer;
}
async function deduction(ctx) {
  const n = 8;
  let right = 0;
  for (let i = 0; i < n; i++) if (await askDeduction(ctx, ctx.level, i, n)) right++;
  // Two options means 50% is guessing, so score from there.
  return { score: C.clamp((right / n - 0.5) * 2, 0, 1), detail: `${right} of ${n} judged correctly`, best: right };
}

async function askOrder(ctx, level, i, n) {
  const { rng } = ctx;
    const p = C.genOrdering(level, rng, D.NAMES);
    const got = await choose(ctx, {
      head: count(i, n), options: [...p.people].sort(), answer: p.answer, why: `The full order was ${p.order.join(', ')}.`,
      body: [h('p', {}, `${p.people.length} people ran a race with no ties.`), h('ul', {}, p.clueTexts.map((c) => h('li', {}, c))), h('p', { class: 'therefore' }, p.question)],
    });
  return got === p.answer;
}
async function ordering(ctx) {
  const n = 4;
  let right = 0;
  for (let i = 0; i < n; i++) if (await askOrder(ctx, ctx.level, i, n)) right++;
  return { score: right / n, detail: `${right} of ${n} races solved`, best: right };
}

export const flawHelp = (names) => h('details', { class: 'facts' }, h('summary', {}, 'What do these mean?'), h('dl', {}, names.map((f) => [h('dt', {}, f), h('dd', {}, D.FLAW_MEANINGS[f])])));
async function flaws(ctx) {
  const { rng, level, state } = ctx;
  const n = 6;
  const indexes = D.ARGUMENTS.map((_, i) => i);
  let pool = indexes.filter((i) => !state.seenArguments.includes(i));
  if (pool.length < n) { state.seenArguments = []; pool = indexes; }
  const chosen = C.shuffle(rng, pool).slice(0, n);
  let right = 0;
  for (const [k, i] of chosen.entries()) {
    const [text, answer, why, avoid] = D.ARGUMENTS[i];
    const wrong = C.shuffle(rng, D.FLAWS.filter((f) => f !== answer && f !== D.SOUND && !avoid.includes(f))).slice(0, level < 4 ? 2 : level < 9 ? 3 : 4);
    const options = [...C.shuffle(rng, answer === D.SOUND ? wrong : [answer, ...wrong]), D.SOUND];
    const got = await choose(ctx, { head: count(k, n), body: h('p', {}, text), options, answer, why, help: flawHelp(options) });
    if (answer !== D.SOUND) track(ctx, `flaws:${answer}`, got === answer);
    if (got === answer) right++;
  }
  state.seenArguments = [...state.seenArguments, ...chosen];
  return { score: right / n, detail: `${right} of ${n} judged correctly`, best: right };
}

async function askEvidence(ctx, level, i, n) {
  const q = C.genEvidence(level, ctx.rng, D.EVIDENCE);
  return await choose(ctx, { head: count(i, n), body: h('p', {}, q.text), options: q.options, answer: q.answer, why: q.why }) === q.answer;
}
async function evidence(ctx) {
  const n = 5;
  let right = 0;
  for (let i = 0; i < n; i++) if (await askEvidence(ctx, ctx.level, i, n)) right++;
  return { score: right / n, detail: `${right} of ${n} correct`, best: right };
}

const nback = (ctx) => nbackRound(ctx, C.nbackMode(ctx.level));
async function nbackRound(ctx, { n, dual }) {
  const { stage, signal, rng } = ctx;
  const g = C.genNback(n, rng);
  const pressed = { positions: new Set(), letters: new Set() };
  const cells = Array.from({ length: 9 }, () => h('span'));
  let i = -1;
  const btn = (label, key) => {
    const b = h('button', { type: 'button', class: 'option tall' }, label);
    return fastTap(b, () => { if (i >= n) { pressed[key].add(i); b.classList.add('on'); } });
  };
  const btns = [btn('Same place', 'positions'), dual && btn('Same letter', 'letters')].filter(Boolean);
  const head = h('p', { class: 'count' });
  put(stage, head, h('p', { class: 'ask' }, `Tap when it matches ${n === 1 ? 'the one before' : `${n} steps back`}`),
    h('div', { class: 'grid9' }, cells), h('div', { class: `options ${dual ? 'two' : ''}` }, btns));
  await sleep(signal, 1200);
  for (i = 0; i < g.positions.length; i++) {
    head.textContent = count(i, g.positions.length);
    btns.forEach((b) => b.classList.remove('on'));
    const c = cells[g.positions[i]];
    c.className = 'lit'; c.textContent = dual ? C.LETTERS[g.letters[i]] : '';
    await sleep(signal, 700);
    c.className = ''; c.textContent = '';
    await sleep(signal, 1800);
  }
  const parts = [C.scoreNback(g.positions, pressed.positions, n)];
  if (dual) parts.push(C.scoreNback(g.letters, pressed.letters, n));
  const sum = (k) => parts.reduce((a, p) => a + p[k], 0);
  const score = mean(parts.map((p) => p.score));
  return { score, best: score >= 0.75 ? n : 0, detail: `${n} back${dual ? ', place and letter' : ''}: ${sum('hits')} of ${sum('targets')} matches caught, ${plural(sum('falseAlarms'), 'false alarm')}` };
}

async function hold(ctx) {
  const { stage, signal, rng, level } = ctx;
  const digits = C.genHold(rng);
  const gap = 1300 - 35 * (level - 1);
  const reactions = digits.map(() => null);
  let i = -1, shown = 0;
  const num = h('div', { class: 'flash' });
  const pad = fastTap(h('button', { type: 'button', class: 'tapzone' }, num, h('small', {}, 'Tap for every number except 3')), () => {
    if (i >= 0 && reactions[i] === null) { reactions[i] = performance.now() - shown; pad.classList.add('on'); }
  });
  put(stage, pad);
  await sleep(signal, 1200);
  for (i = 0; i < digits.length; i++) {
    pad.classList.remove('on');
    num.textContent = digits[i]; shown = performance.now();
    await sleep(signal, 450);
    num.textContent = '';
    await sleep(signal, gap - 450);
  }
  const r = C.scoreHold(digits, reactions);
  return { score: r.score, detail: `Held back on ${r.stops - r.slips} of ${r.stops} threes, missed ${r.missed} other${r.missed === 1 ? '' : 's'}. Average reaction ${Math.round(r.mean)} ms, varying by ${Math.round(r.sd)} ms. Steadier is better.` };
}

// iPhones can leave Web Audio silent, so the bell is an ordinary sound. Marking it 'ambient' keeps it
// quiet when the phone is on silent, and lets music carry on. A phone that can't do that gets no bell.
// Choosing the helper bell is choosing to hear it, so those sessions pass onMute to ring regardless.
// The first ring must happen inside a tap; after that the same player can ring by itself.
// The soft helper bell uses the same player for that reason.
let bell = null, rings = 0;
const bellSounds = {};
function ringBell(kind = 'full', onMute = false) {
  const session = navigator.audioSession;
  if (!session && !onMute && navigator.maxTouchPoints > 0) return;
  const mine = ++rings, release = () => { if (session && mine === rings) session.type = 'auto'; }; // so voice answers can use the microphone
  try {
    bell ||= new Audio();
    const src = bellSounds[kind] ||= URL.createObjectURL(new Blob([C.bellWav(kind === 'soft' ? { seconds: 1.5, pitch: 440, level: 0.45 } : {})], { type: 'audio/wav' }));
    if (session) session.type = onMute ? 'playback' : 'ambient';
    bell.onended = release;
    if (bell.src !== src) bell.src = src; else bell.currentTime = 0;
    bell.play().catch(release); // blocked: finishes silently
  } catch { release(); }
}
const pickMinutes = (signal, row, lengths, suggested, onMute = () => false) => until(signal, (done) => {
  for (const m of lengths) row.append(button([`${m} min`, m === suggested && h('small', {}, 'Suggested')], () => { ringBell('full', onMute()); done(m); }, `option ${m === suggested ? 'on' : ''}`));
});
// Counts down by the clock, so it stays right if the phone locks. Resolves with whole minutes done.
async function countdown({ stage, signal }, { start, minutes, title, hint, drifts, onDrift, onTime }) {
  let lock = null;
  const keepAwake = async () => {
    try { if (document.visibilityState === 'visible' && !signal.aborted) lock = await navigator.wakeLock.request('screen'); } catch { /* unsupported */ }
  };
  document.addEventListener('visibilitychange', keepAwake);
  keepAwake();
  const clock = h('div', { class: 'clock' }), shown = h('span', {}, String(drifts));
  const drift = button(['My mind wandered (', shown, ')'], () => { shown.textContent = onDrift(); }, 'option tall');
  const stop = button('End now', null, 'btn quiet');
  put(stage, h('p', { class: 'ask center' }, title), clock, drift, h('p', { class: 'hint' }, hint), stop);
  const total = minutes * 60000;
  try {
    await until(signal, (done) => {
      const tick = () => {
        const left = total - (Date.now() - start);
        if (left <= 0) { done(); return; }
        onTime?.(total - left);
        const sec = Math.ceil(left / 1000);
        clock.textContent = `${Math.floor(sec / 60)}:${String(sec % 60).padStart(2, '0')}`;
      };
      const t = setInterval(tick, 500);
      stop.addEventListener('click', () => done(), { once: true });
      tick();
      return () => clearInterval(t);
    });
  } finally {
    document.removeEventListener('visibilitychange', keepAwake);
    lock?.release().catch(() => {});
  }
  return Math.floor(C.clamp(Date.now() - start, 0, total) / 60000);
}
async function deep(ctx) {
  const { stage, signal, state, save } = ctx;
  if (!state.activeFocus) {
    const task = h('input', { type: 'text', id: 'task', maxlength: 80, placeholder: 'Finish the first draft', autocomplete: 'off' });
    const row = h('div', { class: 'options three' });
    put(stage, h('label', { class: 'ask', for: 'task' }, 'What will you work on?'), task, h('p', { class: 'ask' }, 'For how long?'), row);
    const minutes = await pickMinutes(signal, row, [10, 25, 50], C.suggestFocus(state.focusDone));
    state.activeFocus = { start: Date.now(), minutes, task: task.value.trim(), drifts: 0 };
    save();
  }
  const f = state.activeFocus;
  const mins = await countdown(ctx, {
    start: f.start, minutes: f.minutes, title: f.task || 'One thing at a time', drifts: f.drifts, onDrift: () => { f.drifts++; save(); return f.drifts; },
    hint: 'Tap when you notice you’ve drifted, then return. You can leave the app; the time keeps running.',
  });
  state.activeFocus = null;
  if (mins < 5) { save(); return { score: 0, detail: 'Sessions under 5 minutes aren’t counted. Come back when you have a clear stretch.', uncounted: true }; }
  if (mins >= f.minutes) ringBell();
  state.focusMinutes += mins;
  if (mins >= f.minutes) state.focusDone[f.minutes] = (state.focusDone[f.minutes] || 0) + 1;
  return { score: 1, headline: `${mins} min`, best: mins, xp: mins * 2, detail: `${mins} minutes of focus. You noticed ${plural(f.drifts, 'drift')}.` };
}
const bellName = (every) => ({ 0: 'Off', 30: '30 sec', 60: '1 min', 120: '2 min' })[every];
function bellPicker(state, save) {
  const row = h('div', { class: 'options four', role: 'group', 'aria-label': 'Helper bell' }), note = h('p', { class: 'hint' });
  const paint = () => {
    const { every } = state.bell, next = C.nextBell(state.bell);
    put(row, [0, 30, 60, 120].map((s) => h('button', { type: 'button', class: `option ${s === every ? 'on' : ''}`, 'aria-pressed': String(s === every), onclick: () => {
      if (s) ringBell('soft', true);
      if (s === every) return;
      state.bell = { every: s, sessions: 0 }; save(); paint();
      row.querySelector('.on').focus();
    } }, bellName(s))));
    note.textContent = next !== null ? `You’ve finished ${C.BELL_SESSIONS} full sessions with this bell. Ready to try ${next ? `every ${bellName(next)}` : 'without it'}?`
      : every ? 'A soft bell at uneven times. When you hear it, ask: am I still counting? All bells ring even if your phone is on silent.' : 'A soft bell now and then, if you’d like help staying with your breath. The aim is to need it less over time. It rings even if your phone is on silent.';
  };
  paint();
  return [h('p', { class: 'ask' }, 'Helper bell, about every'), row, note];
}
async function breath(ctx) {
  const { stage, signal, state, save, rng } = ctx;
  const row = h('div', { class: 'options three' });
  put(stage, h('p', { class: 'prompt' }, 'Sit comfortably. Count each breath out, from 1 to 10, then start again.'), bellPicker(state, save), h('p', { class: 'ask' }, 'For how long?'), row, h('p', { class: 'hint' }, 'Tap a time to begin.'));
  const minutes = await pickMinutes(signal, row, [5, 10, 13], C.suggestBreath(state.breathDone), () => state.bell.every > 0);
  const { every } = state.bell, bells = C.bellTimes(minutes, every, rng);
  let drifts = 0;
  const mins = await countdown(ctx, {
    start: Date.now(), minutes, title: 'Count each breath out, 1 to 10', drifts, onDrift: () => ++drifts,
    // Bells missed while the app was in the background are skipped, not played late.
    onTime: (ms) => { let due = null; while (bells.length && bells[0] <= ms) due = bells.shift(); if (due !== null && ms - due < 2000) ringBell('soft', true); },
    hint: `When you notice your mind has wandered, tap and go back to 1. Close your eyes if you like. ${every ? 'A softer bell will check in with you. ' : ''}The bell you just heard rings again at the end. If you didn’t hear it, check your volume${every ? '' : ' and that your phone isn’t on silent'}.`,
  });
  if (mins < 2) return { score: 0, detail: 'Sessions under 2 minutes aren’t counted. Try again when you have a quiet moment.', uncounted: true };
  if (mins >= minutes) { ringBell('full', every > 0); state.breathDone[minutes] = (state.breathDone[minutes] || 0) + 1; if (every) state.bell.sessions++; }
  return { score: 1, headline: `${mins} min`, best: mins, xp: mins * 2, detail: `${plural(mins, 'minute')} of steady breathing. You noticed your mind wander ${drifts === 1 ? 'once' : `${drifts} times`}, and each return is practice.` };
}

// ---------- Baseline and monthly check ----------
async function digitSpan(ctx) {
  const { stage, signal, rng } = ctx;
  let best = 0;
  for (let n = 4; n <= 20; n++) {
    let passed = false;
    for (let attempt = 0; attempt < 2 && !passed; attempt++) {
      const digits = C.genDigits(n, rng), num = h('div', { class: 'flash center' });
      put(stage, h('p', { class: 'count' }, `Remember ${n} digits`), num);
      await sleep(signal, 900);
      for (const d of digits) {
        num.textContent = d; await sleep(signal, 800);
        num.textContent = ''; await sleep(signal, 200);
      }
      passed = await keypad(ctx, { head: h('p', { class: 'count' }, `${n} digits, in order`), prompt: 'What was the number?', max: n, digits: true }) === digits.join('');
    }
    if (!passed) break;
    best = n;
  }
  return best || 3;
}
async function check(ctx) {
  const { stage, signal, state, today } = ctx;
  const intro = async (part, title, text) => {
    const go = button('Start', null);
    put(stage, h('p', { class: 'count' }, `Part ${part} of 3`), h('h1', {}, title), h('p', { class: 'lead' }, text), go);
    await press(signal, go);
  };
  await intro(1, 'Memory', 'Digits appear one at a time. Type them back in order. The number grows until you miss the same length twice.');
  const digits = await digitSpan(ctx);
  await intro(2, 'Calculation', 'Solve as many as you can in 60 seconds.');
  const calc = (await sprintRound(ctx, 6, 60)).right;
  await intro(3, 'Focus', 'Squares light up one at a time. Tap when a square is in the same place as the one two steps before it.');
  const focus = Math.round((await nbackRound(ctx, { n: 2, dual: false })).score * 100);
  const result = { day: today, digits, calc, focus };
  const first = state.checks.length === 0;
  state.checks.push(result);
  if (first) {
    state.start = today;
    for (const [id, level] of Object.entries(C.startLevels(result))) if (!state.ex[id]) state.ex[id] = { level, start: level, plays: 0, best: 0, last: '2000-01-01', history: [] };
  }
  return { score: 1, xp: 60, check: true, headline: first ? 'Baseline set' : 'Check complete', detail: first ? 'Your exercises now start at levels that suit you, and your 12-month plan has real numbers to work from.' : 'See how this compares with your baseline in your 12-month plan.' };
}

const ex = (id, name, skill, minutes, run, what, how, tip, extra = {}) => ({ id, name, skill, minutes, run, what, how, tip, daily: true, rated: true, timed: false, voice: skill !== 'focus' && id !== 'recall', ...extra });
export const EXERCISES = [
  ex('vault', 'Number Vault', 'memory', 3, vault, 'Hold long numbers in memory', 'Study a number, do a quick sum to clear your head, then type the number back. Three rounds.', 'Turn each pair of digits into a picture and link the pictures into a scene.', { timed: true, unit: 'digits' }),
  ex('palace', 'Memory Palace', 'memory', 4, palace, 'Store objects along a familiar route', 'Place one object at each stop of your route. Then walk it again and pick each object in order.', 'Make each picture touch something at the stop. Motion and absurdity make it stick.', { unit: 'objects' }),
  ex('recall', 'Card Review', 'memory', 3, recall, 'Lock in facts with spaced recall', 'New starter cards are explained first. Then you’ll see each prompt, answer from memory, and say how well you knew it.', 'If you hesitate for more than a few seconds, count it as hard.', { daily: false, rated: false }),
  ex('sprint', 'Number Sprint', 'calculation', 2, sprint, 'Fast, accurate mental arithmetic', 'Retry any sums you missed on earlier days, then solve as many as you can in 90 seconds. Accuracy counts as much as speed.', 'Work from left to right, starting with the biggest digits.', { timed: true, unit: 'correct' }),
  ex('estimate', 'Quick Estimate', 'calculation', 3, estimate, 'Get close without working it out', 'Type a close answer to eight problems, 20 seconds each. You don’t need to be exact.', 'Round one number up and the other down so the errors cancel.', { timed: true }),
  ex('deduction', 'Deduction', 'logic', 4, deduction, 'Decide what really follows', 'Accept the statements as true, then decide whether the conclusion must be true. Assume every group has at least one member.', 'Try to imagine a case where the statements hold but the conclusion fails.', { unit: 'of 8', daily: false, extra: true }),
  ex('ordering', 'Finish Order', 'logic', 4, ordering, 'Work out an order from clues', 'Use the clues to find who finished where. Each race has exactly one solution.', 'Start with the clue that rules out the most, and hold the order in your head.', { unit: 'of 4', daily: false, extra: true }),
  ex('flaws', 'Flaw Finder', 'discernment', 3, flaws, 'Spot the weak point in an argument', 'Read each argument and name its main flaw. Some of them are sound.', 'Ask what else could explain it, and who is missing.', { unit: 'of 6', daily: false, extra: true }),
  ex('evidence', 'Weigh the Evidence', 'discernment', 4, evidence, 'Read risks and test results correctly', 'Work out what a result really tells you. Take your time.', 'Picture 10,000 cases and count them.', { unit: 'of 5', daily: false, extra: true }),
  ex('breath', 'Steady Breath', 'focus', 5, breath, 'Train attention by counting breaths', 'Count each breath out from 1 to 10. When you notice your mind has wandered, tap and start again at 1.', 'Don’t force your breathing. Noticing you’ve drifted is the skill, not staying perfect.', { rated: false, unit: 'minutes' }),
  ex('nback', 'Pairs Back', 'focus', 2, nback, 'Keep a moving sequence in mind', 'Squares light up one at a time. Tap when one matches the square a set number of steps back.', 'Keep a steady rhythm. If you lose the thread, start again from the next square.', { timed: true, unit: 'back', daily: false, drill: true }),
  ex('hold', 'Hold Back', 'focus', 2, hold, 'Stay alert and resist autopilot', 'Tap for every number except 3. It is dull on purpose.', 'Aim for steady taps, not fast ones.', { timed: true, daily: false, drill: true }),
  ex('deep', 'Deep Focus', 'focus', 25, deep, 'Timed work on something real', 'Pick one real task and a length of time. Tap whenever you notice your mind has wandered.', 'Put everything else out of reach before you start.', { daily: false, rated: false, unit: 'minutes' }),
];
// Not a training exercise, so it stays out of the lists above.
const CHECK = ex('check', 'Monthly Check', 'memory', 5, check, 'Measure memory, calculation and focus', 'Three short parts, about 5 minutes. The tasks stay the same every month so you can compare like with like.', 'Do it rested and undisturbed, at a similar time of day each month.', { daily: false, rated: false, timed: true, voice: true });
export const byId = Object.fromEntries([...EXERCISES, CHECK].map((e) => [e.id, e]));
