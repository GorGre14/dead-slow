// Piran: St George and its bell tower, Tartini Square, the walls on the ridge, the Punta.
// Positions, sizes and headings are from the map; heights are published ones where known, otherwise judged from the storeys.
import { ground } from './geo.js';
import { S, rgb } from './town-kit.js';
import { Site, campanile, smallTower, angel, sheet, D } from './site.js';

// houses on the map that are drawn here instead [x, z, r]
export const SKIP = [[-6368.7, 593.4, 9], [-6341.5, 615.2, 4], [-6324.3, 617.9, 6], [-6764, 533, 12], [-6755.3, 538.7, 6], [-6167.4, 880, 7], [-6082.5, 791, 9], [-6142.6, 864.1, 4], [-6189.8, 897.8, 4], [-6243, 685, 4], [-6452, 1050, 1]];
// houses that need a word of explanation [x, z, changes]
export const SPECIAL = [
  [-6357.6, 664.4, { col: '#a8402f', h: 11.5, type: 1 }],
  [-6399.6, 682.7, { col: '#e9dfc8', h: 13, type: 1, style: S.SHOP }],
  [-6403.8, 730.7, { col: '#ddc79a', h: 13.5, type: 1 }]
];

export function build(M, R, L) {
  // St George on its terrace above the north shore
  const g = new Site(M, -6368.7, 593.4, 26.3), top = Math.max(g.y, 21.5) + 0.5; g.y = top; const wall = '#d8cdb8';
  g.box(4, 0.5, 76, 29, -16, 0, wall, S.STONE, { g: -16, cap: '#cfc6b4' }); for (let i = 0; i < 11; i++) { const u = -30 + i * 6.8, dry = v => { const q = g.p(v, 0, -16); return ground(q[0], q[2]) < top - 5; }; if (!dry(u)) continue; g.box(u, -14.6, 1.7, 1.9, -16, -1.4, wall, S.STONE, { g: -16 }); if (i < 10 && dry(u + 6.8)) g.arch(2, 0, 0, 14.05, -(u + 3.4), -12, 4.2, 10.4, '#8d8372'); } g.box(4, -13.8, 76, 0.4, 0, 0.95, '#e2d9c7', S.PAINT); g.box(-33.8, 0.5, 0.4, 28, 0, 0.95, '#e2d9c7', S.PAINT);
  const c = '#ece3d2'; g.box(-5.5, 0, 44, 17.4, -1, 14.2, c, S.CHURCH, { g: 0, nb: [6, 3], st4: [S.CHURCH, S.CHURCH, S.CHURCH, S.PAINT], sd: 31 }); g.roof(-5.5, 0, 44, 17.4, 14.2, 4.3, 0, '#b0694a', c, 0.45); g.box(20, 0, 8, 12.5, -1, 12.6, c, S.CHURCH, { g: 0, nb: [1, 1] }); g.roof(20, 0, 8, 12.5, 12.6, 3, 0, '#b0694a', c, 0.35); g.cyl(24, 0, -1, 11, 5.2, 5.2, 14, c, S.CHURCH, true, { nb: 5 }); g.cyl(24, 0, 11, 13.4, 5.6, 0.05, 14, '#b0694a', S.TILE, false); for (const s of [-1, 1]) { g.box(4, s * 9.6, 9, 2.4, -1, 7, c, S.PLAIN, { g: 0, nb: [1, 1] }); for (let i = 0; i < 7; i++) g.box(-26.6 + i * 7, s * 8.85, 0.8, 0.5, -1, 13.8, '#f3ecde', S.PAINT); }
  // west front: pilasters, portal, half-round window and pediment
  for (const u of [-8.1, -3.6, 3.6, 8.1]) g.box(-27.7, u, 0.5, 1.1, 0, 13.4, '#f6f0e4', S.PAINT); g.box(-27.75, 0, 0.7, 18.2, 13.3, 14.3, '#f6f0e4', S.PAINT); g.face(3, -5.5, 0, 22.3, [[-9, 14.3], [9, 14.3], [0, 18.9]], '#f6f0e4'); g.disc(3, -5.5, 0, 22.36, 0, 15.9, 0.85, '#2a2d30'); g.arch(3, -5.5, 0, 22.06, 0, 8.4, 4.4, 3.2, '#3b464d', 10); g.face(3, -5.5, 0, 22.1, [[-1.35, 0], [1.35, 0], [1.35, 4.4], [-1.35, 4.4]], '#4a3322'); g.box(-27.8, 0, 0.5, 4.2, 4.6, 5.3, '#f6f0e4', S.PAINT); for (const s of [-1, 1]) g.arch(3, -5.5, 0, 22.06, s * 5.8, 5.4, 1.5, 3.4, '#3b464d');
  const t = campanile(M, -6341.5, 615.2, 28.5, { y: Math.max(ground(-6341.5, 615.2), 21.5), w: 6.1, col: '#cbbda3', bel: 26.5, belH: 7.4, arches: 3, attic: 3.4, atticW: 0.84, atticCol: '#d8ccb6', panel: true, top: 44.6, roof: '#a98a6d', roofSt: S.FLAT }); angel(t, 44.5);
  const b = new Site(M, -6324.3, 617.9, 29.1); b.cyl(0, 0, -5, 7.2, 7.1, 7.1, 8, '#ddd2bd', S.STONE, false); b.cyl(0, 0, 7.1, 7.5, 7.5, 7.5, 8, '#eee6d6', S.PAINT); b.cyl(0, 0, 7.4, 10.6, 7.6, 0.4, 8, '#ad6749', S.TILE); for (let i = 0; i < 4; i++) b.arch(i, 0, 0, 6.62, 0, 4.2, 1.1, 1.9);
  // Tartini Square: the pale oval and the violinist
  sheet(M, Array.from({ length: 28 }, (_, i) => [-6368 + Math.cos(i / 28 * 6.2832) * 52, 712 + Math.sin(i / 28 * 6.2832) * 50]), 2.5, '#a39c8f', S.FLAT);
  const Q = [-6365, 706], n = 32, pave = (a, e, r0, r1, c) => { const p = [y(a, r1), y(e, r1), y(e, r0), y(a, r0)]; M.poly(r0 ? p : p.slice(0, 3), rgb(c), S.FLAT); }, y = (a, r) => { const x = Q[0] + Math.cos(a) * r * 1.25, z = Q[1] + Math.sin(a) * r; return [x, ground(x, z) + 0.16, z]; }; for (let i = 0; i < n; i++) { const a = -i / n * 6.2832, e = -(i + 1) / n * 6.2832; for (const [r0, r1] of [[0, 3.5], [3.5, 7], [7, 10.2], [10.2, 13.5]]) pave(a, e, r0, r1, '#efeade'); pave(a, e, 13.5, 14.3, '#a7a196'); }
  const s = new Site(M, Q[0] + 3, Q[1] + 1, 20); s.box(0, 0, 3.2, 3.2, 0, 0.5, '#d9d2c3', S.STONE).box(0, 0, 1.7, 1.7, 0.5, 3.1, '#e2dbcc', S.STONE).box(0, 0, 2, 2, 3.1, 3.35, '#e9e3d5', S.PAINT); const br = '#3d4f45'; for (const k of [-0.16, 0.16]) s.cyl(k, 0, 3.35, 4.25, 0.12, 0.13, 6, br, S.PAINT); s.cyl(0, 0, 4.1, 5.0, 0.32, 0.22, 7, br, S.PAINT).cyl(0, 0, 5.02, 5.36, 0.13, 0.12, 6, br, S.PAINT).box(0.35, 0.18, 0.7, 0.1, 4.7, 4.8, br, S.PAINT).box(-0.34, 0.2, 0.12, 0.12, 4.3, 5.15, br, S.PAINT);
  // the red Venetian house: white corner balcony and pointed windows
  const v = new Site(M, -6357.6, 664.4, 140.7); for (const f of [0, 1, 2, 3]) for (const u of (f % 2 ? [-1.7, 1.7] : [-3, 0, 3])) for (const h of [4.2, 7.6]) { const o = f % 2 ? 5.46 : 4.0; v.arch(f, 0, 0, o, u, h - 0.25, 1.5, 2.65, '#efe9dc'); v.arch(f, 0, 0, o + 0.04, u, h, 0.95, 2.05, '#1b1e20'); } v.box(5.6, 4.1, 1.7, 1.7, 3.7, 4.0, '#efe9dc', S.PAINT).box(5.6, 4.9, 1.7, 0.12, 4, 4.9, '#efe9dc', S.PAINT).box(6.4, 4.1, 0.12, 1.7, 4, 4.9, '#efe9dc', S.PAINT);
  smallTower(M, -6243, 685, 4.2, 25, 26, '#d9cfbb');
  // town walls on the ridge
  const run = (p, h) => { for (let i = 0; i < p.length - 1; i++) { const [ax, az] = p[i], [bx, bz] = p[i + 1], len = Math.hypot(bx - ax, bz - az), k = Math.ceil(len / 6.4); for (let j = 0; j < k; j++) { const f = (j + 0.5) / k, w = new Site(M, ax + (bx - ax) * f, az + (bz - az) * f, Math.atan2(bz - az, bx - ax) / D); w.box(0, 0, len / k + 0.05, 1.5, -5, h, '#c4b79c', S.STONE, { g: 0 }); w.merlons(0, 0, len / k - 0.5, 1.5, h, '#c4b79c', { m: 1.15, gap: 0.95, hh: 1.25, sides: [1, 0, 0, 0] }); } } };
  run([[-6049.5, 738], [-6063, 762], [-6089, 802], [-6114, 841]], 7.6); run([[-6189, 896], [-6146, 865]], 7); run([[-6223, 640], [-6218, 662]], 6);
  for (const [x, z, d, w, h] of [[-6052, 739, 57, 5.8, 13.5], [-6065, 763, 57, 5.4, 12.5], [-6089, 802, 57, 5.8, 13.5], [-6115, 841, 57, 5.8, 13], [-6142.6, 864.1, 152, 6.4, 13.5], [-6189.8, 897.8, 132.7, 5.5, 12]]) { const w_ = new Site(M, x, z, d); w_.box(0, 0, w, w, -6, h, '#c9bca2', S.STONE, { g: 0 }); w_.box(0, 0, w + 0.5, w + 0.5, h - 0.7, h, '#d2c6ad', S.STONE); w_.merlons(0, 0, w + 0.5, w + 0.5, h, '#d2c6ad', { m: 1.05, gap: 0.8, hh: 1.4 }); for (let f = 0; f < 4; f++) w_.arch(f, 0, 0, w / 2 + 0.03, 0, h * 0.45, 0.5, 1.5); }
  // the Punta: round light tower, bastion and St Clement
  const p = new Site(M, -6762.9, 532.2, 28.9); p.cyl(0, 0, -3, 12.2, 2.35, 2.2, 18, '#d3c7ae', S.STONE); p.cyl(0, 0, 11.4, 12.2, 2.55, 2.6, 18, '#ded4bf', S.STONE); for (let i = 0; i < 9; i++) { const a = i / 9 * 6.2832, q = new Site(M, -6762.9 + 2.35 * Math.cos(a), 532.2 + 2.35 * Math.sin(a), a / D, p.y); q.box(0, 0, 0.42, 0.95, 12.2, 13.35, '#d9ceb7', S.STONE); } p.cyl(0, 0, 12.2, 13.6, 0.75, 0.75, 10, '#eceae2', S.PAINT).cyl(0, 0, 13.6, 14.5, 0.62, 0.62, 10, '#fff1c4', S.GLOW).cyl(0, 0, 14.5, 15.2, 0.85, 0.08, 10, '#3f6f58', S.PAINT); for (const h of [4, 8]) p.arch(3, 0, 0, 2.36, 0, h, 0.45, 1.2);
  const h = new Site(M, -6769, 531, 28.9); h.cyl(0, 0, -3, 4.6, 6.4, 6.2, 20, '#cdc1a8', S.STONE); for (let i = 0; i < 14; i++) { const a = i / 14 * 6.2832, q = new Site(M, -6769 + 6 * Math.cos(a), 531 + 6 * Math.sin(a), a / D, h.y); q.box(0, 0, 0.45, 1.4, 4.6, 5.6, '#cdc1a8', S.STONE); }
  const k = new Site(M, -6755.3, 538.7, 28.9); k.box(0, 0, 14.6, 8.4, -3, 6.6, '#e4dac6', S.CHURCH, { g: 0, nb: [3, 1] }); k.roof(0, 0, 14.6, 8.4, 6.6, 2.1, 0, '#af6a4b', '#e4dac6'); k.box(7.2, 0, 0.7, 2.6, 6.4, 10.6, '#e9e0cf', S.STONE); k.arch(1, 7.2, 0, 0.38, 0, 8.4, 1.1, 1.6); k.arch(1, 0, 0, 7.36, 0, 0, 1.7, 3, '#4a3322');
  L.push(-6762.9, p.y + 14, 532.2);
}
