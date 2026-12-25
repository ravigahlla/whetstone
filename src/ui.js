import * as voice from './voice.js';
import { matchOption, spokenDigits, spokenNumber } from './core.js';

// Small DOM helpers. Text always goes in as text nodes, never as HTML.
const SVG = 'http://www.w3.org/2000/svg';
function build(el, props, kids) {
  for (const [k, v] of Object.entries(props || {})) {
    if (v == null || v === false) continue;
    if (k.startsWith('on')) el.addEventListener(k.slice(2), v);
    else if (k === 'value' || k === 'disabled') el[k] = v;
    else el.setAttribute(k, v === true ? '' : v);
  }
  el.append(...kids.flat(Infinity).filter((x) => x != null && x !== false));
  return el;
}
export const h = (tag, props, ...kids) => build(document.createElement(tag), props, kids);
export const s = (tag, props, ...kids) => build(document.createElementNS(SVG, tag), props, kids);
export const put = (parent, ...kids) => { parent.replaceChildren(...kids.flat(Infinity).filter((x) => x != null && x !== false)); return parent; };

export function meter(value, label) {
  const fill = h('i');
  fill.style.width = `${Math.max(0, Math.min(1, value)) * 100}%`;
  return h('span', { class: 'meter', role: 'img', 'aria-label': label }, fill);
}

// A promise that rejects as soon as the exercise is abandoned.
export function until(signal, start) {
  return new Promise((resolve, reject) => {
    if (signal.aborted) { reject(signal.reason); return; }
    let cleanup;
    const end = (fn) => (v) => { signal.removeEventListener('abort', onAbort); cleanup?.(); fn(v); };
    const onAbort = () => end(reject)(signal.reason);
    signal.addEventListener('abort', onAbort);
    cleanup = start(end(resolve));
  });
}
export const sleep = (signal, ms) => until(signal, (done) => { const t = setTimeout(done, ms); return () => clearTimeout(t); });

// Responds on touch-down for speed, and still works from a keyboard or screen reader.
export function fastTap(el, fn) {
  el.addEventListener('pointerdown', (e) => { if (e.button === 0) fn(); });
  el.addEventListener('click', (e) => { if (e.detail === 0) fn(); });
  return el;
}

export function button(label, onclick, cls = 'btn') { return h('button', { type: 'button', class: cls, onclick }, label); }
export const press = (signal, el) => until(signal, (done) => { el.addEventListener('click', done, { once: true }); });

// Shows options, marks the choice, explains it, and waits for Continue. Resolves with the choice.
export async function choose(ctx, { head, body, options, answer, why, help }) {
  const { stage, signal } = ctx;
  const buttons = options.map((o) => h('button', { type: 'button', class: 'option' }, o));
  const after = h('div', { class: 'after', 'aria-live': 'polite' });
  put(stage, head && h('p', { class: 'count' }, head), h('div', { class: 'prompt' }, body), h('div', { class: 'options' }, buttons), after, help);
  const i = await until(signal, (done) => { buttons.forEach((b, k) => b.addEventListener('click', () => done(k), { once: true }));
    return voice.hear((text) => { const k = matchOption(text, options); if (k >= 0) done(k); });
  });
  const right = options[i] === answer;
  buttons.forEach((b, k) => {
    b.disabled = true;
    if (options[k] === answer) b.classList.add('right');
    else if (k === i) b.classList.add('wrong');
  });
  const next = button('Continue', null);
  put(after, h('p', { class: 'verdict' }, right ? '✓ Correct' : `✗ The answer is ${answer}`), why && h('p', {}, why), next);
  next.scrollIntoView({ block: 'nearest' });
  await Promise.race([press(signal, next), until(signal, (done) => voice.hear((text) => { if (/\b(continue|next)\b/i.test(text)) done(); }))]);
  return options[i];
}

// On-screen number pad. Resolves with the digits typed, or null when time runs out.
export function keypad(ctx, { head, prompt, max = 7, group = 0, digits = false, deadline = 0, submit = 'Enter' }) {
  const { stage, signal } = ctx;
  let typed = '';
  const out = h('output', { class: 'typed', 'aria-live': 'polite' });
  const show = () => {
    out.textContent = (group ? typed.replace(new RegExp(`(\\d{${group}})(?=\\d)`, 'g'), '$1 ') : typed) || '\u00a0';
  };
  show();
  return until(signal, (done) => {
    const act = (k) => {
      if (k === 'del') typed = typed.slice(0, -1);
      else if (k === 'ok') { if (typed) done(typed); return; }
      else if (typed.length < max) typed += k;
      show();
    };
    const keys = ['1', '2', '3', '4', '5', '6', '7', '8', '9', 'del', '0', 'ok'];
    const label = { del: '⌫', ok: submit };
    put(stage, head, h('div', { class: 'prompt big' }, prompt), out,
      h('div', { class: 'pad' }, keys.map((k) => fastTap(h('button', { type: 'button', class: `key ${k === 'ok' ? 'go' : ''}`, 'aria-label': k === 'del' ? 'Delete' : null }, label[k] || k), () => act(k)))));
    const onKey = (e) => {
      if (/^\d$/.test(e.key)) act(e.key);
      else if (e.key === 'Backspace') act('del');
      else if (e.key === 'Enter') { e.preventDefault(); act('ok'); }
    };
    document.addEventListener('keydown', onKey);
    const quiet = voice.hear((text) => {
      if (digits) {
        typed = (typed + spokenDigits(text)).slice(0, max);
        show();
        if (/\b(enter|done)\b/i.test(text)) act('ok');
        return;
      }
      const n = spokenNumber(text);
      if (n !== null && String(n).length <= max) { typed = String(n); show(); act('ok'); }
    });
    const t = deadline ? setTimeout(() => done(null), Math.max(0, deadline - performance.now())) : 0;
    return () => { quiet(); document.removeEventListener('keydown', onKey); clearTimeout(t); };
  });
}

export function timerBar(ms) {
  const bar = h('i');
  bar.animate([{ transform: 'scaleX(1)' }, { transform: 'scaleX(0)' }], { duration: ms, fill: 'forwards' });
  return h('span', { class: 'timer', 'aria-hidden': 'true' }, bar);
}

export async function shareFile(name, text) {
  const file = new File([text], name, { type: 'application/json' });
  if (navigator.canShare?.({ files: [file] })) {
    try { await navigator.share({ files: [file] }); return true; } catch (e) { if (e.name === 'AbortError') return false; }
  }
  const url = URL.createObjectURL(file);
  const a = h('a', { href: url, download: name });
  document.body.append(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 60000);
  return true;
}
