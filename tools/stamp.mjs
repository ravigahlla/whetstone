// Writes a hash of every cached file into sw.js so phones pick up new versions.
import { createHash } from 'node:crypto';
import { readFileSync, writeFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';

const root = new URL('../', import.meta.url);
export const cachedFiles = () => [...readFileSync(new URL('sw.js', root), 'utf8').match(/const FILES = \[([\s\S]*?)\];/)[1].matchAll(/'([^']+)'/g)].map((m) => m[1]).filter((f) => f !== './');
export function appHash() {
  const hash = createHash('sha256');
  for (const f of cachedFiles()) hash.update(f).update(readFileSync(new URL(f, root)));
  return hash.digest('hex').slice(0, 12);
}
if (import.meta.url === pathToFileURL(process.argv[1]).href) {
  const file = new URL('sw.js', root);
  writeFileSync(file, readFileSync(file, 'utf8').replace(/const VERSION = '[^']*'/, `const VERSION = '${appHash()}'`));
  console.log(`Stamped ${appHash()}`);
}
