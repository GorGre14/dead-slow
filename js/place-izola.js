// Izola: St Maurus, the old chimney, the light on the point.
// Positions, sizes and headings are from the map; heights are published ones where known, otherwise judged from the storeys.
import { S } from './town-kit.js';
import { Site, campanile, smallTower } from './site.js';

// houses on the map that are drawn here instead [x, z, r]
export const SKIP = [[681.2, -569.3, 9], [644.6, -561, 4], [473, 152, 4], [630, -378, 3], [763, -374, 3]];
// houses that need a word of explanation [x, z, changes]
export const SPECIAL = [
  [604.2, -382.4, { col: '#d8b27a', h: 12 }]
];

export function build(M, R, L) {
  const m = new Site(M, 681.2, -568.5, 168.9 - 180), c = '#ead2a6'; m.box(-1, 0, 47, 20.5, -4, 14.5, c, S.CHURCH, { g: 0, nb: [6, 3], st4: [S.CHURCH, S.CHURCH, S.CHURCH, S.STRIPE], sd: 40 }); m.roof(-1, 0, 47, 20.5, 14.5, 4.9, 0, '#ae6748', c, 0.4); for (const s of [-1, 1]) { m.box(-2, s * 11.6, 30, 4.4, -4, 7.6, c, S.CHURCH, { g: 0, nb: [4, 1] }); m.box(4, s * 12, 9, 6, -4, 10.5, c, S.PLAIN, { g: 0, nb: [2, 1] }); } m.box(24.8, 0, 6, 12, -4, 11.5, c, S.CHURCH, { g: 0, nb: [1, 1] }); m.roof(24.8, 0, 6, 12, 11.5, 2.6, 1, '#ae6748', c);
  for (const u of [-9.6, -3.9, 3.9, 9.6]) m.box(-24.7, u, 0.5, 1.1, 0, 14, '#f3ead8', S.PAINT); m.box(-24.75, 0, 0.7, 21.2, 13.9, 14.8, '#f3ead8', S.PAINT); m.face(3, -1, 0, 23.75, [[-10.2, 14.8], [10.2, 14.8], [0, 19.9]], '#f0dcb4', S.STRIPE); m.disc(3, -1, 0, 23.8, 0, 10.4, 1.7, '#f6efdf'); m.disc(3, -1, 0, 23.85, 0, 10.4, 1.3, '#23282c'); m.arch(3, -1, 0, 23.78, 0, 0, 2.9, 4.9, '#4b3424'); 
  const t = campanile(M, 644.6, -561, 162, { w: 6.1, col: '#cfc3aa', bel: 24, belH: 6, arches: 2, attic: 1.4, atticW: 0.92, top: 38.2, roof: '#b27a5b' }); t.cyl(0, 0, 38, 39.2, 0.06, 0.05, 5, '#5a5a55', S.PAINT);
  smallTower(M, 630, -378, 4.2, 20, 20, '#dccaa4'); smallTower(M, 763, -374, 3, 14, 57);
  const a = new Site(M, 473, 152, 0); a.cyl(0, 0, -2, 4, 2.9, 2.6, 16, '#a9654a', S.STONE).cyl(0, 0, 4, 50.5, 2.3, 1.35, 16, '#a45c41', S.STONE).cyl(0, 0, 50.5, 52, 1.6, 1.55, 16, '#8f4d37', S.STONE); for (const h of [15, 28, 41]) a.cyl(0, 0, h, h + 0.35, 2.16 - h * 0.019, 2.15 - h * 0.019, 16, '#6f4a3c', S.PAINT, false);
  // the light on the point
  const l = new Site(M, 471.2, -732.2, 0); l.y = Math.max(l.y, 1.2); l.cyl(0, 0, -2, 0.5, 1.7, 1.6, 12, '#d8d2c4', S.STONE).cyl(0, 0, 0.5, 5.1, 0.92, 0.72, 14, '#f1eee6', S.PAINT).cyl(0, 0, 5.1, 5.35, 1.12, 1.12, 14, '#d9d5cb', S.PAINT).cyl(0, 0, 5.35, 6.3, 0.5, 0.5, 10, '#fff0c8', S.GLOW).cyl(0, 0, 6.3, 6.95, 0.72, 0.05, 12, '#b6392c', S.PAINT); L.push(471.2, l.y + 5.9, -732.2);
}
