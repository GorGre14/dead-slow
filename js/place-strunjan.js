// Strunjan: the white cross over Moon Bay, the lagoon of Stjuža behind its dyke, the salt pans with the salt workers' houses, the village.
// Outlines of the lagoon and the pans are from the map, the single ponds are laid out by eye.
import { S } from './town-kit.js';
import { FLAT, PANS, STJUZA, inside } from './geo.js';
import { rng } from './env.js';
import { Site, sheet, smallTower } from './site.js';

// houses on the map that are drawn here instead [x, z, r]
export const SKIP = [[-3314, -14, 5], [-3565, 805, 16], [-3548, 805, 12]];
// houses that need a word of explanation [x, z, changes]
export const SPECIAL = [];

export function build(M, R, L) {
  { const c = new Site(M, -3215, -259, 0), w = '#f4f2ec'; c.box(0, 0, 2.2, 2.2, -2, 0.9, '#cfc9bb', S.STONE, { g: 0 }).box(0, 0, 0.6, 0.6, 0.9, 10.5, w, S.PAINT).box(0, 0, 4.6, 0.6, 7.2, 7.9, w, S.PAINT); } // which sailors steer by
  smallTower(M, -3314, -14, 4, 19, 10, '#e0d6c2');
  const Q = rng(31), y = FLAT; sheet(M, STJUZA, y, '#2f5a5c', S.POND); sheet(M, PANS, y, '#7d7259');
  // the dyke between lagoon and pans, faced with stone, and the bank round both
  const bank = (p, w, h, col) => p.forEach((a, i) => { const b = p[(i + 1) % p.length], l = Math.hypot(b[0] - a[0], b[1] - a[1]); new Site(M, (a[0] + b[0]) / 2, (a[1] + b[1]) / 2, Math.atan2(b[1] - a[1], b[0] - a[0]) * 57.29578, y).box(0, 0, l + w, w, -1.4, h, col, S.STONE, { cap: '#8b8a5c' }); }); bank(STJUZA, 4.5, 0.75, '#a59a80'); bank(PANS, 3, 0.55, '#a59a80');
  // the pans: big evaporation ponds to the east, small crystallising ones by the sea, brine from green to rose as it gets stronger
  const c = Math.cos(0.21), s = Math.sin(0.21), P = (u, v) => [-3590 + u * c - v * s, 712 + u * s + v * c], brine = ['#3f5f5b', '#4f665b', '#666a58', '#786a59', '#836a5d', '#8f877b'];
  for (let u = 6, k = 0; u < 560; k++) { const w = u < 170 ? 17 : u < 330 ? 27 : 44; for (let v = -60; v < 330;) { const h = u < 170 ? 11 : u < 330 ? 22 : 38, q = [P(u + 0.8, v + 0.8), P(u + w - 0.8, v + 0.8), P(u + w - 0.8, v + h - 0.8), P(u + 0.8, v + h - 0.8)]; if (q.every(p => inside(PANS, ...p) > 3) && Math.abs(v - 128) > 7) { const i = Math.min(5, Math.max(0, Math.floor((u < 170 ? 3.2 : u < 330 ? 1.6 : 0) + Q() * 2.4))); sheet(M, q, y + 0.06, brine[i], S.POND, k); const m = P(u + w / 2, v), n = P(u, v + h / 2); new Site(M, m[0], m[1], 12.03, y).box(0, 0, w, 0.5, -0.1, 0.32, '#8a7452', S.FLAT); new Site(M, n[0], n[1], 12.03, y).box(0, 0, 0.5, h, -0.1, 0.32, '#8a7452', S.FLAT); if (u < 170 && Q() < 0.3) for (let j = 0; j < 3; j++) { const o = P(u + 3 + j * 4, v + 2.4), t = new Site(M, o[0], o[1], 0, y); t.cyl(0, 0, 0.05, 0.75, 0.9, 0.05, 7, '#f4f3ef', S.PAINT); } } v += h; } u += w; }
  // the feeder channel down the middle, and the two salt workers' houses beside it
  sheet(M, [P(22, 123), P(430, 123), P(430, 133), P(22, 133)], y + 0.05, '#335f5e', S.POND);
  for (const [x, z] of [[-3565, 806], [-3546, 810]]) { const h = new Site(M, x, z, 12, y); h.box(0, 0, 11, 7, -0.5, 5.4, '#cfc3a8', S.OLD, { g: 0, nf: 2, bay: 3.4, sd: 9 }); h.roof(0, 0, 11, 7, 5.4, 1.9, 0, '#b0694a', '#cfc3a8'); }
}
