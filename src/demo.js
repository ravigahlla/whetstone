// Demo mode, opened with ?demo. It starts from made-up progress, and never reads or writes storage,
// so it can't touch anyone's real progress. Reloading starts it again.
import * as C from './core.js';
import { freshState } from './store.js';

export const DEMO = new URLSearchParams(globalThis.location?.search ?? '').has('demo');

const DAYS = 74, MISSED = [6, 7, 8, 19, 33, 49, 50, 51, 52]; // days since the start with no training
const CARDS = [['Capital of Australia', 'Canberra'], ['Year the first person walked on the Moon', '1969'], ['Neighbour with the red bicycle', 'Rosa, from number 12']];
const CHECKS = [[0, 6, 13, 52], [31, 8, 17, 61], [64, 9, 19, 70]]; // day, digits, sums, focus

// Plays out the weeks before today with the app's own rules, so every number agrees with the others.
export function demoState(today, exercises) {
  const r = C.makeRng(2027), s = freshState(), start = C.addDays(today, -DAYS), byId = Object.fromEntries(exercises.map((e) => [e.id, e]));
  s.start = start; s.length = 'standard';
  const pace = { vault: 0.045, palace: 0.05, sprint: 0.035, estimate: 0.02, nback: 0.03, hold: 0.03 };
  for (let i = 0; i < DAYS; i++) {
    const day = C.addDays(start, i), check = CHECKS.find((c) => c[0] === i);
    if (MISSED.includes(i)) continue;
    const log = { done: [], xp: 0, plan: [] };
    if (check) {
      const [, digits, calc, focus] = check;
      if (!s.checks.length) for (const [id, level] of Object.entries(C.startLevels({ digits, calc, focus }))) s.ex[id] = { level, start: level, plays: 0, best: 0, last: '2000-01-01', history: [] };
      s.checks.push({ day, digits, calc, focus });
      log.xp += 60;
    }
    const due = C.dueQueue(s.cards, day, 3);
    log.plan = C.buildPlan(exercises, s.ex, due.length, r, { length: i % 6 === 5 ? 'long' : 'standard' });
    for (const id of [...log.plan, ...(i % 9 === 4 ? ['deep'] : [])]) {
      const e = byId[id], old = s.ex[id] || { level: 1, start: 1, plays: 0, best: 0, history: [] }, { level } = old;
      let score = 1, best = 0, xp;
      if (e.rated) {
        // Ability grows slowly, and scores follow how far ahead of the current level it is.
        const ability = old.start + 0.8 + pace[id] * i;
        score = Math.round(C.clamp(0.75 + (ability - level) * 0.25 + (r() - 0.5) * 0.3, 0.3, 1) * 100) / 100;
        best = { vault: score > 0.9 ? C.vaultLength(level) : 0, palace: Math.round(C.palaceLength(level) * score), sprint: Math.round(C.sprintTarget(level, 90) * score), nback: score > 0.75 ? C.nbackMode(level).n : 1 }[id] || 0;
      } else if (id === 'breath') {
        best = C.suggestBreath(s.breathDone); xp = best * 2;
        s.breathDone[best] = (s.breathDone[best] || 0) + 1;
      } else if (id === 'deep') {
        best = C.suggestFocus(s.focusDone); xp = best * 2;
        s.focusDone[best] = (s.focusDone[best] || 0) + 1; s.focusMinutes += best;
      } else {
        for (const card of due) s.cards[s.cards.indexOf(card)] = C.reviewCard(card, r() < 0.12 ? 'again' : r() < 0.75 ? 'good' : 'easy', day);
        score = 0.88;
      }
      const after = e.rated ? C.nextLevel(level, score) : level;
      s.ex[id] = { level: after, start: old.start, plays: old.plays + 1, best: Math.max(old.best, best), last: day, history: [...old.history, [day, after, score]] };
      log.done.push(id);
      log.xp += xp ?? C.xpFor(score, level);
    }
    log.bonus = true; log.xp += C.SESSION_BONUS;
    s.days[day] = log; s.xp += log.xp;
    s.streak = C.recordStreakDay(s.streak, day);
  }
  s.detail = { 'sprint:add': { n: 34, right: 33 }, 'sprint:table': { n: 30, right: 27 }, 'sprint:pct': { n: 21, right: 12 }, 'sprint:div': { n: 18, right: 14 } };
  s.cards.unshift(...CARDS.map(([front, back]) => ({ id: `u${s.nextCard++}`, front, back }))); // new, so there's something to review
  s.bell = { every: 60, sessions: 2 };
  return s;
}
