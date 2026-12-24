// Koper: the old town on what used to be an island, its harbour front from the town beach to the Semedela promenade.
// Positions, sizes and headings are from the map; heights, colours and shapes from Street View and a drone panorama of October 2025.
import { ground, mainland } from './geo.js';
import { S, rgb } from './town-kit.js';
import { D, Site, campanile, smallTower, W, salt } from './site.js';
import { CAFES, ROADS } from './koper-map.js';
import { parasol } from './town.js';

// houses on the map that are drawn here instead [x, z, r]
export const SKIP = [[6262, -1474, 10], [6225, -1461.8, 4], [6262.5, -1498.9, 5], [6205, -1433, 7], [6430.5, -1417, 4], [6695, -1556, 3], [5895.5, -1439.3, 8], [5927.8, -1361.3, 9], [5988.8, -1395, 9], [5995, -1542, 6], [5973.5, -1575, 6], [5831, -1477, 5], [6690, -2888, 12], [6757, -2892, 12], [6821, -2894, 12], [6692, -2825, 12], [6757, -2828, 12], [6822, -2830, 12], [6505, -2437, 8], [6543, -2437, 8], [6494, -2407, 8], [6526, -2411, 8], [6560, -2411, 8]];
// houses that need a word of explanation [x, z, changes]
export const SPECIAL = [
  [6212.2, -1493.6, { col: '#d9d0bd', style: S.SHOP, h: 9, type: 1 }],
  W(6407.2, -1614.3, 103, 15.8, 26, { ...salt, h: 7.5 }),
  // the front rows, in the colours they are painted now
  [5873.8, -1559, { kind: '', whole: true, type: 1, col: '#dd8b50', h: 11.5 }], [5885.3, -1528.8, { kind: '', whole: true, type: 1, col: '#e0c79e', h: 11 }], [5897.3, -1565, { kind: 'block', col: '#d9d5cc', h: 14 }], [5924.3, -1557.8, { kind: '', whole: true, type: 1, col: '#d98a55', h: 13 }], [5945.3, -1573.8, { kind: 'block', col: '#d5d2c9', h: 15 }],
  [5951.5, -1542.8, { kind: '', whole: true, col: '#d8918a', h: 15 }], [6020.3, -1569, { kind: '', whole: true, col: '#dcaaa4', h: 15 }], [6052.8, -1552, { kind: 'block', col: '#94948f', h: 9, style: S.PLAIN }], [6060, -1593.5, { kind: 'block', style: S.CABIN, col: '#a89aa2', h: 31 }], [6020, -1509.3, { kind: 'block', style: S.PLAIN, col: '#e9e4d6', h: 11 }],
  [5891, -1480.8, { kind: '', whole: true, type: 1, col: '#dfdcd3', h: 14 }], [5886.5, -1497.8, { kind: '', whole: true, type: 1, col: '#e4c88f', h: 10 }], [5911, -1482, { kind: '', col: '#b8a488' }], [5734.3, -1568, { h: 3.4 }], [5868, -1611.5, { h: 4 }], [5881.8, -1604.3, { h: 4 }], [5893.5, -1610.5, { h: 4 }], [5904, -1612, { kind: '', h: 4.5, type: 1 }], [5959, -1311.5, { kind: 'block', col: '#dcab88', h: 17 }], [5967.5, -1282.5, { kind: 'block', style: S.PLAIN, col: '#cfc6b6', h: 13 }],
  [5928, -1237.8, { kind: 'block', style: S.SHOP, col: '#e4e4df', h: 5.5 }], [5941, -1251.3, { kind: 'block', style: S.PAINT, col: '#eef0ef', h: 7.5 }], [6003, -1095.3, { kind: 'block', style: S.SHOP, col: '#77797a', h: 10 }], [6048.3, -1057.8, { kind: 'block', style: S.BLOCK, col: '#e4e6e4', h: 14 }], [6149, -1128.5, { kind: 'block', style: S.PLAIN, col: '#b0565c', h: 17 }], [6849.5, -1434.8, { kind: 'block', col: '#77716c', h: 36 }],
  [6042.5, -1655.5, { kind: 'hall', col: '#5f93c8', h: 8 }], [6043.5, -1644.8, { kind: 'hall', col: '#dfe5ea', h: 6 }], [6111, -1664.5, { kind: 'block', style: S.PLAIN, col: '#d6d8d5', h: 9 }],
  [6235, -986.7, {}],
  W(7168, -1595.9, 181, 62, 124.5),
  W(6841.8, -1818.4, 209, 64, 151.2),
  W(6543.7, -1634.6, 194, 26, 177.6),
  W(7107.2, -1974.8, 335, 60.8, 124.2),
  W(7175, -1928, 333, 61.8, 124.2),
  W(6665.6, -1724.7, 149, 60, 151.2),
  W(7308.2, -1946.7, 150.6, 60.9, 124.3),
  W(7544.3, -2703.2, 180, 61.7, 177.8),
  W(7450.8, -1831.7, 182, 61.8, 124.2),
  W(7309.3, -2923, 181, 62.4, 177.7),
  W(7545.1, -2292.1, 231, 61.7, 123.9),
  W(7719.9, -2225.6, 313, 61.6, 124.4),
  W(7336.4, -2455.7, 301, 61.3, 177.8),
  W(7538.5, -2931.8, 181, 62.4, 177.7),
  W(7771.2, -2843.2, 190, 61, 177.5),
  W(7313.3, -2825.5, 180, 63, 177.6),
  W(7492.1, -1877.1, 341, 62, 124.1),
  W(7098.4, -2842.3, 196, 78, 177.7),
  W(7059.4, -2374.7, 141, 90, 177.8),
  W(6877, -2391.9, 222, 48.5, 177.8),
  W(6878.8, -2343.7, 222, 48.5, 177.8),
  W(7326, -1826.2, 330, 60.7, 124.2),
  W(5539.5, -81.7, 258, 16.5, 13.6, { kind: 'block', h: 17 })
];


// 3 x 5 dots a letter, for the sign on the hotel
const DOTS = { H: '101101111101101', O: '111101101101111', T: '111010010010010', E: '111100111100111', L: '100100100100111', K: '101101110101101', P: '111101111100100', R: '110101110101101' };
// a strip of road or paving laid on the ground
function strip(M, pts, w, col, lift, step = 7, full = w) { // full: lies as high as a strip this wide
  const P = []; for (let i = 1; i < pts.length; i++) { const [ax, az] = pts[i - 1], [bx, bz] = pts[i], n = Math.max(1, Math.round(Math.hypot(bx - ax, bz - az) / step)); for (let k = i > 1 ? 1 : 0; k <= n; k++) P.push([ax + (bx - ax) * k / n, az + (bz - az) * k / n]); }
  const E = P.map((p, i) => { const a = P[Math.max(0, i - 1)], b = P[Math.min(P.length - 1, i + 1)], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, nx = -(b[1] - a[1]) / l * w / 2, nz = (b[0] - a[0]) / l * w / 2, k = full / w, y = Math.max(ground(p[0] + nx * k, p[1] + nz * k), ground(p[0], p[1]), ground(p[0] - nx * k, p[1] - nz * k)) + lift; return [[p[0] + nx, y, p[1] + nz], [p[0] - nx, y, p[1] - nz]]; }), c = rgb(col);
  for (let i = 1; i < E.length; i++) M.poly([E[i - 1][0], E[i][0], E[i][1], E[i - 1][1]], c, S.FLAT, 21);
}
const tiled = (s, a, b, w, d, h, col, o = {}) => { s.box(a, b, w, d, -5, h, col, o.st ?? S.PLAIN, { g: 0, nf: o.nf || Math.round(h / 3), bay: o.bay || 3.2, sd: o.sd ?? 90 }); s.roof(a, b, Math.max(w, d), Math.min(w, d), h, o.rise || 2.4, o.type ?? 1, '#b0603f', col, 0.5, d > w); };

function waterfront(M, X, R, L) {
  // the red tower block on the hill, with its white lift shaft: the first thing you make out from the sea
  { const s = new Site(M, 5995, -1542, -12), red = '#7d2b27'; s.box(0, 0, 23, 18, -5, 36, red, S.PAINT, { cap: '#dddcd6' }).box(0, 0, 24.2, 19.2, 36, 36.7, '#e4e3dd', S.PAINT).box(3, 0, 8, 7, 36.7, 39.4, '#d6d4cc', S.PAINT);
    s.box(-3.2, -9.6, 3.2, 2.6, -5, 37.6, '#dcdad2', S.PAINT); s.box(-7.6, -9.1, 5, 0.5, 2, 35, '#3a3d40', S.CABIN, { nb: [1, 1], nf: 12, sd: 41 }); s.box(-11.6, 1, 0.5, 3.4, 2, 34.6, '#54252a', S.CABIN, { nb: [1, 1], nf: 12, sd: 42 }); for (const a of [3, 7, 10]) s.box(a, -9.05, 1.5, 0.3, 2, 34.6, red, S.CABIN, { nb: [1, 1], nf: 12, sd: 43 + a }); for (const f of [-7, -2.5, 2.5, 7]) s.box(f, 9.05, 2.6, 0.3, 2, 34.6, red, S.CABIN, { nb: [1, 1], nf: 12, sd: 50 + f });
    for (const [a, b, h] of [[-6, 3, 7], [5, -3, 9], [7, 4, 5]]) s.cyl(a, b, 36.7, 36.7 + h, 0.12, 0.08, 5, '#b9bdbe', S.PAINT); }
  // blue and yellow, the painted row above the car park
  { const s = new Site(M, 5973.5, -1575, -9.8); tiled(s, 0, -8, 14, 16, 15, '#93b4dc', { sd: 91, type: 0 }); tiled(s, 0, 8, 14, 16, 14.4, '#e0c47c', { sd: 97, type: 0 }); for (const [b, c] of [[-11, '#eef0f0'], [-5, '#eef0f0'], [5, '#efe9d8'], [11, '#efe9d8']]) for (let k = 1; k < 5; k++) s.box(-7.5, b, 1.1, 2.8, k * 2.95, k * 2.95 + 1, c, S.PAINT); }
  // the harbour master's white house, alone on the quay
  { const s = new Site(M, 5831, -1477, 0, 1.4), w = '#efece4'; s.box(0, 0, 14.4, 13.4, -2, 7.6, w, S.PLAIN, { g: 0, nf: 2, nb: [4, 4], sd: 33 }).box(0, 0, 14.8, 13.8, 3.6, 3.85, '#d9d4c8', S.PAINT); s.roof(0, 0, 14.4, 13.4, 7.6, 2.9, 2, '#b0603f', w, 0.7); s.box(-3, 1, 0.8, 0.8, 8.4, 11, '#c9a68c', S.PAINT); s.cyl(4, -2, 9, 14.5, 0.06, 0.04, 5, '#d8dadb', S.PAINT); for (const f of [0, 2, 3]) s.arch(f, 0, 0, f === 3 ? 7.26 : 6.76, 0, 0, 1.5, 2.7, '#4a3a2c'); }
  // the Taverna: the old salt store, brown stone and deep arches along the water side
  { const s = new Site(M, 5895.5, -1439.3, 78.8, 1.7), c = '#a68f70'; s.box(0, 0, 49.5, 17.5, -3, 5.6, c, S.STONE, { g: 0 }); for (let i = 0; i < 9; i++) { const u = (i - 4) * 5.3; for (const f of [0, 2]) { s.arch(f, 0, 0, 8.8, u, 0, 4.1, 4.5, '#c0ab8a', 8); s.arch(f, 0, 0, 8.86, u, 0, 3.4, 4.1, '#1d1815', 8); } if (i) s.box((i - 4.5) * 5.3, 9, 1.1, 0.9, -1, 4.2, c, S.STONE); } for (const f of [1, 3]) for (const u of [-4.2, 4.2]) { s.arch(f, 0, 0, 24.8, u, 0, 5, 4.6, '#c0ab8a', 8); s.arch(f, 0, 0, 24.86, u, 0, 4.2, 4.2, '#1d1815', 8); } s.roof(0, 0, 49.5, 17.5, 5.6, 3.7, 1, '#9b755a', c, 1.3); for (let i = 0; i < 5; i++) L.push(...s.p((i - 2) * 10.6, 3.4, 10)); }
  // Hotel Koper: a white wing on arcades, the limestone front with its three arches, the tall slab behind
  { const s = new Site(M, 5927.8, -1361.3, 68.9, 2), w = '#efefeb'; s.box(-28, 0, 13, 45, -3, 13.6, w, S.PLAIN, { g: 0, nf: 4, bay: 3.3, sd: 61, cap: '#7f8283' }).box(-28, 0, 13.8, 45.8, 13.6, 14, '#dcdcd6', S.PAINT, { cap: '#7f8283' }); for (const f of [1, 3]) for (let i = 0; i < 9; i++) s.face(f, -28, 0, 6.56, [[(i - 4) * 4.8 - 1.9, 0], [(i - 4) * 4.8 + 1.9, 0], [(i - 4) * 4.8 + 1.9, 3], [(i - 4) * 4.8 - 1.9, 3]], '#25282a');
    const l = '#cbc6b6'; s.box(11, 8.7, 48, 25.5, -3, 8.6, l, S.STONE, { g: 0, cap: '#d9a9b2' }).box(11, 8.7, 48.6, 26.1, 8.6, 9, '#ddd8ca', S.PAINT, { cap: '#d9a9b2' }); for (const u of [4, 9.4, 14.8]) { s.arch(0, 11, 8.7, 12.8, u - 6, 0, 4.2, 5.8, '#e1dccf', 8); s.arch(0, 11, 8.7, 12.85, u - 6, 0, 3.6, 5.4, '#22282c', 8); } for (const u of [-20, -14, -8, 15, 20.5]) s.face(0, 11, 8.7, 12.8, [[u - 1.7, 0.3], [u + 1.7, 0.3], [u + 1.7, 5.4], [u - 1.7, 5.4]], '#39444a'); for (let i = 0; i < 6; i++) s.face(1, 11, 8.7, 24.05, [[i * 4 - 11, 0], [i * 4 - 9, 0], [i * 4 - 9, 6], [i * 4 - 11, 6]], '#39444a');
    s.box(5, -11, 34, 12, -3, 23, w, S.PLAIN, { g: 0, nf: 7, bay: 3.4, sd: 63 }).box(5, -11, 34.8, 12.8, 23, 23.5, '#d8d8d2', S.PAINT, { cap: '#6f7d74' }).box(-9, -12, 8, 10, 23.5, 26, w, S.PAINT);
    const t = new Site(X, s.x, s.z, 68.9, 2); [...'HOTEL KOPER'].forEach((ch, i) => { const d = DOTS[ch]; if (d) for (let k = 0; k < 15; k++) if (d[k] === '1') t.box(-3 + i * 1.75 + (k % 3) * 0.42, -4.8, 0.42, 0.12, 25.3 - Math.floor(k / 3) * 0.42 - 0.42 + 0.3, 25.6 - Math.floor(k / 3) * 0.42, '#1d2f55', S.PAINT); }); }
  // the old grammar school: cream wings round a court on top of the slope
  { const s = new Site(M, 5988.8, -1395, 108.3), c = '#ecd9a6', o = { nf: 3, bay: 3.1 }; tiled(s, 0, 13.5, 53, 11, 11.5, c, { ...o, sd: 93 }); tiled(s, 0, -14, 53, 10, 10.5, c, { ...o, sd: 94 }); tiled(s, -21.5, 0, 10.5, 17, 10.8, c, { ...o, sd: 95, type: 0 }); tiled(s, 21.5, 0, 10.5, 17, 10.8, c, { ...o, sd: 96, type: 0 }); s.box(0, 19.2, 9.6, 0.7, 0, 12.4, c, S.PLAIN, { g: 0, nf: 3, nb: [3, 1], sd: 98 }); s.roof(0, 16.5, 9.8, 6, 12.4, 2.2, 0, '#b0603f', c, 0.2, true); }
  // the white banded offices behind the car park
  { const F = [[[5852, -998], [5884, -1036]], [[5884, -1036], [5926, -1050]], [[5888, -1026], [5934, -972]]]; for (const [[ax, az], [bx, bz]] of F) { const l = Math.hypot(bx - ax, bz - az), s = new Site(M, (ax + bx) / 2, (az + bz) / 2, Math.atan2(bz - az, bx - ax) / D, 1.3); s.box(0, 0, l + 13, 21, -2, 35, '#22292e', S.CABIN, { nf: 9, bay: 4, sd: 66 }); for (let k = 0; k < 10; k++) s.box(0, 0, l + 15, 23, k * 3.85 - 0.6 + (k ? 0 : 0.6), k * 3.85 + 1.2, '#eceeee', S.PAINT); } }
}

// the shingle beach between the old bathing pier and the small marina, the park beyond the car park, roads and squares
function onTheGround(M, X, R) {
  { const c = rgb('#aaa294'), c2 = rgb('#8d8677'), P = [[5914, -1658], [5925, -1665.5], [5936, -1673.5], [5945, -1684], [5951, -1694]].map(p => { const m = mainland.at(...p), x = p[0] - m.nx * m.d, z = p[1] - m.nz * m.d, at = (d, y) => [x + m.nx * d, y, z + m.nz * d]; return [at(12, 1.45), at(-1.2, 1.4), at(-6, 0.25), at(-11, -1.3)]; }); for (let i = 1; i < P.length; i++) for (let k = 0; k < 3; k++) M.poly([P[i][k], P[i][k + 1], P[i - 1][k + 1], P[i - 1][k]], k === 1 ? c2 : c, S.FLAT, 23); }
  for (const r of ROADS) { strip(M, r.pts, r.w + 3, '#a09a8e', 0.1); strip(M, r.pts, r.w, '#55575a', 0.16, 7, r.w + 3); }
  strip(M, [[5754, -1580], [5800, -1590]], 26, '#6d6e6e', 0.12); strip(M, [[5790, -1190], [5875, -1105]], 118, '#737474', 0.12, 12); // car parks
  strip(M, [[5552, -978], [5745, -1172]], 6, '#b5ae9f', 0.13); // the pale path behind the row of trees
  { const g = '#e9e6dd'; const W = [[5800, -1050], [5809, -1036], [5806, -1022], [5790, -1016], [5772, -1022], [5756, -1034], [5742, -1048]]; strip(M, W, 7, '#ddd2b8', 0.14, 5); for (let i = 1; i < W.length; i++) { const [ax, az] = W[i - 1], [bx, bz] = W[i], s = new Site(M, (ax + bx) / 2, (az + bz) / 2, Math.atan2(bz - az, bx - ax) / D); s.box(0, 4, Math.hypot(bx - ax, bz - az) + 0.8, 0.5, -1, 1.1, g, S.PAINT); } // the white wall that winds through the park
    for (let r = 0; r < 6; r++) for (let i = 0; i < 9; i++) { const a = 1.3 + i * 0.3, q = 11 + r * 2.6, s = new Site(M, 5662 + Math.cos(a) * q, -984 + Math.sin(a) * q, a / D + 90, 1.3); s.box(0, 0, q * 0.31, 0.9, -1, 0.3 + r * 0.4, g, S.PAINT); } }
  // on the square in front of the Taverna: Saint Justina's column, for the galley lost at Lepanto
  { const s = new Site(X, 5921, -1452, 12); s.box(0, 0, 2.6, 2.6, -1, 0.5, '#d8d2c4', S.STONE).box(0, 0, 1.4, 1.4, 0.5, 1.7, '#ded8ca', S.STONE).cyl(0, 0, 1.7, 7.4, 0.38, 0.32, 12, '#e4dfd2', S.PAINT).box(0, 0, 1, 1, 7.4, 7.9, '#e9e4d8', S.PAINT).cyl(0, 0, 7.9, 9.3, 0.32, 0.16, 7, '#dcd6c8', S.PAINT).cyl(0, 0, 9.3, 9.65, 0.14, 0.12, 6, '#dcd6c8', S.PAINT); }
  for (const [x, z] of CAFES) parasol(X, x, ground(x, z) + 0.1, z, rgb(x > 5915 ? '#eeece4' : '#e3d3b3'), R);
  // the tripod lamps of Ukmarjev trg
  for (const [x, z] of [[5812, -1500], [5815, -1520], [5790, -1549], [5768, -1557], [5840, -1448], [5822, -1444], [5745, -1561]]) { const s = new Site(X, x, z, x * 7 % 90); for (const [a, b] of [[1, 0], [-0.5, 0.87], [-0.5, -0.87]]) { const n = 5; for (let k = 0; k < n; k++) { const r = 0.16 + 0.62 * Math.pow((k + 0.5) / n, 1.6); s.box(a * r, b * r, 0.09, 0.09, k * 1.5, k * 1.5 + 1.52, '#6d7477', S.PAINT); } } s.pyr(0, 0, 7.5, 8.1, 1.1, 1.1, '#4a5054', S.PAINT); s.box(0, 0, 1.9, 1.9, 7.4, 7.5, '#59605f', S.PAINT); }
}

export function build(M, R, L, layer) {
  const X = layer('near'); waterfront(M, X, R, L); onTheGround(M, X, R);
  const c = '#e6e1d5', k = new Site(M, 6253.5, -1475, 1); k.box(0, 0, 48.5, 24, -5, 16.5, c, S.CHURCH, { g: 0, nb: [7, 3], st4: [S.CHURCH, S.CHURCH, S.CHURCH, S.STONE], sd: 60 }); k.roof(0, 0, 48.5, 24, 16.5, 5.2, 0, '#ad6749', c, 0.45); k.box(31, 0.6, 15, 14.5, -5, 15, c, S.CHURCH, { g: 0, nb: [2, 1] }); k.roof(31, 0.6, 15, 14.5, 15, 3.6, 1, '#ad6749', c); k.cyl(38, 0.6, -5, 12, 5.8, 5.8, 14, c, S.CHURCH, true, { nb: 5 }); k.cyl(38, 0.6, 12, 14.4, 6.1, 0.1, 14, '#ad6749', S.TILE, false);
  for (const u of [-11.4, -4, 4, 11.4]) k.box(-24.45, u, 0.6, 1.2, 0, 16, '#efe8da', S.PAINT); k.box(-24.5, 0, 0.8, 24.6, 8.4, 9.1, '#efe8da', S.PAINT); for (const u of [-7.7, 0, 7.7]) k.arch(3, 0, 0, 24.34, u, 0.3, 5.2, 7.4, '#8f8676', 10); k.arch(3, 0, 0, 24.4, 0, 0.3, 2.4, 4.6, '#3f2c20'); k.disc(3, 0, 0, 24.34, 0, 13, 1.7, '#efe8da'); k.disc(3, 0, 0, 24.38, 0, 13, 1.3, '#23282c');
  // the city tower: grey stone, four narrow arches a side, a white parapet and a tall stone spire. 54 m to the tip
  const t = campanile(M, 6225, -1461.8, 2.2, { w: 8.8, col: '#b7ab95', trim: '#d6d0c2', bel: 31, belH: 5, arches: 4, balus: true, attic: 4, atticW: 0.74, atticCol: '#e4e0d6', top: 53, roof: '#96928a', roofSt: S.FLAT }); t.cyl(0, 0, 52.8, 54.4, 0.09, 0.05, 6, '#60605a', S.PAINT); for (const h of [16.5, 27.4]) t.box(0, 0, 9.5, 9.5, h, h + 0.4, '#a89c86', S.STONE); t.disc(3, 0, 0, 4.64, 0, 20.6, 1.75, '#eceae2', 18).disc(3, 0, 0, 4.67, 0, 20.6, 0.85, '#b7ab95').face(3, 0, 0, 4.7, [[-0.1, 20.6], [0.1, 20.6], [0.1, 22], [-0.1, 22]], '#25282a').face(3, 0, 0, 4.7, [[0, 20.5], [0.9, 19.9], [1, 20.05], [0.05, 20.7]], '#25282a');
  const r = new Site(M, 6262.5, -1498.9, 0); r.cyl(0, 0, -4, 8.2, 6.6, 6.6, 20, '#cfc4ae', S.STONE).cyl(0, 0, 8.2, 11.2, 7, 0.1, 20, '#ad6749', S.TILE, false);
  // Praetorian palace: two wings, a lower middle, swallow-tailed merlons
  const p = new Site(M, 6205, -1433.3, 10.8), w = '#ddd9cf'; p.box(-11.6, 0, 12, 15, -4, 12.2, w, S.STONE, { g: 0, cap: '#a8674a' }).box(11.6, 0, 12, 15, -4, 12.8, w, S.STONE, { g: 0, cap: '#a8674a' }).box(0, -0.8, 11.4, 13, -4, 10.8, '#e6ddc6', S.STONE, { g: 0, cap: '#a8674a' }); p.merlons(-11.6, 0, 12, 15, 12.2, '#eeebe2', { m: 1.15, gap: 0.75, hh: 1.6, tail: true, st: S.PAINT }).merlons(11.6, 0, 12, 15, 12.8, '#eeebe2', { m: 1.15, gap: 0.75, hh: 1.6, tail: true, st: S.PAINT }).merlons(0, -0.8, 11.4, 13, 10.8, '#eeebe2', { m: 1.15, gap: 0.75, hh: 1.6, tail: true, sides: [1, 0, 1, 0], st: S.PAINT });
  for (const [a, o, us] of [[-11.6, 7.55, [-3.6, 0, 3.6]], [11.6, 7.55, [-3.6, 0, 3.6]], [0, 5.75, [-3.4, 0, 3.4]]]) for (const u of us) { p.arch(0, a, 0, o, u, 6.3, 1.7, 3.6, '#f1ece0'); p.arch(0, a, 0, o + 0.04, u, 6.6, 1.05, 3, '#1c2023'); p.arch(0, a, 0, o, u, 0, 2.2, 3.9, a ? '#2a2622' : '#3a2b20'); p.arch(2, a, 0, o, u, 6.6, 1.05, 2.8, '#1c2023'); }
  smallTower(M, 6430.5, -1417, 6.6, 24, 12, '#cfc5b0'); smallTower(M, 6695, -1556, 4, 22, -10); smallTower(layer('semedela', 0), 4359, -426, 4.4, 24, 20, '#e5e0d4', '#8f8a80');
}
