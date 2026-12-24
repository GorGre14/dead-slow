// Portorož and Bernardin: the old grand hotel, the stepped hotel in the hillside, salt warehouses.
// Positions, sizes and headings are from the map; heights are published ones where known, otherwise judged from the storeys.
import { ground } from './geo.js';
import { S } from './town-kit.js';
import { Site, smallTower, slab, W, salt } from './site.js';

// houses on the map that are drawn here instead [x, z, r]
export const SKIP = [[-6275.1, 2000.8, 12], [-6048, 2264.6, 14], [-6071, 2178, 12], [-4509.7, 2253.1, 12], [-4564, 2100, 4], [-6089, 2173, 5], [-5809, 1569, 6]];
// houses that need a word of explanation [x, z, changes]
export const SPECIAL = [
  W(-5407.1, 2254.1, 150, 18.6, 42, salt),
  W(-5241.4, 2365.7, 180, 26, 27, salt),
  [-4259.5, 2768.8, { kind: 'block', h: 11 }]
];

export function build(M, R, L) {
  const b = new Site(M, -6275.1, 2000.8, 62.2); { const q = b.p(0, 0, 30); b.y = Math.max(3, Math.min(b.y - 6, ground(q[0], q[2]) + 1)); } for (let i = 0; i < 8; i++) { const d = 54 - i * 5.6; b.box(-4 + i * 1.5, -26 + d / 2, 108 - i * 6, d, i ? i * 3.2 : -8, (i + 1) * 3.2, '#e9e4d8', S.BLOCK, { g: i * 3.2, nf: 1, bay: 4, sd: 60 + i, cap: '#c9c2b4', st4: [S.BLOCK, S.PLAIN, S.PLAIN, S.PLAIN] }); } b.box(18, -19, 26, 12, 25.6, 32.4, '#e9e4d8', S.BLOCK, { g: 25.6, nf: 2, bay: 4 });
  slab(M, [[-6114, 2216], [-6092, 2208], [-6065, 2214], [-6053, 2233]], 14, 15.5, '#e6d9c0', S.BLOCK); slab(M, [[-6085, 2240], [-6084, 2277], [-6029, 2328], [-5972, 2300]], 14, 18.5, '#e6d9c0', S.BLOCK); slab(M, [[-6132, 2163], [-6106, 2143], [-6070, 2143], [-6055, 2161], [-6054, 2187], [-6027, 2212], [-6008, 2212]], 14, 10.5, '#e8c9a0', S.OLD, null, '#b0694a');
  // the old grand hotel, white and symmetrical, with its modern wing
  const p = new Site(M, -4500, 2254, 8.4), w = '#f0ebdf'; p.box(8, -2, 92, 17, -3, 18.6, w, S.OLD, { g: 0, nf: 5, bay: 3.2, sd: 120 }); p.roof(8, -2, 92, 17, 18.6, 3.6, 1, '#9d5f47', w); for (const [a, W, d, h] of [[8, 20, 25, 21.5], [-38, 13, 23, 20.5], [54, 13, 23, 20.5]]) { p.box(a, -1, W, d, -3, h, w, S.OLD, { g: 0, nf: 6, bay: 3.2, sd: 120 }); p.roof(a, -1, W, d, h, 4.2, 1, '#9d5f47', w); } p.box(8, 12.6, 40, 6, -3, 4.4, w, S.SHOP, { g: 0, nf: 1, bay: 3.6, sd: 121 }); p.box(-66, -9, 34, 20, -3, 17, '#ded9cd', S.BLOCK, { g: 0, nf: 5, bay: 4 });
  const m = new Site(M, -4259.5, 2768.8, 95.4); m.box(-6, -6, 74, 17, -4, 33, '#ece8de', S.BLOCK, { g: 0, nf: 10, bay: 4, sd: 77, st4: [S.BLOCK, S.PLAIN, S.BLOCK, S.PLAIN] });
  smallTower(M, -4564, 2100, 4.8, 26, 60, '#e4dac6'); smallTower(M, -6089, 2173, 4.4, 16, 20, '#c9bda5'); const r = new Site(M, -5809, 1569, 0); r.cyl(0, 0, -3, 40, 3.4, 2.9, 14, '#bdb9b0', S.FLAT).cyl(0, 0, 36, 40, 5, 5, 14, '#d5d2c9', S.FLAT).cyl(0, 0, 40, 62, 0.7, 0.3, 6, '#c2453a', S.PAINT);
}
