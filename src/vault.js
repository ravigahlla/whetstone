// Encrypted storage for private entries. Nothing here is ever written to the phone unencrypted.
// A random key encrypts the entries. That key is itself stored only in locked form: once under the
// passcode and, if turned on, once under a secret that only Face ID or Touch ID can release.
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

export const freshEntries = () => ({ v: 1, thoughts: [], worries: [], plan: null, drafts: {} });
const validEntries = (d) => isObj(d) && d.v === 1 && Array.isArray(d.thoughts) && d.thoughts.every(isObj) && Array.isArray(d.worries) && d.worries.every(isObj) && (d.plan === null || isObj(d.plan)) && isObj(d.drafts);

export class Vault {
  #storage; #session = null; #queue = Promise.resolve();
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
  async #lockUp(passcode, data, iterations = ITERATIONS) {
    const raw = random(32), key = await importKey(raw), salt = random(16);
    const pass = { salt: to64(salt), iter: iterations, ...await seal(await passcodeKey(passcode, salt, iterations), raw, 'passcode') };
    this.#write({ v: 1, pass, device: null, entries: await seal(key, enc.encode(JSON.stringify(data)), 'entries') });
    return { raw, key };
  }
  create(passcode) {
    return this.#then(async () => {
      if (this.exists) throw new Error('Private entries already exist');
      const data = freshEntries();
      this.#session = { ...await this.#lockUp(passcode, data), data };
    });
  }
  // Resolves with 'open', 'wrong' (the passcode or secret doesn't fit) or 'damaged'.
  #unlock(getKey, box, label) {
    return this.#then(async () => {
      const e = this.envelope();
      if (!e || !box(e)) return 'damaged';
      let raw;
      try { raw = new Uint8Array(await unseal(await getKey(e), box(e), label)); } catch { return 'wrong'; }
      try {
        const key = await importKey(raw), data = JSON.parse(dec.decode(await unseal(key, e.entries, 'entries')));
        if (!validEntries(data)) return 'damaged';
        this.#session = { raw, key, data };
        return 'open';
      } catch { return 'damaged'; }
    });
  }
  unlock(passcode) { return this.#unlock((e) => passcodeKey(passcode, from64(e.pass.salt), e.pass.iter), (e) => e.pass, 'passcode'); }
  unlockWithDevice(secret) { return this.#unlock(() => deviceKey(secret), (e) => e.device, 'device'); }
  lock() { this.#session = null; }
  // Takes a snapshot now, so locking straight afterwards still saves it. Resolves with whether it was saved.
  save() {
    const session = this.#session;
    if (!session) return Promise.resolve(false);
    const text = JSON.stringify(session.data);
    return this.#then(async () => {
      const entries = await seal(session.key, enc.encode(text), 'entries'), e = this.envelope();
      if (!e || session.dead) return false;
      this.#write({ ...e, entries });
      return true;
    }).catch(() => false);
  }
  addDevice({ id, salt, secret }) {
    const session = this.#session;
    return this.#then(async () => {
      const box = await seal(await deviceKey(secret), session.raw, 'device'), e = this.envelope();
      if (!e || session.dead) throw new Error('Entries are gone');
      this.#write({ ...e, device: { id, salt, ...box } });
    });
  }
  removeDevice() { return this.#then(() => { const e = this.envelope(); if (e) this.#write({ ...e, device: null }); }); }
  // Makes a new key as well, so an old copy and the old passcode can't open newer entries. Turns off Face ID or Touch ID.
  changePasscode(old, next) {
    const session = this.#session;
    return this.#then(async () => {
      const e = this.envelope();
      if (!e || !session) return false;
      try { await unseal(await passcodeKey(old, from64(e.pass.salt), e.pass.iter), e.pass, 'passcode'); } catch { return false; }
      Object.assign(session, await this.#lockUp(next, session.data));
      return true;
    });
  }
  #retire() { if (this.#session) this.#session.dead = true; this.#session = null; }
  erase() { this.#retire(); this.#storage.removeItem(KEY); }
  restore(e) {
    if (!validEnvelope(e)) throw new Error('Not a valid set of private entries');
    this.#retire(); this.#write(e);
  }
}
