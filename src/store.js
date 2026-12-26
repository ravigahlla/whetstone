// Everything lives in this browser's storage. Nothing is ever sent anywhere.
import { DEFAULT_PALACE, STARTER_CARDS } from './content.js';

const KEY = 'whetstone';
export function freshState() {
  return {
    v: 1, xp: 0, days: {}, ex: {}, streak: { count: 0, last: null, freezes: 1, best: 0 },
    cards: STARTER_CARDS.map((c, i) => ({ ...c, id: `s${i}` })), nextCard: 1,
    seenArguments: [], palace: [...DEFAULT_PALACE], lastPalace: null, badges: {}, focusMinutes: 0, activeFocus: null,
    checks: [], start: null, length: 'short', voice: false, detail: {}, focusDone: {}, breathDone: {}, missedSums: [], bell: { every: 0, sessions: 0 },
  };
}

const isObj = (x) => x !== null && typeof x === 'object' && !Array.isArray(x);
const num = (x) => typeof x === 'number' && Number.isFinite(x);
const day = (x) => typeof x === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(x);
// Rejects anything that isn't a complete, well-formed backup, so a bad file can't break the app.
export function validState(s) {
  return isObj(s) && s.v === 1 && num(s.xp) && num(s.focusMinutes) && num(s.nextCard)
    && isObj(s.days) && Object.entries(s.days).every(([k, d]) => day(k) && isObj(d) && Array.isArray(d.plan) && Array.isArray(d.done) && num(d.xp))
    && isObj(s.ex) && Object.values(s.ex).every((e) => isObj(e) && num(e.level) && num(e.start) && num(e.best) && num(e.plays) && day(e.last)
      && Array.isArray(e.history) && e.history.every((h) => Array.isArray(h) && day(h[0]) && num(h[1]) && num(h[2])))
    && isObj(s.streak) && num(s.streak.count) && num(s.streak.freezes) && num(s.streak.best) && (s.streak.last === null || day(s.streak.last))
    && Array.isArray(s.cards) && s.cards.every((c) => isObj(c) && typeof c.id === 'string' && typeof c.front === 'string' && typeof c.back === 'string' && (!c.seen || (day(c.due) && num(c.interval) && num(c.ease) && num(c.reps))))
    && Array.isArray(s.seenArguments) && s.seenArguments.every(num)
    && Array.isArray(s.palace) && s.palace.length >= 20 && s.palace.every((p) => typeof p === 'string')
    && (s.lastPalace === null || (isObj(s.lastPalace) && Array.isArray(s.lastPalace.words) && Array.isArray(s.lastPalace.stops) && day(s.lastPalace.day)))
    && (s.activeFocus === null || (isObj(s.activeFocus) && num(s.activeFocus.start) && num(s.activeFocus.minutes) && num(s.activeFocus.drifts) && typeof s.activeFocus.task === 'string'))
    && Array.isArray(s.checks) && s.checks.every((c) => isObj(c) && day(c.day) && ['digits', 'calc', 'focus'].every((k) => num(c[k])))
    && (s.start === null || day(s.start)) && ['short', 'standard', 'long'].includes(s.length) && typeof s.voice === 'boolean'
    && isObj(s.detail) && Object.values(s.detail).every((t) => isObj(t) && num(t.n) && num(t.right)) && isObj(s.focusDone) && Object.values(s.focusDone).every(num)
    && isObj(s.breathDone) && Object.values(s.breathDone).every(num)
    && isObj(s.bell) && [0, 30, 60, 120].includes(s.bell.every) && Number.isInteger(s.bell.sessions) && s.bell.sessions >= 0
    && Array.isArray(s.missedSums) && s.missedSums.every((x) => isObj(x) && typeof x.text === 'string' && num(x.answer) && num(x.step) && day(x.due))
    && isObj(s.badges) && Object.values(s.badges).every(day);
}

// Brings older saved progress and backups up to date. Results from retired exercises are kept, not shown.
export function migrate(s) {
  if (!isObj(s)) return s;
  const out = { breathDone: {}, missedSums: [], bell: { every: 0, sessions: 0 }, ...s };
  if (isObj(s.days)) out.days = Object.fromEntries(Object.entries(s.days).map(([k, d]) => [k, isObj(d) && Array.isArray(d.plan) ? { ...d, plan: d.plan.filter((id) => id !== 'calibrate') } : d]));
  return out;
}

export function load() {
  let raw = null;
  try { raw = localStorage.getItem(KEY); } catch { /* storage blocked */ }
  if (!raw) return freshState();
  try {
    const s = migrate(JSON.parse(raw));
    if (validState(s)) return s;
  } catch { /* fall through */ }
  // Never overwrite data we couldn't read: set it aside first.
  try { localStorage.setItem(`${KEY}-unreadable-${Date.now()}`, raw); } catch { /* full */ }
  return freshState();
}
export function save(state) {
  try { localStorage.setItem(KEY, JSON.stringify(state)); return true; } catch { return false; }
}
