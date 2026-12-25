import test from 'node:test';
import assert from 'node:assert/strict';
import { Vault, validEnvelope, random, to64, ITERATIONS } from '../src/vault.js';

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
  await v.removeDevice(); v.lock();
  assert.equal(await v.unlockWithDevice(secret), 'damaged');
  assert.equal(await v.unlock(PASS), 'open');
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
