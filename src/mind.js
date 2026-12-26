// Steady Mind: CBT skills for anxiety and anger. Everything typed here goes through the encrypted
// vault, drafts included. Never put any of it in the main saved state, a log or a link.
import { Vault, validEnvelope, weakPasscode } from './vault.js';
import * as passkey from './passkey.js';
import { addDays, dayDiff } from './core.js';
import { h, put, button, sleep } from './ui.js';

const IDLE_MS = 5 * 60000, AWAY_MS = 30000;
const nice = (d) => new Date(`${d}T12:00`).toLocaleDateString('en', { day: 'numeric', month: 'short', year: 'numeric' });
const link = (href, text) => h('a', { href, target: '_blank', rel: 'noopener noreferrer' }, text);

export function createMind({ today }) {
  const vault = new Vault(localStorage);
  const root = h('div', { class: 'mind' });
  let view = 'home', shown = false, calm = null, idle = 0, draftTimer = 0, prompting = false, canUseDevice = false, hiddenAt = 0, easyPasscode = false, addingDevice = false;
  passkey.supported().then((yes) => { canUseDevice = yes; if (shown && view === 'home') render(); });

  // ---------- Locking ----------
  function flush() { if (draftTimer) { clearTimeout(draftTimer); draftTimer = 0; vault.save(); } }
  function lock() { flush(); vault.lock(); clearTimeout(idle); addingDevice = false; }
  function lockAndShow() { if (vault.open) { lock(); if (shown) render(); } }
  function stayOpen() { clearTimeout(idle); if (vault.open) idle = setTimeout(lockAndShow, IDLE_MS); }
  for (const type of ['pointerdown', 'keydown', 'input']) root.addEventListener(type, stayOpen);
  // The Face ID or Touch ID sheet can briefly hide the app, so wait for it to finish before locking.
  async function withPrompt(job) {
    prompting = true;
    try { return await job(); } finally { prompting = false; if (document.visibilityState === 'hidden') hide(); }
  }
  // Locking even when nothing is open yet stops an unlock that's still working from finishing unseen.
  function hide() { hiddenAt ||= Date.now(); calm?.abort('hidden'); if (prompting) return; if (vault.open) lockAndShow(); else lock(); }
  // After a short trip, such as to a password manager, a half-typed passcode is kept. After a longer
  // one it's cleared, and entries lock even if a Face ID or Touch ID sheet was up.
  function returned() {
    const away = hiddenAt ? Date.now() - hiddenAt : 0;
    hiddenAt = 0;
    if (away > AWAY_MS) { const wasOpen = vault.open; lock(); if (shown && (wasOpen || root.querySelector('input[type=password]'))) render(); }
  }
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') returned(); });
  function leave() { calm?.abort('left'); lock(); shown = false; view = 'home'; root.replaceChildren(); }

  // ---------- Building blocks ----------
  const open = (next) => { flush(); calm?.abort('left'); view = next; render(); scrollTo(0, 0); };
  const top = (title) => [button('Back to Steady Mind', () => open('home'), 'link'), h('h1', {}, title)];
  const row = (name, what, next, side) => h('li', {}, h('button', { type: 'button', class: 'row', onclick: () => open(next) }, h('span', { class: 'grow' }, h('strong', {}, name), h('small', {}, what)), side && h('small', {}, side)));
  // Builds a form whose half-finished answers are kept, encrypted, until it's saved.
  function form(id, fields, submit, onsave, start = {}) {
    const saved = { ...start, ...vault.data.drafts[id] }, inputs = {};
    const msg = h('p', { role: 'status' });
    const keep = () => {
      if (!vault.open) return;
      vault.data.drafts[id] = Object.fromEntries(Object.entries(inputs).map(([k, el]) => [k, el.value]));
      clearTimeout(draftTimer);
      draftTimer = setTimeout(() => { draftTimer = 0; vault.save(); }, 400);
    };
    const parts = fields.map(({ name, label, help, type = 'text', options, value = '', min }) => {
      const key = `mind-${name}`, out = type === 'range' && h('output', { for: key });
      const el = inputs[name] = type === 'text' ? h('textarea', { id: key, rows: 3, maxlength: 4000, autocomplete: 'off' })
        : type === 'select' ? h('select', { id: key }, options.map((o) => h('option', { value: o }, o)))
        : h('input', { id: key, type, min: type === 'range' ? 0 : min, max: type === 'range' ? 100 : null, step: type === 'range' ? 5 : null });
      el.value = saved[name] ?? value;
      const paint = () => { if (out) out.textContent = `${el.value}%`; };
      el.addEventListener('input', () => { paint(); keep(); });
      paint();
      return [h('label', { for: key }, label, out && [' ', out]), help && h('p', { class: 'hint' }, help), el];
    });
    return h('form', { onsubmit: async (e) => {
      e.preventDefault();
      if (!vault.open) return;
      const values = Object.fromEntries(Object.entries(inputs).map(([k, el]) => [k, el.value.trim()]));
      const missing = fields.find((f) => f.required && !values[f.name]);
      if (missing) { msg.textContent = `Fill in “${missing.label}” first.`; inputs[missing.name].focus(); return; }
      clearTimeout(draftTimer); draftTimer = 0;
      const before = JSON.stringify(vault.data);
      onsave(values); delete vault.data.drafts[id];
      if (await vault.save()) { if (vault.open) onsave.done(); }
      else { if (vault.open) Object.assign(vault.data, JSON.parse(before)); msg.textContent = 'That couldn’t be saved. Free some space on your phone and try again.'; }
    } }, parts, h('button', { class: 'btn', type: 'submit' }, submit), msg);
  }
  const saving = (change, then) => Object.assign(change, { done: () => open(then) });
  const remove = (list, id, what) => button('Delete', async () => {
    if (!confirm(`Delete this ${what}? This can’t be undone.`) || !vault.open) return;
    vault.data[list] = vault.data[list].filter((x) => x.id !== id);
    delete vault.data.drafts[`check:${id}`];
    await vault.save(); render();
  }, 'link');
  const lines = (pairs) => h('dl', {}, pairs.filter(([, v]) => v).map(([k, v]) => [h('dt', {}, k), h('dd', {}, v)]));

  // ---------- Getting in ----------
  const passInput = (id, label, fresh) => [h('label', { for: id }, label), h('input', { id, type: 'password', autocomplete: fresh ? 'new-password' : 'current-password', autocapitalize: 'off', required: true })];
  const read = (id) => root.querySelector(`#${id}`).value;
  const weak = (a, b) => weakPasscode(a) || (a !== b ? 'The two passcodes don’t match.' : '');
  function setUp() {
    const msg = h('p', { role: 'status' }), sure = h('input', { type: 'checkbox', id: 'mind-sure', required: true });
    return h('form', { class: 'panel', onsubmit: async (e) => {
      e.preventDefault();
      const a = read('mind-new'), problem = weak(a, read('mind-again'));
      if (problem) { msg.textContent = problem; return; }
      msg.textContent = 'Encrypting…';
      try { await vault.create(a); easyPasscode = false; stayOpen(); if (shown) render(); } catch { msg.textContent = 'That didn’t work. Check your phone has free space and try again.'; }
    } }, h('h2', {}, 'Set up your private entries'), h('p', {}, 'Thought checks, worries and your anger plan are encrypted on this phone. Choose a passcode to open them: four or more unrelated words, or one made by your password manager.', canUseDevice && ' You can turn on Face ID or Touch ID next.'),
    passInput('mind-new', 'New passcode', true), passInput('mind-again', 'Type it again', true),
    h('label', { class: 'check' }, sure, h('span', {}, 'I understand that nobody can recover my entries if I forget this')), h('button', { class: 'btn', type: 'submit' }, 'Create'), msg);
  }
  function unlockForm() {
    const e = vault.envelope(), msg = h('p', { role: 'status' });
    if (!e) return h('section', { class: 'panel' }, h('h2', {}, 'Your private entries can’t be read'), h('p', {}, 'The stored copy is damaged. If you have a backup, restore it from Progress. Nothing has been deleted.'), eraseButton());
    const result = (r, wrong) => {
      if (r === 'open') { stayOpen(); if (shown) render(); } else msg.textContent = r === 'wrong' ? wrong : r === 'cancelled' ? 'That stopped because you left the app. Try again.' : 'Your entries are damaged and can’t be opened. If you have a backup, restore it from Progress.';
    };
    return h('section', { class: 'panel' }, h('h2', {}, 'Your private entries are locked'),
      e.device && canUseDevice && button('Unlock with Face ID or Touch ID', async () => {
        try { result(await withPrompt(async () => vault.unlockWithDevice(await passkey.readSecret(e.device))), 'That didn’t match. Use your passcode.'); } catch { msg.textContent = 'That didn’t work. Try again, or use your passcode.'; }
      }),
      h('form', { onsubmit: async (ev) => {
        ev.preventDefault();
        msg.textContent = 'Opening…';
        const pass = read('mind-pass'), r = await vault.unlock(pass);
        if (r === 'open') easyPasscode = weakPasscode(pass) !== '';
        result(r, 'That passcode isn’t right.');
      } }, passInput('mind-pass', 'Passcode'), h('button', { class: `btn ${e.device && canUseDevice ? 'quiet' : ''}`, type: 'submit' }, 'Unlock')), msg);
  }
  const eraseButton = () => button('Delete all private entries', () => {
    if (!confirm('Delete every thought check, worry and plan on this phone? This can’t be undone. Backup files you’ve saved are not affected.')) return;
    clearTimeout(draftTimer); draftTimer = 0; vault.erase(); open('home');
  }, 'btn quiet');
  function security() {
    const msg = h('p', { role: 'status' }), device = vault.envelope()?.device;
    return h('details', { class: 'security' }, h('summary', {}, 'Security'),
      h('p', {}, 'Your entries lock when you leave this section or the app, and after five minutes without a touch.'),
      device ? h('form', { onsubmit: async (e) => {
        e.preventDefault();
        msg.textContent = 'Turning off…';
        flush();
        const ok = await vault.removeDevice(read('mind-off')).catch(() => null);
        if (ok && vault.open && shown) render(); else msg.textContent = ok === false ? 'That passcode isn’t right.' : 'That couldn’t be saved. Try again.';
      } }, h('h3', {}, 'Face ID or Touch ID is on'), h('p', {}, 'After turning it off, also delete the “Whetstone” passkey in the Passwords app or your password manager.'), passInput('mind-off', 'Your passcode'), h('button', { class: 'btn quiet', type: 'submit' }, 'Turn off Face ID or Touch ID'))
        : !canUseDevice ? h('p', { class: 'note' }, 'Face ID and Touch ID unlock isn’t available here.')
        : !addingDevice ? h('form', { onsubmit: async (e) => {
          e.preventDefault();
          msg.textContent = 'Checking…';
          const ok = await vault.check(read('mind-on'));
          if (!vault.open || !shown) return;
          if (ok) { addingDevice = true; render(); root.querySelector('.security').open = true; } else msg.textContent = 'That passcode isn’t right.';
        } }, h('h3', {}, 'Face ID or Touch ID'), h('p', {}, 'If your face or finger isn’t recognised, your iPhone may accept its own passcode instead. Anyone who knows that could then open these entries. If someone else knows it, leave this off.'), passInput('mind-on', 'Your passcode for these entries'), h('button', { class: 'btn quiet', type: 'submit' }, 'Continue'))
        : button('Turn on Face ID or Touch ID', async () => {
          try {
            await withPrompt(async () => { await vault.addDevice(await passkey.register()); });
            addingDevice = false;
            if (vault.open && shown) render();
          } catch (e) { msg.textContent = e.message === 'unsupported' ? 'This phone can’t use Face ID or Touch ID to encrypt web app data. Keep using your passcode. You can delete the unused “Whetstone” passkey in the Passwords app.' : 'That wasn’t turned on. Your passcode still works.'; }
        }),
      h('form', { onsubmit: async (e) => {
        e.preventDefault();
        const next = read('mind-next'), problem = weak(next, read('mind-next2'));
        if (problem) { msg.textContent = problem; return; }
        msg.textContent = 'Changing…';
        flush();
        const ok = await vault.changePasscode(read('mind-old'), next).catch(() => null);
        e.target.reset();
        if (ok) easyPasscode = false;
        msg.textContent = ok ? `Passcode changed.${device ? ' Turn Face ID or Touch ID on again if you want it.' : ''} Older backups still open with the old one.` : ok === false ? 'Your current passcode isn’t right.' : 'That couldn’t be saved. Your old passcode still works.';
      } }, h('h3', {}, 'Change passcode'), passInput('mind-old', 'Current passcode'), passInput('mind-next', 'New passcode', true), passInput('mind-next2', 'Type it again', true), h('button', { class: 'btn quiet', type: 'submit' }, 'Change passcode')),
      msg, eraseButton());
  }

  // ---------- Screens ----------
  const help = () => h('details', {}, h('summary', {}, 'When to get more help'),
    h('p', {}, 'These are skills to practise, not treatment. Talk to a doctor or therapist if anxiety or anger is affecting your sleep, work or relationships, or if it isn’t easing.'),
    h('p', {}, h('strong', {}, 'If you might hurt yourself or someone else, get help now. '), 'In immediate danger, call your local emergency number.'),
    h('ul', {}, h('li', {}, 'US and Canada: call or text ', h('a', { href: 'tel:988' }, '988')), h('li', {}, 'UK and Ireland: call Samaritans on ', h('a', { href: 'tel:116123' }, '116 123')), h('li', {}, 'Anywhere else: ', link('https://findahelpline.com', 'findahelpline.com'))));
  const research = () => h('details', {}, h('summary', {}, 'What the research says'),
    h('p', {}, 'Across 47 trials, digital programmes helped people with anxiety disorders, including programmes with no therapist. ', link('https://doi.org/10.1017/S0033291721001999', 'Read more')),
    h('p', {}, 'Across 154 studies, activities that calm the body reduced anger, and venting didn’t. ', link('https://pubmed.ncbi.nlm.nih.gov/38518585/', 'Read more')),
    h('p', {}, 'One trial found that short online exercises in noticing and rethinking angry feelings helped, with some therapist support. ', link('https://pubmed.ncbi.nlm.nih.gov/36409100/', 'Read more')),
    h('p', {}, 'Those studies tested full programmes. These tools use the same ideas but haven’t been tested themselves.'));
  const dueWorries = () => vault.data.worries.filter((w) => !w.result && dayDiff(w.check, today()) >= 0);

  const screens = {
    home: () => {
      const due = vault.open ? dueWorries().length : 0;
      return [h('h1', {}, 'Steady Mind'), h('p', { class: 'lead' }, 'Skills from cognitive behavioural therapy for anxiety and anger. No scores, no streaks.'),
        button('Calm down now', () => open('calm')), h('p', { class: 'hint' }, 'Two minutes of slow breathing. Saves nothing.'),
        !vault.exists ? setUp() : !vault.open ? unlockForm() : [
          easyPasscode && h('p', { class: 'note' }, 'Your passcode is easier to guess than the app now allows. Change it under Security.'),
          h('h2', {}, 'Private entries'),
          h('ul', { class: 'list' }, row('Thought check', 'Test an anxious or angry thought against the facts', 'thought'), row('Worry test', 'See whether what you fear happens', 'worry', due ? `${due} to check` : null), row('Anger plan', 'Decide now what you’ll do next time', 'plan')),
          button('Lock', lockAndShow, 'btn quiet'), security()],
        help(), research()];
    },
    calm: () => {
      const word = h('p', { class: 'breathword', 'aria-live': 'off' }, 'Get comfortable'), ring = h('div', { class: 'ring' }, word), left = h('p', { class: 'count center' }, 'Let your shoulders drop'), after = h('div', { 'aria-live': 'polite' });
      const ctl = calm = new AbortController();
      const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
      const move = (to, ms) => { if (!still) ring.animate([{ transform: `scale(${to === 1 ? 0.6 : 1})` }, { transform: `scale(${to})` }], { duration: ms, easing: 'ease-in-out', fill: 'forwards' }); };
      (async () => {
        let wake = null;
        try { wake = await navigator.wakeLock.request('screen'); } catch { /* unsupported */ }
        try {
          await sleep(ctl.signal, 2500);
          for (let i = 0; i < 12; i++) {
            const s = (12 - i) * 10;
            left.textContent = `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')} left`;
            word.textContent = 'Breathe in'; move(1, 4000); await sleep(ctl.signal, 4000);
            word.textContent = 'Breathe out'; move(0.6, 6000); await sleep(ctl.signal, 6000);
          }
          word.textContent = 'Done'; left.textContent = '';
          put(after, h('p', { class: 'note' }, 'Still wound up? Go round again, or step away from the situation for 20 minutes before you respond.'), button('Two more minutes', () => open('calm')));
        } catch { if (ctl.signal.reason === 'hidden' && view === 'calm') open('home'); } finally { wake?.release().catch(() => {}); }
      })();
      return [top('Calm down now'), h('div', { class: 'ringbox' }, ring), left, h('p', { class: 'hint center' }, 'In for 4 seconds, out for 6. If you feel dizzy, breathe normally.'), after];
    },
    thought: () => [top('Thought check'), h('p', { class: 'lead' }, 'Treat the thought as a guess to test, not a fact. The aim is a fairer view, not a cheerful one.'),
      form('thought', [
        { name: 'what', label: 'What happened?', help: 'Only what a camera would have recorded.', required: true },
        { name: 'thought', label: 'What went through your mind?', required: true },
        { name: 'feeling', label: 'Main feeling', type: 'select', options: ['Anxious', 'Angry', 'Both', 'Something else'], value: 'Anxious' },
        { name: 'before', label: 'How strong is it?', type: 'range', value: 50 },
        { name: 'for', label: 'What facts support the thought?' },
        { name: 'against', label: 'What facts don’t fit it?', help: 'What would you say to a friend who thought this? What else could explain it?' },
        { name: 'fair', label: 'What’s a fairer way to see it?', required: true },
        { name: 'after', label: 'How strong is the feeling now?', type: 'range', value: 50 },
      ], 'Save', saving((v) => { vault.data.thoughts.unshift({ id: crypto.randomUUID(), day: today(), ...v, before: Number(v.before), after: Number(v.after) }); }, 'thoughts')),
      vault.data.thoughts.length > 0 && button(`Past thought checks (${vault.data.thoughts.length})`, () => open('thoughts'), 'btn quiet')],
    thoughts: () => [top('Past thought checks'), button('New thought check', () => open('thought')),
      vault.data.thoughts.length ? vault.data.thoughts.map((t) => h('details', {}, h('summary', {}, nice(t.day), h('small', {}, `${t.before}% to ${t.after}%`)),
        lines([['What happened', t.what], ['The thought', t.thought], ['Feeling', t.feeling], ['Facts for it', t.for], ['Facts against it', t.against], ['A fairer view', t.fair]]), remove('thoughts', t.id, 'thought check'))) : h('p', { class: 'note' }, 'Nothing saved yet.')],
    worry: () => {
      const { worries } = vault.data, due = dueWorries(), done = worries.filter((w) => w.result), waiting = worries.filter((w) => !w.result && !due.includes(w));
      const no = done.filter((w) => w.result === 'No').length;
      return [top('Worry test'), h('p', { class: 'lead' }, 'Write down exactly what you fear will happen, then come back and see. Use it for worries about everyday things, not for real danger that needs action now.'),
        due.length > 0 && h('section', {}, h('h2', {}, 'Ready to check'), h('ul', { class: 'list' }, due.map((w) => row(w.fear, `You said ${w.sure}% likely on ${nice(w.day)}`, `check:${w.id}`)))),
        h('h2', {}, 'New worry'),
        form('worry', [
          { name: 'fear', label: 'What do you fear will happen?', help: 'Be specific enough that you could tell whether it did.', required: true },
          { name: 'sure', label: 'How likely does it feel?', type: 'range', value: 50 },
          { name: 'check', label: 'When will you know?', type: 'date', value: addDays(today(), 7), min: today(), required: true },
        ], 'Save worry', saving((v) => { vault.data.worries.unshift({ id: crypto.randomUUID(), day: today(), fear: v.fear, sure: Number(v.sure), check: v.check, result: null }); }, 'worry')),
        waiting.length > 0 && h('section', {}, h('h2', {}, 'Waiting'), waiting.map((w) => h('details', {}, h('summary', {}, nice(w.check), h('small', {}, `${w.sure}%`)), h('p', {}, w.fear), button('Check it now', () => open(`check:${w.id}`), 'link'), remove('worries', w.id, 'worry')))),
        done.length > 0 && h('section', {}, h('h2', {}, 'Checked'), h('p', { class: 'note' }, `${no} of ${done.length} didn’t happen.`),
          done.map((w) => h('details', {}, h('summary', {}, nice(w.check), h('small', {}, { No: 'Didn’t happen', Partly: 'Partly happened', Yes: 'Happened' }[w.result])), lines([['You feared', w.fear], ['How likely it felt', `${w.sure}%`], ['What happened', w.outcome], ['How you coped', w.coped]]), remove('worries', w.id, 'worry'))))];
    },
    check: (id) => {
      const w = vault.data.worries.find((x) => x.id === id);
      if (!w) return screens.worry();
      return [top('Did it happen?'), h('div', { class: 'note' }, h('p', {}, w.fear), h('small', {}, `You said ${w.sure}% likely on ${nice(w.day)}`)),
        form(`check:${id}`, [
          { name: 'result', label: 'Did it happen?', type: 'select', options: ['No', 'Partly', 'Yes'], value: 'No' },
          { name: 'outcome', label: 'What actually happened?', required: true },
          { name: 'coped', label: 'If any of it happened, how did you cope?' },
        ], 'Save', saving((v) => { Object.assign(vault.data.worries.find((x) => x.id === id), v); }, 'worry'))];
    },
    plan: () => {
      const { plan } = vault.data;
      return [top('Anger plan'), h('p', { class: 'lead' }, 'Decide while you’re calm, so you don’t have to when you’re not. Read it now and then to keep it fresh.'),
        form('plan', [
          { name: 'triggers', label: 'What usually sets you off?', required: true },
          { name: 'signs', label: 'What are your early signs?', help: 'A tight jaw, a raised voice, a hot face.' },
          { name: 'instead', label: 'When you notice them, what will you do instead?', help: 'For example: “If my voice rises, I will say I need a break and walk outside.” Calming down works better than letting it out.', required: true },
          { name: 'later', label: 'How will you come back to it once you’re calm?' },
        ], plan ? 'Update plan' : 'Save plan', saving((v) => { vault.data.plan = { ...v, day: today() }; }, 'home'), plan || {}),
        plan && h('p', { class: 'hint' }, `Last updated ${nice(plan.day)}`)];
    },
  };
  function render() {
    const [name, id] = view.split(':');
    // A locked view shows the way in, then returns to where you were.
    put(root, vault.open || name === 'home' || name === 'calm' ? screens[name](id) : [button('Back to Steady Mind', () => open('home'), 'link'), h('h1', {}, 'Steady Mind'), vault.exists ? unlockForm() : setUp()]);
  }

  return {
    screen() { shown = true; view = 'home'; render(); return root; },
    home: () => open('home'), leave, hide,
    backup: () => vault.envelope() ?? undefined,
    exists: () => vault.exists,
    validBackup: validEnvelope,
    restore(e) { clearTimeout(draftTimer); draftTimer = 0; vault.restore(e); },
  };
}
