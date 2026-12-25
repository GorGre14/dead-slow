// Portorož and Bernardin: the old grand hotel, the stepped hotel in the hillside, salt warehouses.
// Positions, sizes and headings are from the map; heights are published ones where known, otherwise judged from the storeys.
import { ground, houses } from './geo.js';
import { S, rgb } from './town-kit.js';
import { OBALA, beach } from './beach.js';
import { CLUB } from './night/route.js';
import { Site, smallTower, slab, W, salt } from './site.js';

// houses on the map that are drawn here instead [x, z, r]
export const SKIP = [[-6275.1, 2000.8, 12], [-6048, 2264.6, 14], [-6071, 2178, 12], [-4509.7, 2253.1, 12], [-4564, 2100, 4], [-6089, 2173, 5], [-5809, 1569, 6], [-4529, 2352.5, 5]];
// houses that need a word of explanation [x, z, changes]
// the hotel quarter; heights measured on Street View, colours too
export const SPECIAL = [
  [-4726.5, 2296, { kind: 'block', col: '#efece4', h: 9 }],
  [-4819.8, 2306.8, { kind: 'block', col: '#f1eee6', h: 25 }],
  [-4836.3, 2249.8, { col: '#ead9b8', h: 13 }],
  [-4631.5, 2200.5, { kind: 'block', col: '#c4604a', h: 13 }],
  [-4646.8, 2241.8, { kind: 'block', col: '#c4604a', h: 12 }],
  [-4632.5, 2269.8, { kind: 'block', col: '#e5c98f', h: 12 }],
  [-4669, 2274.5, { kind: 'block', col: '#c25a44', h: 18 }],
  [-4685.8, 2197.5, { kind: 'block', col: '#e8e2d4', h: 12 }],
  [-4726.5, 2239, { kind: 'block', col: '#f1eee6', h: 11 }],
  [-4448.8, 2362.8, { kind: 'block', col: '#f1eee6', h: 8 }],
  [-4813.5, 2321.8, { kind: 'block', col: '#f1eee6', h: 14 }],
  W(-5407.1, 2254.1, 150, 18.6, 42, salt),
  W(-5241.4, 2365.7, 180, 26, 27, salt),
  [-4259.5, 2768.8, { kind: 'block', h: 11 }]
];

const TALL = [[-4819.8, 2306.8, 25], [-4669, 2274.5, 18]]; // [x, z, height]
export function build(M, R, L) {
  const b = new Site(M, -6275.1, 2000.8, 62.2); { const q = b.p(0, 0, 30); b.y = Math.max(3, Math.min(b.y - 6, ground(q[0], q[2]) + 1)); } for (let i = 0; i < 8; i++) { const d = 54 - i * 5.6; b.box(-4 + i * 1.5, -26 + d / 2, 108 - i * 6, d, i ? i * 3.2 : -8, (i + 1) * 3.2, '#e9e4d8', S.BLOCK, { g: i * 3.2, nf: 1, bay: 4, sd: 60 + i, cap: '#c9c2b4', st4: [S.BLOCK, S.PLAIN, S.PLAIN, S.PLAIN] }); } b.box(18, -19, 26, 12, 25.6, 32.4, '#e9e4d8', S.BLOCK, { g: 25.6, nf: 2, bay: 4 });
  slab(M, [[-6114, 2216], [-6092, 2208], [-6065, 2214], [-6053, 2233]], 14, 15.5, '#e6d9c0', S.BLOCK); slab(M, [[-6085, 2240], [-6084, 2277], [-6029, 2328], [-5972, 2300]], 14, 18.5, '#e6d9c0', S.BLOCK); slab(M, [[-6132, 2163], [-6106, 2143], [-6070, 2143], [-6055, 2161], [-6054, 2187], [-6027, 2212], [-6008, 2212]], 14, 10.5, '#e8c9a0', S.OLD, null, '#b0694a');
  // the old grand hotel, white and symmetrical, as it stands on the satellite picture
  const p = new Site(M, -4546, 2247, 8.4), w = '#f0ebdf'; p.box(8, -2, 92, 17, -3, 18.6, w, S.OLD, { g: 0, nf: 5, bay: 3.2, sd: 120 }); p.roof(8, -2, 92, 17, 18.6, 3.6, 1, '#8b8f8e', w); for (const [a, W, d, h] of [[8, 20, 25, 21.5], [-38, 13, 23, 20.5], [54, 13, 23, 20.5]]) { p.box(a, -1, W, d, -3, h, w, S.OLD, { g: 0, nf: 6, bay: 3.2, sd: 120 }); p.roof(a, -1, W, d, h, 4.2, 1, '#8b8f8e', w); } p.box(8, 12.6, 40, 6, -3, 4.4, w, S.SHOP, { g: 0, nf: 1, bay: 3.6, sd: 121 }); 
  // its modern wing to the east: glass storeys with a chequer of pale panels
  { const y = Math.min(p.y, ground(-4458, 2276) + 1), q = new Site(M, -4458, 2256, 8.4, y); q.box(0, 0, 38, 40, -6, 24, '#4b5a63', S.BLOCK, { g: 0, nf: 6, bay: 4, sd: 122, cap: '#8b8f8f' }); for (let i = 1; i <= 6; i++) { q.box(0, 0, 41, 43, i * 3.9 - 0.25, i * 3.9 + 0.1, '#d9d8d2', S.PAINT); if (i < 6) for (let k = 0; k < 9; k++) if ((k + i) % 2) q.box(-17.5 + k * 4.4, 21.2, 3, 0.3, i * 3.9 + 0.1, i * 3.9 + 3.6, '#b9b3a4', S.PAINT); } }
  // Hotel Slovenija: the tower with its overhanging roof, over a low shopping front
  { const y = ground(-4757, 2291), q = new Site(M, -4757, 2289, 160, y), h = 26; q.box(0, 0, 33, 22, -3, h, '#e9e7e1', S.BLOCK, { g: 0, nf: 8, bay: 3.8, sd: 123 }); for (let i = 3; i < 8; i++) q.box(0, 0, 36, 25, i * h / 8 - 0.12, i * h / 8 + 0.95, '#f6f5f0', S.PAINT, { cap: '#cfcabd' }); q.box(0, 0, 38, 27, h, h + 0.5, '#d9d8d3', S.PAINT).box(3, 0, 12, 8, h + 0.5, h + 3.2, '#e9e5da', S.PAINT); }
  // the pavilions on the paved waterfront: a white one, and the square one with the green glass roof
  { const y = ground(-4600, 2347); new Site(M, -4600, 2346, 5, y).box(0, 0, 43, 40, -2, 4.6, '#f3f1ea', S.SHOP, { g: 0, nf: 1, bay: 4.6, sd: 124, cap: '#dcdad4' }); const q = new Site(M, -4538, 2348, 6.3, ground(-4538, 2348)); q.box(0, 0, 45, 36, -2, 4.4, '#e6e4dc', S.SHOP, { g: 0, nf: 1, bay: 4.6, sd: 125 }).box(0, 0, 48, 39, 4.4, 5, '#a9c9c1', S.PAINT, { cap: '#7fb0a8' }).box(0, 0, 14, 12, 5, 6.2, '#cfe0da', S.PAINT, { cap: '#94bdb5' }); }
  // Obala, two lanes either side of a planted strip
  for (let i = 0; i < OBALA.length - 1; i++) { const [ax, az] = OBALA[i], [bx, bz] = OBALA[i + 1], L = Math.hypot(bx - ax, bz - az), n = Math.ceil(L / 8), side = (a, b) => { const l = Math.hypot(b[0] - a[0], b[1] - a[1]); return [-(b[1] - a[1]) / l, (b[0] - a[0]) / l]; }, N = k => { const a = side(OBALA[Math.max(0, k - 1)], OBALA[Math.max(1, k)]), b = side(OBALA[Math.min(OBALA.length - 2, k)], OBALA[Math.min(OBALA.length - 1, k + 1)]); return [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2]; }, n0 = N(i), n1 = N(i + 1); for (let k = 0; k < n; k++) for (const [o0, o1, col] of [[-7.4, -4.2, '#5c5e60'], [-4.2, -1, '#5c5e60'], [-1, 1, '#5d7440'], [1, 4.2, '#5c5e60'], [4.2, 7.4, '#5c5e60']]) { const at = (t, o) => { const x = ax + (bx - ax) * t + (n0[0] + (n1[0] - n0[0]) * t) * o, z = az + (bz - az) * t + (n0[1] + (n1[1] - n0[1]) * t) * o; return [x, ground(x, z) + 0.16, z]; }; M.poly([at(k / n, o1), at((k + 1) / n, o1), at((k + 1) / n, o0), at(k / n, o0)], rgb(col), S.FLAT, 12); } }
  const m = new Site(M, -4259.5, 2768.8, 95.4); m.box(-6, -6, 74, 17, -4, 33, '#ece8de', S.BLOCK, { g: 0, nf: 10, bay: 4, sd: 77, st4: [S.BLOCK, S.PLAIN, S.BLOCK, S.PLAIN] });
  smallTower(M, -4564, 2100, 4.8, 26, 60, '#e4dac6'); smallTower(M, -6089, 2173, 4.4, 16, 20, '#c9bda5'); const r = new Site(M, -5809, 1569, 0); r.cyl(0, 0, -3, 40, 3.4, 2.9, 14, '#bdb9b0', S.FLAT).cyl(0, 0, 36, 40, 5, 5, 14, '#d5d2c9', S.FLAT).cyl(0, 0, 40, 62, 0.7, 0.3, 6, '#c2453a', S.PAINT);
  // balconies all round the tall hotels: a white band to every storey
  for (const [x, z, w, d, a] of houses()) { const t = TALL.find(q => Math.hypot(q[0] - x, q[1] - z) < 3); if (!t) continue; const s = new Site(M, x, z, a * 57.29578), n = Math.round(t[2] / 3.05); for (let i = 1; i < n; i++) s.box(0, 0, w + 2.6, d + 2.6, i * t[2] / n - 0.12, i * t[2] / n + 0.95, '#f5f3ec', S.PAINT, { cap: '#cfcabd' }); s.box(0, 0, w + 1.6, d + 1.6, t[2] - 0.1, t[2] + 0.35, '#f5f3ec', S.PAINT, { cap: '#b9b4a8' }); s.box(w * 0.1, 0, w * 0.3, d * 0.35, t[2], t[2] + 3, '#e9e5da', S.PAINT); }
}
// Alaya from the water, by day: a dark deck on piles, a low pavilion with its name in bamboo, a white bar, sails, one huge pine. By night the club itself stands here (night/club.js).
export function alaya(M) {
  // the beach, by day only because the night drive passes here: a pale stone walk along the water, a low wall, then the sand
  const B = beach().strips, strip = (a, b, f, g, n, lift, col) => { for (let k = 0; k < n; k++) { const at = (q, t) => { const d = f(q) + (g(q) - f(q)) * t, x = q.x + q.nx * d, z = q.z + q.nz * d; return [x, ground(x, z) + lift, z]; }, q = [at(a, k / n), at(b, k / n), at(b, (k + 1) / n), at(a, (k + 1) / n)], up = (q[1][0] - q[0][0]) * (q[2][2] - q[0][2]) - (q[1][2] - q[0][2]) * (q[2][0] - q[0][0]) < 0; M.poly(up ? q : [...q].reverse(), rgb(col), S.FLAT, 12); } };
  for (let i = 0; i < B.length - 1; i++) { const a = B[i], b = B[i + 1]; if (!a || !b) continue; strip(a, b, () => 0.4, () => 2.8, 1, 0.12, '#cdb78c'); strip(a, b, () => 2.8, () => 8.8, 1, 0.14, '#e2d9c3'); strip(a, b, q => q.a, q => q.b, 6, 0.14, '#d3bf97'); const x = (a.x + b.x) / 2 + a.nx * 8.9, z = (a.z + b.z) / 2 + a.nz * 8.9; new Site(M, x, z, Math.atan2(b.z - a.z, b.x - a.x) * 57.29578).box(0, 0, Math.hypot(b.x - a.x, b.z - a.z) + 0.6, 0.4, -0.5, 0.5, '#e6dfcd', S.PAINT); }
  const [x0, x1] = CLUB.w, [z0, z1] = CLUB.d, s = new Site(M, CLUB.x, CLUB.z, 0, CLUB.y), wood = '#6b4a34', W = '#e9e2d2', mx = (x0 + x1) / 2;
  s.box(mx, 0, x1 - x0, z1 - z0, -0.35, 0, wood, S.FLAT, { cap: wood }); for (let x = x0 + 1; x <= x1; x += 5) for (const z of [z1 - 0.3, z1 - 5]) s.cyl(x, z, -4.2, -0.2, 0.15, 0.15, 6, '#5d4a38', S.FLAT, false); for (let x = x0; x <= x1; x += 3.1) s.box(x, z1 - 0.08, 0.07, 0.07, 0, 1.02, '#e8e3d7', S.PAINT); s.box(mx, z1 - 0.08, x1 - x0, 0.07, 0.98, 1.06, '#e8e3d7', S.PAINT);
  s.box(14.5, -15.6, 31, 6.8, -1.5, 3.4, W, S.SHOP, { g: 0, nf: 1, bay: 5.2, sd: 30 }); s.roof(14.5, -15.6, 32.4, 8.4, 3.4, 2.2, 0, '#a98a63', W); s.box(8.2, 0, 9.4, 4.6, 0, 1.12, '#f6f4ee', S.PAINT); s.box(8.2, 0, 11, 6.2, 3.1, 3.3, '#efeae0', S.PAINT); for (const x of [3.8, 12.6]) for (const z of [-2, 2]) s.box(x, z, 0.14, 0.14, 1.1, 3.1, '#efeae0', S.PAINT);
  const log = (ax, ay, bx, by) => { const l = Math.hypot(bx - ax, by - ay) || 1, u = -(by - ay) / l * 0.16, v = (bx - ax) / l * 0.16; s.face(0, 0, -11.2, 0, [[ax - u, ay - v], [bx - u, by - v], [bx + u, by + v], [ax + u, ay + v]], '#d9a95e'); }, A = (x, y, h) => { log(x, y, x + 0.84, y + h); log(x + 0.84, y + h, x + 1.68, y); log(x + 0.38, y + h * 0.38, x + 1.3, y + h * 0.38); }, y = 4.1, h = 2.3; A(8, y, h); log(10.4, y, 10.4, y + h); log(10.4, y + 0.1, 11.5, y + 0.1); A(12, y, h); log(14.2, y + h, 15, y + h / 2); log(15.8, y + h, 15, y + h / 2); log(15, y, 15, y + h / 2); A(16.2, y, h);
  for (const [x, z, w] of [[-10.4, 9.6, 8], [-1, 9.6, 8], [8.6, 9.6, 8.4], [21.8, 9.6, 8.4]]) { const q = [s.p(x - w / 2, 3.1, z + 2.1), s.p(x + w / 2, 4, z + 2.1), s.p(x + w / 2 - 0.4, 3.2, z - 2.6), s.p(x - w / 2 + 0.4, 4.2, z - 2.6)]; for (const t of [[0, 1, 2], [0, 2, 3]]) { M.poly(t.map(i => q[i]), rgb('#efe3c8'), S.PAINT); M.poly([...t].reverse().map(i => q[i]), rgb('#efe3c8'), S.PAINT); } s.box(x, 9.6, w - 1, 3, 0, 0.5, '#d8cfc0', S.PAINT); }
  s.box(-26.7, 0, 6.4, 10, 0, 1, '#17181b', S.PAINT); for (const a of [-29.4, -22.8]) for (const b of [-5.6, 5.6]) s.box(a, b, 0.4, 0.4, 0, 6.4, '#b9bfc4', S.PAINT); for (const b of [-5.6, 5.6]) s.box(-26.1, b, 7, 0.4, 6, 6.4, '#b9bfc4', S.PAINT);
  s.cyl(-4, 0, -0.5, 6.4, 0.45, 0.3, 8, '#6d4a33', S.FLAT); for (const [a, h1, b, r] of [[-4.6, 8.6, 1.6, 3.2], [-2.2, 9.2, -3.4, 3.4], [1.4, 9.6, 2.8, 3.4], [3.9, 8.8, -1.6, 3], [0.2, 10.2, -0.4, 3.6]]) { s.cyl(-4 + a, b, h1 - 0.7, h1, r * 0.6, r, 9, '#3f5a2c', S.FLAT, false); s.cyl(-4 + a, b, h1, h1 + 1.1, r, r * 0.35, 9, '#4d6b34', S.FLAT); }
}
