import * as C from './core.js';
import { SKILLS, EXTRA_SKILLS, LESSONS, LESSON_FOR, YEAR, RESEARCH, FLAW_MEANINGS } from './content.js';
import { EXERCISES, byId, NEW_PER_DAY, codeHelp, flawHelp } from './exercises.js';
import { load, save as persist, validState, migrate } from './store.js';
import { createMind } from './mind.js';
import { DEMO, demoState } from './demo.js';
import * as voice from './voice.js';
import { h, s, put, meter, button, shareFile } from './ui.js';

let state = DEMO ? demoState(C.dayKey(new Date()), EXERCISES) : load();
let tab = 'today';
let running = null;
const main = document.getElementById('main');
const nav = document.getElementById('nav');
const today = () => C.dayKey(new Date());
let renderedDay = today();
// The demo leaves Steady Mind out: nobody should type private thoughts into a demo.
const mind = DEMO ? null : createMind({ today });

function save() {
  if (DEMO) return;
  document.getElementById('storage-warning').hidden = persist(state);
}
const dueCards = () => C.dueQueue(state.cards, today(), NEW_PER_DAY - (state.days[today()]?.newCards || 0)).length;
const month = () => (state.start ? C.planMonth(state.start, today()) : 1);
const checkDue = () => !state.checks.length || C.dayDiff(state.checks[state.checks.length - 1].day, today()) >= C.CHECK_EVERY;
function getDay() {
  const key = today();
  const old = state.days[key];
  // A session planned before the app narrowed to three skills is replanned if nothing has been done yet.
  if (!old || (!old.done.length && old.plan.some((id) => byId[id]?.extra))) {
    state.days[key] = { done: [], xp: 0, ...old, plan: C.buildPlan(EXERCISES, state.ex, dueCards(), Math.random, { length: state.length }) };
    save();
  }
  return state.days[key];
}
const skillName = (k) => SKILLS[k] || EXTRA_SKILLS[k];
const minutesOf = (e) => (e.id === 'breath' ? C.suggestBreath(state.breathDone) : e.minutes);
const levelOf = (id) => state.ex[id]?.level || 1;
const inSkill = (skill) => EXERCISES.filter((e) => e.skill === skill && e.rated);
const avgOf = (list, fn) => list.reduce((a, e) => a + fn(e), 0) / list.length;
const skillLevel = (skill) => avgOf(inSkill(skill), (e) => levelOf(e.id));
const skillStart = (skill) => avgOf(inSkill(skill), (e) => state.ex[e.id]?.start ?? 1);

// ---------- Badges ----------
const total = (fn) => Object.values(state.ex).reduce((a, e) => a + fn(e), 0);
const BADGES = [
  ['first', 'First strokes', 'Finish a full daily session', () => Object.values(state.days).some((d) => d.bonus)],
  ['week', 'Seven days', 'Reach a 7-day streak', () => state.streak.best >= 7],
  ['month', 'Thirty days', 'Reach a 30-day streak', () => state.streak.best >= 30],
  ['hundred', 'One hundred days', 'Reach a 100-day streak', () => state.streak.best >= 100],
  ['digits12', 'Twelve digits', 'Recall a 12-digit number perfectly', () => (state.ex.vault?.best || 0) >= 12],
  ['digits20', 'Twenty digits', 'Recall a 20-digit number perfectly', () => (state.ex.vault?.best || 0) >= 20],
  ['palace12', 'Furnished palace', 'Place and recall 12 objects', () => (state.ex.palace?.best || 0) >= 12],
  ['sprint25', 'Quick hands', 'Solve 25 in one Number Sprint', () => (state.ex.sprint?.best || 0) >= 25],
  ['threeback', 'Three back', 'Pass Pairs Back at 3 steps', () => (state.ex.nback?.best || 0) >= 3],
  ['breath', 'Settled', 'Complete Steady Breath 30 times', () => (state.ex.breath?.plays || 0) >= 30],
  ['focus10', 'Ten focused hours', 'Spend 600 minutes in Deep Focus', () => state.focusMinutes >= 600],
  ['even', 'Even edge', 'Raise all three skills to level 5', () => Object.keys(SKILLS).every((k) => skillLevel(k) >= 5)],
  ['fivehundred', 'Five hundred', 'Complete 500 exercises', () => total((e) => e.plays) >= 500],
];
function awardBadges() {
  const won = BADGES.filter(([id, , , test]) => !state.badges[id] && test());
  for (const [id] of won) state.badges[id] = today();
  return won.map((b) => b[1]);
}

// ---------- Running an exercise ----------
const sourceLinks = (r) => r.sources.length > 0 && h('p', { class: 'hint' }, 'Read more: ', r.sources.map((x, i) => [i ? ', ' : '', h('a', { href: x.url, target: '_blank', rel: 'noopener noreferrer' }, x.name)]));
const researchHelp = (id) => { const r = RESEARCH[id]; return r && h('details', { class: 'facts' }, h('summary', {}, 'What the research says', h('small', {}, r.strength)), h('p', {}, r.text), sourceLinks(r)); };
const lessonHelp = (id) => { const l = LESSONS.find((x) => x.title === LESSON_FOR[id]); return l && h('details', { class: 'facts' }, h('summary', {}, `How to: ${l.title}`), l.body.map((p) => h('p', {}, p))); };
const codeDetails = () => h('details', { class: 'facts' }, h('summary', {}, 'How the number code works'), codeHelp());
function openExercise(id, note) {
  const ex = byId[id];
  const level = levelOf(id);
  nav.hidden = true;
  const start = button(state.activeFocus && id === 'deep' ? 'Resume' : 'Start', () => runExercise(ex));
  put(main, h('div', { class: 'top' }, h('button', { type: 'button', class: 'x', 'aria-label': 'Close', onclick: () => go(tab) }, '✕')),
    note && h('p', { class: 'note', role: 'status' }, note),
    h('h1', {}, ex.name),
    h('p', { class: 'sub' }, `${skillName(ex.skill)}${ex.rated ? `, level ${level.toFixed(1)}` : ''}`),
    h('p', { class: 'lead' }, ex.how), h('p', { class: 'tip' }, h('strong', {}, 'Technique: '), ex.tip), start,
    researchHelp(id), lessonHelp(id), (id === 'recall' || id === 'vault') && codeDetails(), id === 'flaws' && flawHelp(Object.keys(FLAW_MEANINGS)));
  scrollTo(0, 0);
}
async function runExercise(ex) {
  const ctl = new AbortController();
  running = { ex, ctl };
  const stage = h('div', { class: 'stage' });
  put(main, h('div', { class: 'top' }, h('button', { type: 'button', class: 'x', 'aria-label': 'Quit exercise', onclick: () => ctl.abort('quit') }, '✕'), h('span', { class: 'grow' }, ex.name), state.voice && ex.voice && voice.supported && voice.toggle()), stage);
  scrollTo(0, 0);
  const level = levelOf(ex.id);
  try {
    const result = await ex.run({ stage, signal: ctl.signal, rng: Math.random, level, state, day: getDay(), today: today(), save });
    running = null;
    voice.stop();
    finish(ex, level, result);
  } catch (e) {
    running = null;
    voice.stop();
    if (e === 'hidden') openExercise(ex.id, 'You left the app, so this round was stopped. It hasn’t affected your level.');
    else if (e === 'quit') { save(); go(tab); }
    else { console.error(e); openExercise(ex.id, 'Something went wrong in that round. Your progress is safe; please try again.'); }
  }
}
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'hidden') { mind?.hide(); if (running?.ex.timed) running.ctl.abort('hidden'); }
  else if (!running && !nav.hidden && tab !== 'mind' && renderedDay !== today()) go(tab);
});

function finish(ex, level, result) {
  if (result.uncounted) { go('today'); openExercise(ex.id, result.detail); return; }
  const key = today(), day = getDay();
  const before = C.rank(state.xp);
  const old = state.ex[ex.id] || { level: 1, start: 1, plays: 0, best: 0, history: [] };
  const after = ex.rated ? C.nextLevel(level, result.score) : level;
  const isBest = (result.best || 0) > old.best;
  state.ex[ex.id] = {
    level: after, start: old.start, plays: old.plays + 1, best: Math.max(old.best, result.best || 0), last: key,
    history: [...old.history, [key, after, Math.round(result.score * 100) / 100]].slice(-500),
  };
  const repeat = day.done.includes(ex.id);
  let xp = result.xp ?? C.xpFor(result.score, level);
  if (repeat && ex.rated) xp = Math.round(xp / 2);
  if (!repeat) day.done.push(ex.id);
  const notes = [];
  if (!day.bonus && day.plan.every((id) => day.done.includes(id))) { day.bonus = true; xp += C.SESSION_BONUS; notes.push(`Today’s session complete: +${C.SESSION_BONUS} bonus`); }
  if (day.done.length >= C.STREAK_MIN) {
    const prev = state.streak;
    state.streak = C.recordStreakDay(prev, key);
    if (state.streak !== prev) notes.push(`${state.streak.count}-day streak${state.streak.freezes > prev.freezes ? '. You earned a streak freeze' : ''}`);
  }
  state.xp += xp; day.xp += xp;
  const rank = C.rank(state.xp);
  if (rank.index > before.index) notes.push(`New stone: grit ${rank.grit.toLocaleString('en')}`);
  if (isBest && old.plays > 0) notes.push(`Personal best: ${result.best} ${ex.unit || ''}`.trim());
  for (const b of awardBadges()) notes.push(`Badge earned: ${b}`);
  save();

  const next = day.plan.find((id) => !day.done.includes(id));
  const change = after - level;
  nav.hidden = true;
  put(main, h('div', { class: 'top' }, h('span', {}, ex.name)),
    h('div', { class: `result ${result.check ? 'words-only' : ''}` }, h('strong', {}, result.headline || `${Math.round(result.score * 100)}%`), h('span', {}, `+${xp} XP`)),
    h('p', { class: 'lead' }, result.detail),
    ex.rated && h('p', { class: 'sub' }, change > 0 ? `Level ${level.toFixed(1)} to ${after.toFixed(1)}. The next round will be harder.` : change < 0 ? `Level ${level.toFixed(1)} to ${after.toFixed(1)}. The next round will ease off.` : `Level holds at ${after.toFixed(1)}.`),
    result.check && checkTable(),
    notes.length > 0 && h('ul', { class: 'wins', role: 'status' }, notes.map((n) => h('li', {}, n))),
    next ? button(`Next: ${byId[next].name}`, () => openExercise(next)) : button('Done', () => go('today')),
    next && button('Back to today', () => go('today'), 'btn quiet'),
    ex.id !== 'recall' && ex.id !== 'check' && button('Go again', () => openExercise(ex.id), 'btn quiet'),
    result.review?.length > 0 && h('section', {}, h('h2', {}, 'Review'), h('ul', { class: 'review' }, result.review.map((r) => h('li', {}, h('span', {}, r.q), h('small', {}, r.ok ? '✓ Correct' : `✗ You: ${r.yours}`))))));
  scrollTo(0, 0);
}

// ---------- The stone: coarse speckle at low grit, fine at high ----------
const STONES = ['#56606A', '#8A4B38', '#A8652B', '#2F6B57', '#B0752A', '#2C6A86', '#4C5FA3', '#6B4E8E', '#8B7A3C', '#3D4852', '#1F2A33'];
function stone(rank) {
  const r = C.makeRng(rank.grit), dots = [];
  const size = 3.4 - rank.index * 0.28, n = 90 + rank.index * 45;
  for (let i = 0; i < n; i++) dots.push(s('circle', { cx: (r() * 340).toFixed(1), cy: (r() * 132).toFixed(1), r: (size * (0.4 + r() * 0.6)).toFixed(2), fill: r() < 0.5 ? '#fff' : '#000', opacity: (0.08 + r() * 0.14).toFixed(2) }));
  return h('section', { class: 'stone' },
    s('svg', { viewBox: '0 0 340 132', preserveAspectRatio: 'xMidYMid slice', 'aria-hidden': 'true' }, s('rect', { width: 340, height: 132, fill: STONES[rank.index] }), dots),
    h('div', {}, h('span', {}, 'Your stone'), h('strong', {}, `Grit ${rank.grit.toLocaleString('en')}`),
      meter(rank.progress, `${Math.round(rank.progress * 100)}% of the way to the next stone`),
      h('span', {}, rank.next ? `${(rank.next.xp - state.xp).toLocaleString('en')} XP to grit ${rank.next.grit.toLocaleString('en')}` : 'The finest stone there is')));
}

// ---------- Screens ----------
const exerciseRow = (e, done) => h('li', {}, h('button', { type: 'button', class: `row ${done ? 'done' : ''}`, onclick: () => openExercise(e.id) },
  h('span', { class: 'tick', 'aria-hidden': 'true' }, done ? '✓' : ''), h('span', { class: 'grow' }, h('strong', {}, e.name), h('small', {}, e.what)), h('small', {}, done ? 'Done' : `${minutesOf(e)} min`)));

function screenToday() {
  const day = getDay(), key = today();
  const next = day.plan.find((id) => !day.done.includes(id));
  const streak = C.liveStreak(state.streak, key);
  const left = C.STREAK_MIN - day.done.length;
  const minutes = day.plan.filter((id) => !day.done.includes(id)).reduce((a, id) => a + minutesOf(byId[id]), 0);
  // The exercise left longest that hasn't been done today.
  const extra = EXERCISES.filter((e) => e.daily && !day.done.includes(e.id)).sort((a, b) => (state.ex[a.id]?.last || '').localeCompare(state.ex[b.id]?.last || ''))[0];
  const week = Array.from({ length: 7 }, (_, i) => C.addDays(key, i - 6));
  return [
    h('h1', {}, new Date().toLocaleDateString('en', { weekday: 'long', day: 'numeric', month: 'long' })),
    state.activeFocus && button('Return to your focus session', () => openExercise('deep')),
    stone(C.rank(state.xp)),
    h('section', { class: 'streak' }, h('div', {}, h('strong', {}, String(streak)), h('span', {}, `day streak, ${state.streak.freezes} ${state.streak.freezes === 1 ? 'freeze' : 'freezes'} left`)),
      h('ol', { 'aria-label': 'Last seven days' }, week.map((d) => {
        const ok = (state.days[d]?.done.length || 0) >= C.STREAK_MIN;
        const date = new Date(`${d}T12:00`);
        return h('li', { class: ok ? 'ok' : '', 'aria-label': `${date.toLocaleDateString('en', { weekday: 'long' })}: ${ok ? 'trained' : 'not trained'}` }, date.toLocaleDateString('en', { weekday: 'narrow' }));
      })),
      h('small', {}, left > 0 ? `${left} more ${left === 1 ? 'exercise keeps' : 'exercises keep'} your streak today.` : 'Today counts towards your streak.')),
    checkDue() && h('section', { class: 'panel' }, h('h2', {}, state.checks.length ? 'Your monthly check is due' : 'Start with a baseline'),
      h('p', {}, state.checks.length ? 'Repeat the same three tasks to see how far you’ve come.' : 'Three short tasks set your starting levels and give your 12-month plan real numbers.'),
      button('Take the check, about 5 min', () => openExercise('check'))),
    h('ul', { class: 'list gap' }, h('li', {}, h('button', { type: 'button', class: 'row', onclick: () => go('plan') }, h('span', { class: 'grow' }, h('strong', {}, `Month ${month()} of 12: ${YEAR[month() - 1].title}`), h('small', {}, YEAR[month() - 1].real)))),
      mind && h('li', {}, h('button', { type: 'button', class: 'row', onclick: () => go('mind') }, h('span', { class: 'grow' }, h('strong', {}, 'Steady Mind'), h('small', {}, 'For anxiety and anger: calm down now, or check a thought'))))),
    h('h2', {}, 'Today’s session'),
    h('ul', { class: 'list' }, day.plan.map((id) => exerciseRow(byId[id], day.done.includes(id)))),
    next ? button(day.done.length ? `Continue, about ${minutes} min left` : `Start, about ${minutes} min`, () => openExercise(next), checkDue() && !state.checks.length ? 'btn quiet' : 'btn')
      : [h('p', { class: 'note' }, 'Session complete. Stop here, or keep going for as long as you like.'),
        extra && button(`Do more: ${extra.name}`, () => openExercise(extra.id)),
        button(`Deep Focus, ${C.suggestFocus(state.focusDone)} min suggested`, () => openExercise('deep'), 'btn quiet')],
  ];
}
// ---------- The year ----------
const MEASURES = [['digits', 'Digits remembered', ''], ['calc', 'Sums in 60 seconds', ''], ['focus', 'Focus, 2 back', '%']];
function checkTable() {
  const { checks } = state, last = checks[checks.length - 1], goal = C.monthTargets(checks, month());
  return h('table', {}, h('thead', {}, h('tr', {}, ['', 'Baseline', 'Latest', 'Goal'].map((t) => h('th', {}, t)))),
    h('tbody', {}, MEASURES.map(([k, name, unit]) => h('tr', {}, h('td', {}, name), h('td', {}, `${checks[0][k]}${unit}`), h('td', {}, checks.length > 1 ? `${last[k]}${unit}` : '–'), h('td', {}, `${goal[k]}${unit}`)))));
}
function screenPlan() {
  const now = month();
  return [button('Back to today', () => go('today'), 'link'), h('h1', {}, 'Your 12 months'),
    h('p', { class: 'lead' }, 'Each month has one emphasis, one real-life challenge and a repeat of the same check. Goals are targets built from your own scores, not predictions.'),
    state.checks.length ? h('section', { class: 'panel' }, h('h2', {}, `Month ${now} goals`), checkTable()) : h('p', { class: 'note' }, 'Take the baseline check to set your goals.'),
    checkDue() && button(state.checks.length ? 'Take this month’s check' : 'Take the baseline check', () => openExercise('check')),
    YEAR.map((m, i) => h('details', { open: i + 1 === now }, h('summary', {}, `${i + 1}. ${m.title}`, h('small', {}, SKILLS[m.skill])),
      h('p', {}, m.work), h('p', {}, h('strong', {}, 'In real life: '), m.real), h('p', {}, h('strong', {}, 'What to expect: '), m.expect)))];
}
const screenTrain = () => [h('h1', {}, 'Train'), Object.entries(SKILLS).map(([k, name]) => h('section', {}, h('h2', {}, name, h('small', {}, `Level ${skillLevel(k).toFixed(1)}`)),
  h('ul', { class: 'list' }, EXERCISES.filter((e) => e.skill === k).map((e) => (e.id === 'recall' ? null : exerciseRow(e, false)))))),
  h('section', {}, h('h2', {}, 'Extras'), h('p', { class: 'note' }, 'Logic and judgement puzzles for when you want them. They stay out of your daily session.'), h('ul', { class: 'list' }, EXERCISES.filter((e) => e.extra).map((e) => exerciseRow(e, false))))];

function screenCards() {
  const due = dueCards();
  const front = h('input', { id: 'front', maxlength: 300, required: true, autocomplete: 'off', placeholder: 'Neighbour with the red bicycle' });
  const back = h('input', { id: 'back', maxlength: 500, required: true, autocomplete: 'off', placeholder: 'Rosa, from number 12' });
  const add = (e) => {
    e.preventDefault();
    const f = front.value.trim(), b = back.value.trim();
    if (!f || !b) return;
    // Your own cards go ahead of the starter ones.
    state.cards.unshift({ id: `u${state.nextCard++}`, front: f, back: b });
    save(); go('cards'); document.getElementById('front').focus();
  };
  return [h('h1', {}, 'Cards'), h('p', { class: 'lead' }, 'Add anything you want to keep for good. Each card returns just as you’re about to forget it. The starter cards teach a code for remembering numbers.'),
    due ? button(`Review ${due} ${due === 1 ? 'card' : 'cards'}`, () => openExercise('recall')) : h('p', { class: 'note' }, 'Nothing to review right now.'),
    codeDetails(),
    h('form', { class: 'panel', onsubmit: add }, h('h2', {}, 'New card'), h('label', { for: 'front' }, 'Prompt'), front, h('label', { for: 'back' }, 'Answer'), back, h('button', { class: 'btn', type: 'submit' }, 'Add card')),
    h('details', {}, h('summary', {}, `All cards (${state.cards.length})`), h('ul', { class: 'review' }, state.cards.map((c) => h('li', {}, h('span', { class: 'grow' }, c.front, h('small', {}, `${c.back}. ${c.seen ? `Next: ${c.due}` : 'New'}`)),
      button('Delete', () => { if (confirm(`Delete this card?\n\n${c.front}`)) { state.cards = state.cards.filter((x) => x.id !== c.id); save(); go('cards'); } }, 'link')))))];
}
let openLesson = null;
const screenLearn = () => [h('h1', {}, 'Learn'), h('p', { class: 'lead' }, 'Technique is what separates trained minds from untrained ones. Read one, then use it today.'),
  h('details', {}, h('summary', {}, 'How strong is the evidence?'), h('p', {}, 'These methods have been tested in studies, mostly on healthy volunteers. That isn’t the same as a medical treatment being clinically proven, and some have much better support than others.'),
    Object.entries(RESEARCH).map(([id, r]) => h('div', { class: 'study' }, h('strong', {}, byId[id].name, h('small', {}, r.strength)), h('p', {}, r.text), sourceLinks(r)))),
  [...LESSONS].sort((a, b) => (a.skill in EXTRA_SKILLS) - (b.skill in EXTRA_SKILLS)).map((l) => h('details', { open: l.title === openLesson, id: l.title === openLesson ? 'lesson' : null }, h('summary', {}, l.title, h('small', {}, skillName(l.skill))), l.body.map((p) => h('p', {}, p))))];

// key is a skill name or an exercise id
function chart(key) {
  const name = SKILLS[key] || byId[key].name;
  const pts = C.skillSeries(SKILLS[key] ? inSkill(key).map((e) => state.ex[e.id]) : [state.ex[key]]);
  if (!pts.length) return h('p', { class: 'note' }, SKILLS[key] ? `Train ${name.toLowerCase()} to start this chart.` : `Play ${name} to start this chart.`);
  const W = 340, H = 170, L = 26, R = 10, T = 12, B = 24;
  const span = Math.max(1, C.dayDiff(pts[0].d, pts[pts.length - 1].d));
  const top = Math.min(20, Math.max(5, Math.ceil(Math.max(...pts.map((p) => p.level)) / 5) * 5));
  const x = (p) => (pts.length === 1 ? (L + W - R) / 2 : L + (C.dayDiff(pts[0].d, p.d) / span) * (W - L - R));
  const y = (v) => H - B - ((v - 1) / (top - 1)) * (H - T - B);
  const nice = (d) => new Date(`${d}T12:00`).toLocaleDateString('en', { day: 'numeric', month: 'short' });
  const tip = h('output', { class: 'tiptext' });
  const cross = s('line', { y1: T, y2: H - B, class: 'cross' }), dot = s('circle', { r: 5, class: 'dot' });
  const show = (p) => { tip.textContent = `${nice(p.d)}: level ${p.level.toFixed(1)}`; cross.setAttribute('x1', x(p)); cross.setAttribute('x2', x(p)); dot.setAttribute('cx', x(p)); dot.setAttribute('cy', y(p.level)); };
  const svg = s('svg', { viewBox: `0 0 ${W} ${H}`, class: 'chart', role: 'img', 'aria-label': `${name} level over time. Values are in the table below.` },
    [1, Math.round((top + 1) / 2), top].map((v) => [s('line', { x1: L, x2: W - R, y1: y(v), y2: y(v), class: 'gridline' }), s('text', { x: L - 6, y: y(v) + 4, 'text-anchor': 'end' }, String(v))]),
    s('text', { x: pts.length === 1 ? x(pts[0]) : L, y: H - 6, 'text-anchor': pts.length === 1 ? 'middle' : 'start' }, nice(pts[0].d)),
    pts.length > 1 && s('text', { x: W - R, y: H - 6, 'text-anchor': 'end' }, nice(pts[pts.length - 1].d)),
    cross, s('polyline', { points: pts.map((p) => `${x(p).toFixed(1)},${y(p.level).toFixed(1)}`).join(' '), class: 'line' }), dot);
  const move = (e) => {
    const box = svg.getBoundingClientRect(), px = ((e.clientX - box.left) / box.width) * W;
    show(pts.reduce((a, b) => (Math.abs(x(b) - px) < Math.abs(x(a) - px) ? b : a)));
  };
  svg.addEventListener('pointermove', move); svg.addEventListener('pointerdown', move);
  show(pts[pts.length - 1]);
  return [tip, svg, h('details', {}, h('summary', {}, 'Show as a table'), h('table', {}, h('thead', {}, h('tr', {}, h('th', {}, 'Date'), h('th', {}, 'Level'))), h('tbody', {}, [...pts].reverse().map((p) => h('tr', {}, h('td', {}, nice(p.d)), h('td', {}, p.level.toFixed(1)))))))];
}
let charted = 'memory';
function screenProgress() {
  const { spots, enough } = C.weakSpots(EXERCISES, state.ex, state.detail, today());
  const trained = Array.from({ length: 30 }, (_, i) => C.addDays(today(), -i)).filter((d) => (state.days[d]?.done.length || 0) >= C.STREAK_MIN).length;
  const holder = h('div'), select = h('select', { id: 'which', onchange: () => { charted = select.value; put(holder, chart(charted)); } },
    h('optgroup', { label: 'Skills' }, Object.entries(SKILLS).map(([k, n]) => h('option', { value: k }, n))),
    h('optgroup', { label: 'Exercises' }, EXERCISES.filter((e) => e.rated).map((e) => h('option', { value: e.id }, e.name))));
  select.value = charted;
  put(holder, chart(charted));
  const bests = EXERCISES.filter((e) => e.unit && state.ex[e.id]?.best);
  const file = h('input', { type: 'file', accept: '.json,application/json', id: 'restore', class: 'hide' });
  const msg = h('p', { role: 'status' });
  file.addEventListener('change', async () => {
    try {
      const { mind: box, ...rest } = JSON.parse(await file.files[0].text()), incoming = migrate(rest);
      if (!validState(incoming) || (box !== undefined && !mind.validBackup(box))) throw new Error('invalid');
      if (!confirm(`Replace everything on this phone with the backup (${incoming.xp.toLocaleString('en')} XP)? ${box ? 'Your Steady Mind entries will be replaced too. The ones in the backup open with the passcode you had when you saved it. ' : mind.exists() ? 'Your Steady Mind entries aren’t in this backup, so they stay as they are. ' : ''}This can’t be undone.`)) return;
      if (box) mind.restore(box);
      state = incoming; save(); go('progress');
    } catch { msg.textContent = 'That file isn’t a Whetstone backup, so nothing was changed.'; } finally { file.value = ''; }
  });
  const stops = state.palace.map((p, i) => h('input', { value: p, maxlength: 60, 'aria-label': `Stop ${i + 1}` }));
  const lengthSelect = h('select', { id: 'length', onchange: () => {
    state.length = lengthSelect.value;
    if (!getDay().done.length) delete state.days[today()];
    save();
  } }, [['short', 'Short: from about 10 min'], ['standard', 'Standard: more memory, from about 14 min'], ['long', 'Long: more of everything, from about 18 min']].map(([v, t]) => h('option', { value: v }, t)));
  lengthSelect.value = state.length;
  const voiceBox = h('input', { type: 'checkbox', disabled: !voice.supported, onchange: () => { state.voice = voiceBox.checked; save(); } });
  voiceBox.checked = state.voice && voice.supported;
  const palaceMsg = h('p', { role: 'status' });
  return [h('h1', {}, 'Progress'),
    h('dl', { class: 'stats' }, [['XP', state.xp.toLocaleString('en')], ['Days trained, last 30', trained], ['Best streak', state.streak.best], ['Exercises', total((e) => e.plays)], ['Focus minutes', state.focusMinutes]].map(([k, v]) => h('div', {}, h('dt', {}, k), h('dd', {}, String(v))))),
    h('h2', {}, 'Skill levels', h('small', {}, 'Out of 20, and since you started')),
    h('ul', { class: 'skills' }, Object.entries(SKILLS).map(([k, name]) => {
      const now = skillLevel(k), gain = Math.round((now - skillStart(k)) * 10) / 10;
      return h('li', {}, h('span', {}, name), meter(now / C.MAX_LEVEL, `Level ${now.toFixed(1)} of ${C.MAX_LEVEL}`), h('b', {}, now.toFixed(1)), h('small', {}, gain > 0 ? `+${gain.toFixed(1)}` : gain < 0 ? `−${(-gain).toFixed(1)}` : '0'));
    })),
    h('h2', {}, 'Weak spots'),
    spots.length ? h('ul', { class: 'spots' }, spots.map((x) => h('li', {}, h('strong', {}, x.title), h('p', {}, x.why),
      button(`Practise ${byId[x.id].name}`, () => openExercise(x.id), 'link'), button('Read the technique', () => go('learn', LESSON_FOR[x.id]), 'link'))))
      : h('p', { class: 'note' }, enough ? 'Nothing stands out right now. Your skills are moving together.' : 'Once you’ve played three exercises at least three times each, this will show what’s holding you back and how to work on it.'),
    h('h2', {}, 'Monthly check'),
    state.checks.length ? checkTable() : h('p', { class: 'note' }, 'Take the baseline check on Today to measure where you’re starting from.'),
    state.checks.length > 1 && h('details', {}, h('summary', {}, 'All checks'), h('div', { class: 'wide' }, h('table', {}, h('thead', {}, h('tr', {}, ['Date', 'Digits', 'Sums', 'Focus'].map((t) => h('th', {}, t)))), h('tbody', {}, state.checks.map((c) => h('tr', {}, [c.day, c.digits, c.calc, `${c.focus}%`].map((v) => h('td', {}, String(v))))))))),
    h('section', { class: 'panel' }, h('label', { for: 'which' }, 'Level over time'), select, holder),
    bests.length > 0 && h('section', {}, h('h2', {}, 'Personal bests'), h('table', {}, h('tbody', {}, bests.map((e) => h('tr', {}, h('td', {}, e.name), h('td', {}, `${state.ex[e.id].best} ${e.unit}`)))))),
    h('section', {}, h('h2', {}, 'Badges'), h('ul', { class: 'badges' }, BADGES.map(([id, name, what]) => h('li', { class: state.badges[id] ? 'won' : '' }, h('strong', {}, state.badges[id] ? `✓ ${name}` : name), h('small', {}, what))))),
    h('details', {}, h('summary', {}, 'Your memory palace route'), h('p', {}, 'List 20 stops in the order you’d walk past them. Higher levels use more of them.'), h('ol', { class: 'stops' }, stops.map((i) => h('li', {}, i))),
      button('Save route', () => {
        const next = stops.map((i) => i.value.trim());
        const ok = next.every(Boolean) && new Set(next).size === next.length;
        if (ok) { state.palace = next; save(); }
        palaceMsg.textContent = ok ? 'Route saved.' : 'Each stop needs its own name. Fill any gaps and remove repeats.';
      }), palaceMsg),
    h('section', { class: 'panel' }, h('h2', {}, 'Settings'), h('label', { for: 'length' }, 'Daily session'), lengthSelect,
      h('label', { class: 'check' }, voiceBox, 'Answer by voice'),
      h('p', {}, voice.supported ? 'Adds a Speak button to exercises that support it. Your phone may send the audio to Apple or Google to recognise it, and it may not work offline. Tapping always works.' : 'This browser doesn’t offer speech recognition, so answers are by tapping.')),
    !DEMO && h('section', { class: 'panel' }, h('h2', {}, 'Backup'), h('p', {}, 'Your progress is stored only on this phone. Save a copy now and then: deleting the app deletes it. Steady Mind entries are included, but stay encrypted.'),
      button('Save a backup', () => shareFile(`whetstone-backup-${today()}.json`, JSON.stringify({ ...state, mind: mind.backup() }))), button('Restore a backup', () => file.click(), 'btn quiet'), file, msg)];
}

const TABS = { today: ['Today', screenToday], train: ['Train', screenTrain], cards: ['Cards', screenCards], learn: ['Learn', screenLearn], mind: ['Mind', () => mind.screen()], progress: ['Progress', screenProgress] };
if (DEMO) delete TABS.mind;
function go(name, lesson = null) {
  // Tapping Mind while already there goes back to its first screen without locking.
  if (tab === 'mind' && name === 'mind') { mind.home(); return; }
  if (tab === 'mind') mind.leave();
  tab = name; openLesson = lesson; renderedDay = today();
  nav.hidden = false;
  put(nav, Object.entries(TABS).map(([k, [label]]) => h('button', { type: 'button', 'aria-current': k === (name === 'plan' ? 'today' : name) ? 'page' : null, onclick: () => go(k) }, label)));
  put(main, name === 'plan' ? screenPlan() : TABS[name][1]());
  scrollTo(0, 0);
  if (lesson) document.getElementById('lesson').scrollIntoView();
}
if (DEMO) { document.getElementById('demo').hidden = false; document.title = 'Whetstone demo'; awardBadges(); }
go('today');
save();
if (!DEMO) navigator.storage?.persist?.();
// The offline worker is skipped on localhost so edits show up at once (add ?sw to test it there).
if (!DEMO && 'serviceWorker' in navigator && (location.hostname !== 'localhost' || location.search === '?sw')) navigator.serviceWorker.register('sw.js');
