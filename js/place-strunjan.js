// Strunjan: the white cross over Moon Bay, the lagoon of Stjuža behind its dyke, the salt pans with the salt workers' houses, the village.
// Outlines of the lagoon and the pans are from the map, the rows of ponds follow the satellite picture.
import { S } from './town-kit.js';
import { ARM, FLAT, PANS, ROJE, STJUZA, inside } from './geo.js';
import { rng } from './env.js';
import { Site, sheet, smallTower } from './site.js';

// houses on the map that are drawn here instead [x, z, r]
export const SKIP = [[-3314, -14, 5], [-3565, 805, 16], [-3548, 805, 12]];
// houses that need a word of explanation [x, z, changes]
export const SPECIAL = [];
const HOUSES = [[-3555, 799], [-3536, 804]]; // where the salt is stored

export function build(M, R, L) {
  { const c = new Site(M, -3215, -259, 0), w = '#f4f2ec'; c.box(0, 0, 2.2, 2.2, -2, 0.9, '#cfc9bb', S.STONE, { g: 0 }).box(0, 0, 0.6, 0.6, 0.9, 10.5, w, S.PAINT).box(0, 0, 4.6, 0.6, 7.2, 7.9, w, S.PAINT); } // which sailors steer by
  smallTower(M, -3314, -14, 4, 19, 10, '#e0d6c2');
  const Q = rng(31), y = FLAT; sheet(M, STJUZA, y, '#2f5a5c', S.POND); sheet(M, PANS, y, '#76735c');
  // the dyke between lagoon and pans, faced with stone, and the bank round both
  const bank = (p, w, h, col) => p.forEach((a, i) => { const b = p[(i + 1) % p.length], l = Math.hypot(b[0] - a[0], b[1] - a[1]); new Site(M, (a[0] + b[0]) / 2, (a[1] + b[1]) / 2, Math.atan2(b[1] - a[1], b[0] - a[0]) * 57.29578, y).box(0, 0, l + w, w, -1.4, h, col, S.STONE, { cap: '#8b8a5c' }); }); bank(STJUZA, 4.5, 0.75, '#a59a80'); bank(PANS, 3, 0.55, '#a59a80');
  // the pans as they lie on the satellite picture: narrow crystallising ponds either side of the track by the salt store, big evaporation ponds to the east
  const c = Math.cos(0.26), s = Math.sin(0.26), P = (u, v) => [-3548 + u * c - v * s, 797 + u * s + v * c], pick = l => l[Math.floor(Q() * l.length)], slate = ['#4a5560', '#525d66', '#46515a'], olive = ['#6f6c4c', '#77734f', '#69694e'], grey = ['#7b7965', '#73725f', '#837d66'], big = ['#6c7161', '#64684f', '#5b6852', '#74725c'];
  const pond = (u, v, w, h, col, wet, heaps) => { const q = [P(u + 0.6, v + 0.6), P(u + w - 0.6, v + 0.6), P(u + w - 0.6, v + h - 0.6), P(u + 0.6, v + h - 0.6)]; if (q.some(p => inside(PANS, ...p) < 2 || HOUSES.some(e => Math.hypot(p[0] - e[0], p[1] - e[1]) < 10))) return; sheet(M, q, y + 0.06, col, wet ? S.POND : S.FLAT, 5); const m = P(u + w / 2, v), n = P(u, v + h / 2); new Site(M, m[0], m[1], 14.9, y).box(0, 0, w, 0.5, -0.1, 0.3, '#9a8c6c', S.FLAT); new Site(M, n[0], n[1], 14.9, y).box(0, 0, 0.5, h, -0.1, 0.3, '#9a8c6c', S.FLAT); if (heaps) for (let j = 0; j < 3; j++) { const o = P(u + 3 + j * 4.5, v + 2.4), t = new Site(M, o[0], o[1], 0, y); t.cyl(0, 0, 0.05, 0.75, 0.9, 0.05, 7, '#f4f3ef', S.PAINT); } };
  for (let v = 4; v < 178; v += 10.4) { for (const u of [5, 25]) pond(u, v, 20, 10.4, pick(slate), true, u === 5 && Q() < 0.35); for (const u of [45, 65]) pond(u, v, 20, 10.4, pick(olive), Q() < 0.7); for (let k = 0; k < 8; k++) pond(-24 - k * 19, v, 19, 10.4, pick(k < 4 ? olive : grey), Q() < 0.5); }
  for (let u = 89; u < 560; u += 46) for (let v = -190; v < 200; v += 58) pond(u, v, 46, 58, pick(big), Q() < 0.9);
  sheet(M, [P(-3.5, 4), P(3.5, 4), P(3.5, 172), P(-3.5, 172)], y + 0.1, '#a39a86', S.FLAT);
  // the arm of the sea with its stone mole, the channel under the hill, and small boats tied up along both
  sheet(M, ARM, y + 0.3, '#2f6470', S.POND); sheet(M, ROJE, y + 0.3, '#2f5f66', S.POND); new Site(M, -3566, 750, 5, y).box(0, 0, 74, 10, -1, 0.9, '#b3aa96', S.STONE, { cap: '#c2baa6' });
  const row = (a, b, n, off) => { const h = Math.atan2(b[1] - a[1], b[0] - a[0]) * 57.29578 + 90; for (let i = 0; i < n; i++) { if (Q() < 0.15) continue; const t = (i + 0.5) / n, l = 4.4 + Q() * 1.8, d = new Site(M, a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, h, y + 0.25); d.box(off, 0, l, 1.9, 0, 0.75, Q() < 0.8 ? '#f2f1ec' : '#3f6d92', S.PAINT, { cap: '#d9d4c6' }); if (Q() < 0.5) d.box(off + 0.4, 0, 1.3, 1.2, 0.75, 1.4, '#e4e6e4', S.PAINT); } };
  row([-3536, 777], [-3392, 782], 34, -3.4); row([-3587, 988], [-3457, 1002], 24, -3.4); row([-3457, 1002], [-3303, 1012], 28, -3.4);
  for (const [x, z] of HOUSES) { const h = new Site(M, x, z, 12, y); h.box(0, 0, 11, 7, -0.5, 5.4, '#cfc3a8', S.OLD, { g: 0, nf: 2, bay: 3.4, sd: 9 }); h.roof(0, 0, 11, 7, 5.4, 1.9, 0, '#b0694a', '#cfc3a8'); }
}
