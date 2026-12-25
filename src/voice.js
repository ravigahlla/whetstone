// Optional spoken answers. Off unless turned on in Progress, and only listens after Speak is tapped.
const Recognition = globalThis.SpeechRecognition || globalThis.webkitSpeechRecognition;
export const supported = Boolean(Recognition);
let rec = null, wanted = false, handler = null, btn = null, began = 0, quickEnds = 0;

// The current question registers what to do with speech; returns a function that unregisters it.
export function hear(fn) {
  handler = fn;
  return () => { if (handler === fn) handler = null; };
}
function paint(text) {
  if (!btn) return;
  btn.textContent = text || (wanted ? 'Listening' : 'Speak');
  btn.setAttribute('aria-pressed', String(wanted));
}
export function stop() {
  wanted = false;
  rec?.abort();
  rec = null;
  paint();
}
function start() {
  wanted = true; quickEnds = 0;
  rec = new Recognition();
  rec.lang = navigator.language || 'en';
  rec.continuous = true;
  const mine = rec;
  rec.onresult = (e) => {
    if (mine !== rec) return;
    for (let i = e.resultIndex; i < e.results.length; i++) if (e.results[i].isFinal) handler?.(e.results[i][0].transcript);
  };
  rec.onerror = (e) => {
    if (mine !== rec || e.error === 'no-speech' || e.error === 'aborted') return;
    stop();
    paint(e.error === 'not-allowed' ? 'Mic blocked' : 'Voice unavailable');
  };
  // Phones stop listening after a pause, so pick up again while it's still wanted.
  // Some iPhone versions end at once every time in home screen apps, so give up after three.
  rec.onend = () => {
    if (mine !== rec || !wanted) return;
    quickEnds = Date.now() - began < 1000 ? quickEnds + 1 : 0;
    if (quickEnds >= 3) { stop(); paint('Voice unavailable'); return; }
    setTimeout(() => { if (mine === rec && wanted) begin(); }, 250);
  };
  begin();
}
function begin() {
  began = Date.now();
  try { rec.start(); paint(); } catch { stop(); paint('Voice unavailable'); }
}
export function toggle() {
  btn = Object.assign(document.createElement('button'), { type: 'button', className: 'mic' });
  btn.addEventListener('click', () => (wanted ? stop() : start()));
  paint();
  return btn;
}
