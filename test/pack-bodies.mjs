// Rewrites js/bodies.js so that it compresses well on the way to a phone: 16-bit lists are kept as differences, low bytes first, then high bytes.
// "~3" in front of a list says that three interleaved columns were taken apart; u16() in js/human.js puts it together again. Lists already packed stay as they are.
import { readFileSync, writeFileSync } from 'node:fs'; import { BODY, PEOPLE } from '../js/bodies.js';
const pack = (s, k) => { if (s[0] === '~') return s; const b = Buffer.from(s, 'base64'), n = b.length / 2, o = Buffer.alloc(n * 2); for (let c = 0, q = 0; c < k; c++) { let p = 0; for (let i = c; i < n; i += k, q++) { const v = b.readUInt16LE(i * 2), d = (v - p) << 16 >> 16, z = (d << 1 ^ d >> 31) & 65535; p = v; o[q] = z & 255; o[n + q] = z >> 8; } } return '~' + k + o.toString('base64'); };
const part = d => { d.pos = pack(d.pos, 3); d.uv = pack(d.uv, 2); d.idx = pack(d.idx, 1); };
BODY.src = pack(BODY.src, 1); BODY.uv = pack(BODY.uv, 2); BODY.idx = pack(BODY.idx, 1); for (const id in PEOPLE) { const p = PEOPLE[id]; p.pos = pack(p.pos, 3); for (const k of ['hair', 'brow', 'lash', 'eye', 'swim']) part(p[k]); }
const f = new URL('../js/bodies.js', import.meta.url), head = readFileSync(f, 'utf8').split('\n')[0]; writeFileSync(f, `${head}\nexport const BODY=${JSON.stringify(BODY)};\nexport const PEOPLE=${JSON.stringify(PEOPLE)};\n`);
