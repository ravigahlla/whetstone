// Encrypted storage for private entries. Nothing here is ever written to the phone unencrypted.
// A random key encrypts the entries. That key is itself stored only in locked form: once under the
// passcode and, if turned on, once under a secret the phone releases after Face ID, Touch ID or, if
// those fail, the phone's own passcode.
const KEY = 'whetstone-mind';
export const ITERATIONS = 600000;
const enc = new TextEncoder(), dec = new TextDecoder();
export const random = (n) => crypto.getRandomValues(new Uint8Array(n));
export const to64 = (buf) => btoa(Array.from(new Uint8Array(buf), (b) => String.fromCharCode(b)).join(''));
export const from64 = (s) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0));

// The label ties each locked box to its purpose, so one can't be swapped for another.
async function seal(key, bytes, label) {
  const iv = random(12);
  return { iv: to64(iv), data: to64(await crypto.subtle.encrypt({ name: 'AES-GCM', iv, additionalData: enc.encode(label) }, key, bytes)) };
}
const unseal = (key, box, label) => crypto.subtle.decrypt({ name: 'AES-GCM', iv: from64(box.iv), additionalData: enc.encode(label) }, key, from64(box.data));
const importKey = (raw) => crypto.subtle.importKey('raw', raw, 'AES-GCM', false, ['encrypt', 'decrypt']);
async function passcodeKey(passcode, salt, iterations) {
  const base = await crypto.subtle.importKey('raw', enc.encode(passcode.normalize('NFKC')), 'PBKDF2', false, ['deriveKey']);
  return crypto.subtle.deriveKey({ name: 'PBKDF2', hash: 'SHA-256', salt, iterations }, base, { name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']);
}
async function deviceKey(secret) {
  const base = await crypto.subtle.importKey('raw', secret, 'HKDF', false, ['deriveKey']);
  return crypto.subtle.deriveKey({ name: 'HKDF', hash: 'SHA-256', salt: new Uint8Array(32), info: enc.encode('whetstone entries') }, base, { name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']);
}

const isObj = (x) => x !== null && typeof x === 'object' && !Array.isArray(x);
const b64 = (x) => typeof x === 'string' && x.length > 0 && /^[A-Za-z0-9+/]+={0,2}$/.test(x);
const isBox = (x) => isObj(x) && b64(x.iv) && b64(x.data);
export const validEnvelope = (e) => isObj(e) && e.v === 1 && isBox(e.entries)
  && isBox(e.pass) && b64(e.pass.salt) && Number.isInteger(e.pass.iter) && e.pass.iter >= 100000 && e.pass.iter <= 5000000
  && (e.device === null || (isBox(e.device) && b64(e.device.id) && b64(e.device.salt)));

// Why a new passcode would be easy to guess, or '' if it's fine. Existing passcodes always still work.
const COMMON = ['password', 'passcode', 'iloveyou', 'qwertyuiop', 'qwerty', 'asdfghjkl', 'zxcvbnm', 'letmein', 'welcome', 'monkey', 'dragon', 'football', 'baseball', 'sunshine', 'princess', 'admin', 'login', 'whetstone', 'steadymind', 'steady', 'mind', 'secret', 'abcdefgh', 'abcdef', 'abcd', 'abc', 'hello', 'master', 'superman', 'batman', 'trustno', 'iphone', 'apple', 'love'];
export function weakPasscode(passcode) {
  const p = passcode.normalize('NFKC').trim().toLowerCase();
  if (p.length < 12) return 'Use at least 12 characters. Four or more unrelated words work well.';
  if (!/\p{L}/u.test(p)) return 'Dates and numbers are easy to guess. Use four or more unrelated words.';
  let rest = p.replace(/[@4]/g, 'a').replace(/0/g, 'o').replace(/[1!]/g, 'i').replace(/3/g, 'e').replace(/[$5]/g, 's');
  for (const word of COMMON) rest = rest.replaceAll(word, '');
  if (new Set(p).size < 6 || rest.replace(/[^\p{L}]/gu, '').length < 6) return 'That’s one of the first things someone would guess. Use four or more unrelated words.';
  if (p.length < 16 && /^[^\p{L}]*\p{L}+[^\p{L}]*$/u.test(p)) return 'One word or name with numbers is easy to guess. Use four or more unrelated words, with spaces.';
  return '';
}

export const freshEntries = () => ({ v: 1, thoughts: [], worries: [], plan: null, drafts: {} });
const validEntries = (d) => isObj(d) && d.v === 1 && Array.isArray(d.thoughts) && d.thoughts.every(isObj) && Array.isArray(d.worries) && d.worries.every(isObj) && (d.plan === null || isObj(d.plan)) && isObj(d.drafts);

export class Vault {
  #storage; #session = null; #locks = 0; #wipes = 0; #queue = Promise.resolve();
  constructor(storage) { this.#storage = storage; }
  get exists() { return this.#storage.getItem(KEY) !== null; }
  get open() { return this.#session !== null; }
  get data() { return this.#session?.data ?? null; }
  // The locked form, safe to put in a backup file. Null if there is none or it can't be read.
  envelope() {
    try { const e = JSON.parse(this.#storage.getItem(KEY)); return validEnvelope(e) ? e : null; } catch { return null; }
  }
  // Changes to storage happen one at a time and in order.
  #then(job) { const run = this.#queue.then(job); this.#queue = run.catch(() => {}); return run; }
  #write(e) { this.#storage.setItem(KEY, JSON.stringify(e)); }
  // Encrypts everything under a new key. The caller checks it's still wanted, then writes it.
  async #lockUp(passcode, data, iterations = ITERATIONS) {
    const raw = random(32), key = await importKey(raw), salt = random(16);
    const pass = { salt: to64(salt), iter: iterations, ...await seal(await passcodeKey(passcode, salt, iterations), raw, 'passcode') };
    return { keys: { raw, key, box: pass.data }, envelope: { v: 1, pass, device: null, entries: await seal(key, enc.encode(JSON.stringify(data)), 'entries') } };
  }
  // The stored copy, but only if it still uses this session's key. Another window may have changed it.
  #mine(session) { const e = this.envelope(); return e && !session.dead && e.pass.data === session.box ? e : null; }
  // Locking while this is still working leaves the new entries locked.
  create(passcode) {
    const locks = this.#locks, wipes = this.#wipes;
    return this.#then(async () => {
      if (this.exists) throw new Error('Private entries already exist');
      const data = freshEntries();
      const { keys, envelope } = await this.#lockUp(passcode, data);
      if (this.exists || wipes !== this.#wipes) throw new Error('Private entries changed');
      this.#write(envelope);
      if (locks === this.#locks) this.#session = { ...keys, data };
    });
  }
  // Resolves with 'open', 'wrong' (the passcode or secret doesn't fit), 'damaged', or 'cancelled' if
  // lock() was called while it was still working.
  #unlock(getKey, box, label) {
    const locks = this.#locks;
    return this.#then(async () => {
      const e = this.envelope();
      if (!e || !box(e)) return 'damaged';
      let raw;
      try { raw = new Uint8Array(await unseal(await getKey(e), box(e), label)); } catch { return 'wrong'; }
      try {
        const key = await importKey(raw), data = JSON.parse(dec.decode(await unseal(key, e.entries, 'entries')));
        if (!validEntries(data)) return 'damaged';
        if (locks !== this.#locks) return 'cancelled';
        this.#session = { raw, key, data, box: e.pass.data };
        return 'open';
      } catch { return 'damaged'; }
    });
  }
  unlock(passcode) { return this.#unlock((e) => passcodeKey(passcode, from64(e.pass.salt), e.pass.iter), (e) => e.pass, 'passcode'); }
  unlockWithDevice(secret) { return this.#unlock(() => deviceKey(secret), (e) => e.device, 'device'); }
  lock() { this.#locks++; this.#session = null; }
  // Takes a snapshot now, so locking straight afterwards still saves it. Resolves with whether it was saved.
  save() {
    const session = this.#session;
    if (!session) return Promise.resolve(false);
    const text = JSON.stringify(session.data);
    return this.#then(async () => {
      const entries = await seal(session.key, enc.encode(text), 'entries'), e = this.#mine(session);
      if (!e) return false;
      this.#write({ ...e, entries });
      return true;
    }).catch(() => false);
  }
  addDevice({ id, salt, secret }) {
    const session = this.#session;
    return this.#then(async () => {
      const box = await seal(await deviceKey(secret), session.raw, 'device'), e = this.#mine(session);
      if (!e) throw new Error('Entries are gone');
      this.#write({ ...e, device: { id, salt, ...box } });
    });
  }
  async #fits(passcode, e) { try { await unseal(await passcodeKey(passcode, from64(e.pass.salt), e.pass.iter), e.pass, 'passcode'); return true; } catch { return false; } }
  check(passcode) { return this.#then(async () => { const e = this.envelope(); return !!e && this.#fits(passcode, e); }); }
  // Replaces the key too, so an old backup can't bring device unlock back for newer entries.
  removeDevice(passcode) { return this.changePasscode(passcode, passcode); }
  // Makes a new key as well, so an old copy and the old passcode can't open newer entries. Turns off Face ID or Touch ID.
  changePasscode(old, next) {
    const session = this.#session;
    return this.#then(async () => {
      const e = session && this.#mine(session);
      if (!e) throw new Error('Entries are locked or have changed');
      if (!await this.#fits(old, e)) return false;
      const { keys, envelope } = await this.#lockUp(next, session.data);
      if (!this.#mine(session)) throw new Error('Entries are gone');
      this.#write(envelope); Object.assign(session, keys);
      return true;
    });
  }
  #retire() { this.#locks++; this.#wipes++; if (this.#session) this.#session.dead = true; this.#session = null; }
  erase() { this.#retire(); this.#storage.removeItem(KEY); }
  restore(e) {
    if (!validEnvelope(e)) throw new Error('Not a valid set of private entries');
    this.#retire(); this.#write(e);
  }
}
