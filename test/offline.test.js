import test from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { appHash, cachedFiles } from '../tools/stamp.mjs';

const root = new URL('../', import.meta.url);
test('every app file is available offline', () => {
  const files = cachedFiles();
  for (const dir of ['src', 'icons']) for (const f of readdirSync(new URL(dir, root))) assert.ok(files.includes(`${dir}/${f}`), f);
});
test('sw.js is stamped with the current files (run: npm run stamp)', () => {
  assert.ok(readFileSync(new URL('sw.js', root), 'utf8').includes(`'${appHash()}'`));
});
