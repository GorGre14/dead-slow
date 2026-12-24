// Koper old town: the cathedral, its bell tower, the Praetorian palace.
// Positions, sizes and headings are from the map; heights are published ones where known, otherwise judged from the storeys.
import { S } from './town-kit.js';
import { Site, campanile, smallTower, W, salt } from './site.js';

// houses on the map that are drawn here instead [x, z, r]
export const SKIP = [[6262, -1474, 10], [6225, -1461.8, 4], [6262.5, -1498.9, 5], [6205, -1433, 7], [6430.5, -1417, 4], [6695, -1556, 3], [6690, -2888, 12], [6757, -2892, 12], [6821, -2894, 12], [6692, -2825, 12], [6757, -2828, 12], [6822, -2830, 12], [6505, -2437, 8], [6543, -2437, 8], [6494, -2407, 8], [6526, -2411, 8], [6560, -2411, 8]];
// houses that need a word of explanation [x, z, changes]
export const SPECIAL = [
  [6212.2, -1493.6, { col: '#d9d0bd', style: S.SHOP, h: 9, type: 1 }],
  W(6407.2, -1614.3, 103, 15.8, 26, { ...salt, h: 7.5 }),
  [5895.6, -1439.3, { ...salt, style: S.SHOP, h: 6 }],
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

export function build(M, R, L) {
  const c = '#dcd3c1', k = new Site(M, 6253.5, -1475, 1); k.box(0, 0, 48.5, 24, -5, 16.5, c, S.CHURCH, { g: 0, nb: [7, 3], st4: [S.CHURCH, S.CHURCH, S.CHURCH, S.STONE], sd: 60 }); k.roof(0, 0, 48.5, 24, 16.5, 5.2, 0, '#ad6749', c, 0.45); k.box(31, 0.6, 15, 14.5, -5, 15, c, S.CHURCH, { g: 0, nb: [2, 1] }); k.roof(31, 0.6, 15, 14.5, 15, 3.6, 1, '#ad6749', c); k.cyl(38, 0.6, -5, 12, 5.8, 5.8, 14, c, S.CHURCH, true, { nb: 5 }); k.cyl(38, 0.6, 12, 14.4, 6.1, 0.1, 14, '#ad6749', S.TILE, false);
  for (const u of [-11.4, -4, 4, 11.4]) k.box(-24.45, u, 0.6, 1.2, 0, 16, '#efe8da', S.PAINT); k.box(-24.5, 0, 0.8, 24.6, 8.4, 9.1, '#efe8da', S.PAINT); for (const u of [-7.7, 0, 7.7]) k.arch(3, 0, 0, 24.34, u, 0.3, 5.2, 7.4, '#8f8676', 10); k.arch(3, 0, 0, 24.4, 0, 0.3, 2.4, 4.6, '#3f2c20'); k.disc(3, 0, 0, 24.34, 0, 13, 1.7, '#efe8da'); k.disc(3, 0, 0, 24.38, 0, 13, 1.3, '#23282c');
  const t = campanile(M, 6225, -1461.8, 2.2, { w: 8.2, col: '#c5bba6', bel: 33, belH: 9.4, arches: 2, balus: true, attic: 3, atticW: 0.66, atticCol: '#d3cab7', top: 52, roof: '#a9654a', plain: false }); t.cyl(0, 0, 51.8, 54, 0.09, 0.05, 6, '#60605a', S.PAINT);
  const r = new Site(M, 6262.5, -1498.9, 0); r.cyl(0, 0, -4, 8.2, 6.6, 6.6, 20, '#cfc4ae', S.STONE).cyl(0, 0, 8.2, 11.2, 7, 0.1, 20, '#ad6749', S.TILE, false);
  // Praetorian palace: two wings, a lower middle, swallow-tailed merlons
  const p = new Site(M, 6205, -1433.3, 10.8), w = '#ddd9cf'; p.box(-11.6, 0, 12, 15, -4, 12.2, w, S.STONE, { g: 0 }).box(11.6, 0, 12, 15, -4, 12.8, w, S.STONE, { g: 0 }).box(0, -0.8, 11.4, 13, -4, 10.8, '#e6ddc6', S.STONE, { g: 0 }); p.merlons(-11.6, 0, 12, 15, 12.2, '#eeebe2', { m: 1.15, gap: 0.75, hh: 1.6, tail: true, st: S.PAINT }).merlons(11.6, 0, 12, 15, 12.8, '#eeebe2', { m: 1.15, gap: 0.75, hh: 1.6, tail: true, st: S.PAINT }).merlons(0, -0.8, 11.4, 13, 10.8, '#eeebe2', { m: 1.15, gap: 0.75, hh: 1.6, tail: true, sides: [1, 0, 1, 0], st: S.PAINT });
  for (const [a, o, us] of [[-11.6, 7.55, [-3.6, 0, 3.6]], [11.6, 7.55, [-3.6, 0, 3.6]], [0, 5.75, [-3.4, 0, 3.4]]]) for (const u of us) { p.arch(0, a, 0, o, u, 6.3, 1.7, 3.6, '#f1ece0'); p.arch(0, a, 0, o + 0.04, u, 6.6, 1.05, 3, '#1c2023'); p.arch(0, a, 0, o, u, 0, 2.2, 3.9, a ? '#2a2622' : '#3a2b20'); p.arch(2, a, 0, o, u, 6.6, 1.05, 2.8, '#1c2023'); }
  smallTower(M, 6430.5, -1417, 6.6, 24, 12, '#cfc5b0'); smallTower(M, 6695, -1556, 4, 22, -10); smallTower(M, 4359, -426, 4.4, 24, 20, '#e5e0d4', '#8f8a80');
}
