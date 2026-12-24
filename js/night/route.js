// The way from the guest pontoon to Alaya along Obala, the shore road of Portorož. World metres, no graphics here.
// The line follows the real shore between the water and the first houses; the little bridge over the marina channel is ours.
import { ground, shore } from '../geo.js';

const WAY = [[-4062, 3344], [-4056, 3312], [-4056, 3270], [-4058, 3225], [-4068, 3180], [-4086, 3140], [-4096, 3110], [-4102, 3082], [-4118, 3066], [-4150, 3062], [-4186, 3056], [-4204, 3034], [-4216, 3006], [-4246, 2980], [-4286, 2960], [-4322, 2932], [-4348, 2904], [-4368, 2872], [-4386, 2840], [-4394, 2812], [-4400, 2784], [-4390, 2758], [-4374, 2730], [-4362, 2700], [-4350, 2660], [-4344, 2610], [-4346, 2560], [-4358, 2512], [-4376, 2472], [-4396, 2436], [-4424, 2408], [-4464, 2392], [-4510, 2385], [-4560, 2379], [-4610, 2374], [-4648, 2371]];
export const WIDTH = 7.4;
const cat = (a, b, c, d, t) => 0.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t * t * t);

// every two metres: x, z, height, unit direction (tx, tz), distance from the start
export function route(way = WAY, step = 2) {
  const P = []; let last = null, s = 0, acc = 0;
  for (let i = 0; i < way.length - 1; i++) { const a = way[Math.max(0, i - 1)], b = way[i], c = way[i + 1], d = way[Math.min(way.length - 1, i + 2)]; for (let k = 0; k < 60; k++) { const t = k / 60, x = cat(a[0], b[0], c[0], d[0], t), z = cat(a[1], b[1], c[1], d[1], t); if (last) { const l = Math.hypot(x - last[0], z - last[1]); s += l; acc += l; } if (!last || acc >= step) { P.push({ x, z, s }); acc = 0; } last = [x, z]; } }
  P.forEach((p, i) => { const a = P[Math.max(0, i - 1)], b = P[Math.min(P.length - 1, i + 1)], l = Math.hypot(b.x - a.x, b.z - a.z); p.tx = (b.x - a.x) / l; p.tz = (b.z - a.z) / l; });
  // the bed lies on the highest ground under its width, then is smoothed; over water it is a bridge
  const raw = P.map(p => { let h = 1.35; for (const o of [-4.4, -2, 0, 2, 4.4]) h = Math.max(h, ground(p.x - p.tz * o, p.z + p.tx * o)); return h + 0.07; });
  P.forEach((p, i) => { p.wet = shore(p.x, p.z) < 0; let h = 0, w = 0; for (let k = -9; k <= 9; k++) { const q = raw[Math.min(raw.length - 1, Math.max(0, i + k))], g = 10 - Math.abs(k); h += q * g; w += g; } p.y = Math.max(h / w, raw[i]); });
  for (let n = 0; n < 6; n++) { const y = P.map(p => p.y); P.forEach((p, i) => { p.y = Math.max(raw[i], (y[Math.max(0, i - 1)] + y[i] * 2 + y[Math.min(P.length - 1, i + 1)]) / 4); }); }
  return P;
}

// ---- the club, in world metres: middle of the deck and the height of its boards, and the ground the night needs clear of trees and cafe tables
export const CLUB = { x: -4694, y: 2.72, z: 2388, w: [-30, 32], d: [-12, 12] };
let line = null;
export function nightGround(x, z) {
  if (x < -4760 || x > -4040 || z < 2340 || z > 3370) return false; if (x > CLUB.x - 34 && x < CLUB.x + 66 && z > 2362 && z < 2404) return true;
  line ||= route(WAY, 4); for (const p of line) if ((p.x - x) ** 2 + (p.z - z) ** 2 < 49) return true; return false;
}
