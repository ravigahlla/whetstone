import test from 'node:test';
import assert from 'node:assert/strict';
import { Vault, validEnvelope, weakPasscode, random, to64, ITERATIONS } from '../src/vault.js';

const store = () => { const m = new Map(); return { getItem: (k) => m.get(k) ?? null, setItem: (k, v) => m.set(k, v), removeItem: (k) => m.delete(k), raw: () => [...m.values()].join('') }; };
const PASS = 'correct horse', SECRET = 'My private worry about work – été 😟';
async function filled() {
  const s = store(), v = new Vault(s);
  await v.create(PASS);
  v.data.thoughts.push({ id: '1', what: SECRET });
  v.data.drafts.worry = { fear: SECRET };
  assert.equal(await v.save(), true);
  return { s, v };
}

test('entries survive locking and need the right passcode', { concurrency: true }, async () => {
  const { s, v } = await filled();
  v.lock();
  assert.equal(v.data, null); assert.equal(await v.save(), false);
  const again = new Vault(s);
  assert.equal(await again.unlock('wrong'), 'wrong'); assert.equal(again.open, false);
  assert.equal(await again.unlock(PASS), 'open');
  assert.equal(again.data.thoughts[0].what, SECRET); assert.equal(again.data.drafts.worry.fear, SECRET);
  await assert.rejects(again.create('other'));
});

test('nothing readable is stored, and every save looks different', async () => {
  const { s, v } = await filled();
  const seen = new Set();
  for (let i = 0; i < 5; i++) { await v.save(); const e = v.envelope(); seen.add(e.entries.iv); seen.add(e.entries.data); }
  assert.equal(seen.size, 10);
  for (const text of [SECRET, 'worry', 'thoughts', PASS, to64(new TextEncoder().encode(PASS))]) assert.ok(!s.raw().includes(text), text);
  assert.ok(v.envelope().pass.iter >= 600000 && ITERATIONS >= 600000);
});

test('locking right after a change still saves it', async () => {
  const { s, v } = await filled();
  v.data.plan = { triggers: 'traffic' };
  const saving = v.save(); v.lock();
  assert.equal(await saving, true);
  const again = new Vault(s);
  assert.equal(await again.unlock(PASS), 'open'); assert.equal(again.data.plan.triggers, 'traffic');
});

test('tampering is noticed', async () => {
  const { s, v } = await filled();
  const e = v.envelope(), bytes = Buffer.from(e.entries.data, 'base64'); bytes[3] ^= 1;
  const bad = new Vault(s); bad.restore({ ...e, entries: { ...e.entries, data: bytes.toString('base64') } });
  assert.equal(await bad.unlock(PASS), 'damaged'); assert.equal(bad.open, false);
  bad.restore({ ...e, pass: { ...e.pass, iv: e.entries.iv, data: e.entries.data } });
  assert.equal(await bad.unlock(PASS), 'wrong');
});

test('Face ID or Touch ID opens the same entries, and only with its own secret', async () => {
  const { s, v } = await filled(), secret = random(32);
  await v.addDevice({ id: 'aWQ=', salt: 'c2FsdA==', secret });
  assert.ok(!s.raw().includes(to64(secret)));
  v.lock();
  assert.equal(await v.unlockWithDevice(random(32)), 'wrong');
  assert.equal(await v.unlockWithDevice(secret), 'open'); assert.equal(v.data.thoughts[0].what, SECRET);
  v.data.plan = { a: 1 }; await v.save(); v.lock();
  assert.equal(await v.unlock(PASS), 'open'); assert.deepEqual(v.data.plan, { a: 1 });
  const copy = v.envelope();
  assert.equal(await v.removeDevice('wrong'), false); assert.ok(v.envelope().device);
  assert.equal(await v.removeDevice(PASS), true); v.lock();
  assert.equal(await v.unlockWithDevice(secret), 'damaged');
  assert.equal(await v.unlock(PASS), 'open');
  const mixed = new Vault(store()); mixed.restore({ ...v.envelope(), device: copy.device });
  assert.equal(await mixed.unlockWithDevice(secret), 'damaged'); // an old backup's copy can't open newer entries
});

test('changing the passcode replaces the key and turns off device unlock', async () => {
  const { v } = await filled(), before = v.envelope(), secret = random(32);
  await v.addDevice({ id: 'aWQ=', salt: 'c2FsdA==', secret });
  assert.equal(await v.changePasscode('wrong', 'new passcode'), false);
  const change = v.changePasscode(PASS, 'new passcode');
  v.data.plan = { late: true }; const late = v.save(); // saved while the key is changing
  assert.equal(await change, true); assert.equal(await late, true);
  v.lock();
  assert.equal(v.envelope().device, null);
  assert.equal(await v.unlock(PASS), 'wrong'); assert.equal(await v.unlock('new passcode'), 'open');
  assert.deepEqual(v.data.plan, { late: true });
  const mixed = new Vault(store()); mixed.restore({ ...before, entries: v.envelope().entries });
  assert.equal(await mixed.unlock(PASS), 'damaged'); // the old key can't open new entries
});

test('erasing wins over a save in progress', async () => {
  const { s, v } = await filled();
  const saving = v.save(); v.erase();
  assert.equal(await saving, false); assert.equal(v.exists, false); assert.equal(s.raw(), '');
});

test('long entries work, and malformed backups are refused', async () => {
  const { v } = await filled();
  v.data.thoughts.push({ id: '2', what: 'x'.repeat(400000) });
  assert.equal(await v.save(), true); v.lock(); assert.equal(await v.unlock(PASS), 'open');
  const e = v.envelope();
  assert.ok(validEnvelope(JSON.parse(JSON.stringify(e))));
  for (const bad of [null, [], {}, { ...e, v: 2 }, { ...e, entries: null }, { ...e, pass: { ...e.pass, iter: 1 } }, { ...e, pass: { ...e.pass, iter: 1e12 } }, { ...e, device: {} }, { ...e, entries: { iv: '<b>', data: 'x' } }]) {
    assert.equal(validEnvelope(bad), false); assert.throws(() => v.restore(bad));
  }
});

test('locking stops an unlock or a new vault that is still working', async () => {
  const { v } = await filled(); v.lock();
  const opening = v.unlock(PASS); v.lock();
  assert.equal(await opening, 'cancelled'); assert.equal(v.open, false);
  assert.equal(await v.unlock(PASS), 'open');
  const fresh = new Vault(store()), making = fresh.create(PASS); fresh.lock(); await making;
  assert.equal(fresh.open, false); assert.equal(fresh.exists, true); assert.equal(await fresh.unlock(PASS), 'open');
});

test('erased entries stay erased, even during a passcode change or setup', async () => {
  const { v } = await filled(), change = v.changePasscode(PASS, 'new passcode');
  await new Promise((r) => setTimeout(r, 60)); v.erase();
  await assert.rejects(change); assert.equal(v.exists, false);
  const fresh = new Vault(store()), making = fresh.create(PASS);
  await new Promise((r) => setTimeout(r, 5)); fresh.erase();
  await assert.rejects(making); assert.equal(fresh.exists, false);
});

test('a second window with an old key can’t overwrite the entries', async () => {
  const { s, v } = await filled(), other = new Vault(s);
  await other.unlock(PASS); assert.equal(await v.changePasscode(PASS, 'new passcode'), true);
  assert.equal(await other.save(), false); await assert.rejects(other.addDevice({ id: 'aWQ=', salt: 'c2FsdA==', secret: random(32) }));
  v.lock(); assert.equal(await v.unlock('new passcode'), 'open'); assert.equal(v.data.thoughts[0].what, SECRET);
});

test('easily guessed passcodes are refused, and strong ones are not', () => {
  for (const p of ['password', 'password1234', 'P@ssw0rd2026!', 'iloveyou12345', 'qwertyuiop123', '25/12/1990 10', '123456789012', 'aaaaaaaaaaaaaa', 'ababababababab', 'ravinder1990', 'short one', 'Whetstone2026']) assert.notEqual(weakPasscode(p), '', p);
  for (const p of ['blue lamp river stone', 'tiger-coffee-window-nine', 'k7Vq-9mXd-2pLw', 'xQ4!vR8zNt2#Lm', 'été lampe rivière nord']) assert.equal(weakPasscode(p), '', p);
});
