// Draws the app icon (a blade edge crossing a whetstone) as PNGs, with no dependencies.
import { deflateSync, crc32 } from 'node:zlib';
import { writeFileSync } from 'node:fs';
import { makeRng } from '../src/core.js';

const r = makeRng(7);
const specks = Array.from({ length: 130 }, () => [0.18 + r() * 0.64, 0.4 + r() * 0.34, 0.003 + r() * 0.007, r() < 0.5 ? 40 : -30]);
function colour(x, y) {
  let c = [17, 24, 29];
  if (x > 0.17 && x < 0.83 && y > 0.4 && y < 0.74) {
    c = y < 0.62 ? [47, 107, 150] : [32, 78, 112];
    for (const [sx, sy, sr, d] of specks) if ((x - sx) ** 2 + (y - sy) ** 2 < sr * sr) c = c.map((v) => Math.min(255, Math.max(0, v + d)));
  }
  const edge = 0.66 - (x - 0.2) * 0.62; // blade edge line
  if (x > 0.2 && x < 0.86 && y < edge && y > edge - 0.15 * Math.min(1, (x - 0.2) / 0.16)) c = y > edge - 0.035 ? [242, 194, 48] : [228, 233, 236];
  return c;
}
function png(size) {
  const raw = Buffer.alloc(size * (size * 3 + 1));
  const S = 3;
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    const sum = [0, 0, 0];
    for (let a = 0; a < S; a++) for (let b = 0; b < S; b++) colour((x + (a + 0.5) / S) / size, (y + (b + 0.5) / S) / size).forEach((v, i) => { sum[i] += v; });
    sum.forEach((v, i) => { raw[y * (size * 3 + 1) + 1 + x * 3 + i] = Math.round(v / S / S); });
  }
  const chunk = (type, data) => {
    const body = Buffer.concat([Buffer.from(type), data]), len = Buffer.alloc(4), crc = Buffer.alloc(4);
    len.writeUInt32BE(data.length); crc.writeUInt32BE(crc32(body));
    return Buffer.concat([len, body, crc]);
  };
  const head = Buffer.alloc(13);
  head.writeUInt32BE(size, 0); head.writeUInt32BE(size, 4); head[8] = 8; head[9] = 2;
  return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', head), chunk('IDAT', deflateSync(raw)), chunk('IEND', Buffer.alloc(0))]);
}
for (const n of [180, 192, 512]) writeFileSync(new URL(`../icons/icon-${n}.png`, import.meta.url), png(n));
