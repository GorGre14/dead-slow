// Who lies where on the real piers and quays. Pure data in world metres, so the physics bumps into the same boats the scene shows.
import { rng } from './env.js';
import { PIERS, JETTIES, shore } from './geo.js';

// Boat length by pier: Marina Izola's long fixed piers take cruisers, the town pontoons and Piran's basin take small craft.
const SIZE = { 'Pomol A': [9, 14], 'Pomol B': [8, 11.5], 'Pomol C': [9, 13], 'Pomol D': [7, 10], 'Pier E': [7, 10], 'Pomol F': [8, 12], 'Pomol G': [9, 13], 'Pomol H': [9, 14], 'Pomol I': [9, 13], 'Pomol J': [9, 13], 'Pomol K': [8, 12], 'Pomol L': [8, 12], 'Pomol M': [7, 10], 'Pomol N': [7, 10], 'Pomol O': [7, 10], A: [5, 7.5], B: [5, 7.5], C: [5, 7.5], D: [5, 7.5], E: [5, 7.5], F: [5, 7.5], G: [5, 7.5], 'Ribiški pomol': [6, 9.5] };
const long = q => q.reduce((s, p, i) => i ? s + Math.hypot(p[0] - q[i - 1][0], p[1] - q[i - 1][1]) : 0, 0);
// The smaller harbours, where the piers have no names on the map
const LESSER = (x, z, L) => L < 19 || x > -4500 && x < -4355 && z > 2380 && z < 2625 ? null : /* the last are bathing piers in Portorož */ x > 5700 && x < 6100 && z > -1760 && z < -1290 ? [6, 9.5] : x < -6440 && x > -6480 && z < 940 && z > 890 ? [5, 7.5] : x > -4700 && x < -3700 && z > 2350 && z < 3700 ? [8, 13] : x > -3830 && x < -3700 && z > 430 && z < 650 || x > 4270 && x < 4320 && z < -1340 ? [4.6, 6.5] : null;
// Quays where boats lie stern-to, land on the left of the line
const ROWS = [
  { name: 'Piran quay', size: [8, 12], pts: [[-6354, 973], [-6362.9, 987], [-6399.9, 1033.1], [-6420, 1056.6]] },
  { name: 'Piran north quay', size: [5, 8], pts: [[-6386.3, 858.7], [-6368.7, 869.9], [-6352.8, 888.6], [-6346.2, 900.9], [-6342.3, 925], [-6345, 951.7], [-6351.5, 968.5]] },
  { name: 'Piran mole', size: [7, 10], pts: [[-6514, 977.2], [-6498.4, 948.1], [-6470, 888.5]] },
  { name: 'Izola mandrac', size: [4.8, 7], pts: [[495.2, -397.6], [492.6, -417.4], [494.4, -426.3], [505.7, -436.4], [525.7, -440], [545, -435.4], [554.9, -419.3], [559.6, -392]] },
  { name: 'Koper fishing quay', size: [6, 9], pts: [[5784.2, -1319.6], [5775.6, -1335.9], [5766, -1361.5], [5760.9, -1384.2], [5758.5, -1408.3]] },
];
export const WIDTH = p => p.name.startsWith('Pomol') || p.name === 'Pier E' ? 2.4 : p.name === 'Carinski pomol' ? 8 : 1.6;
let cache = null;
export function fleet() { // [{ x, z, h (deg), loa, beam, kind: 'sail' | 'motor' | 'fishing', tint, seed, pier }]
  if (cache) return cache; const R = rng(91), out = [], grid = new Map(), K = (i, j) => i * 4096 + j, lines = [];
  for (const p of PIERS) { const size = SIZE[p.name] || (p.name ? null : LESSER(...p.pts[0], long(p.pts))); if (size) lines.push({ name: p.name || 'pier', size, pts: p.pts, w: WIDTH(p) / 2, sides: [-1, 1], gap: 0.9 }); }
  for (const q of ROWS) lines.push({ ...q, w: 0, sides: [1], gap: 1.1 }); // the water is on the right
  for (const q of JETTIES) { const size = LESSER(...q[0], long(q)); if (size) lines.push({ name: 'jetty', size, pts: q, w: 0.8, sides: [-1, 1], gap: 0.9 }); }
  const spine = [...PIERS.map(p => p.pts), ...JETTIES].map(q => ({ q, x0: Math.min(...q.map(p => p[0])) - 3, x1: Math.max(...q.map(p => p[0])) + 3, z0: Math.min(...q.map(p => p[1])) - 3, z1: Math.max(...q.map(p => p[1])) + 3 }));
  const near = (x, z, me) => { for (const { q, x0, x1, z0, z1 } of spine) { if (q === me || x < x0 || x > x1 || z < z0 || z > z1) continue; for (let i = 0; i < q.length - 1; i++) { const [ax, az] = q[i], dx = q[i + 1][0] - ax, dz = q[i + 1][1] - az, t = Math.min(1, Math.max(0, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz || 1))); if (Math.hypot(x - ax - dx * t, z - az - dz * t) < 2.2) return true; } } return false; };
  for (const { name, size, pts, w, sides, gap } of lines) for (let i = 0; i < pts.length - 1; i++) { const [ax, az] = pts[i], [bx, bz] = pts[i + 1], L = Math.hypot(bx - ax, bz - az), ux = (bx - ax) / L, uz = (bz - az) / L;
    for (const s of sides) { const nx = -uz * s, nz = ux * s; let a = sides.length > 1 ? 1.6 : 0.4;
      while (a < L - 1.2) { const loa = size[0] + (size[1] - size[0]) * Math.pow(R(), 1.3), beam = 0.85 + loa * 0.245, r = R(), r2 = R(), r3 = R(); a += beam / 2 + 0.35; if (a > L - beam / 2) break; const k = w + gap + loa / 2, x = ax + ux * a + nx * k, z = az + uz * a + nz * k; a += beam / 2 + 0.35; if (r > 0.9) continue;
        let bad = false; for (const f of [0.55, -0.3]) { const X = x + nx * loa * f, Z = z + nz * loa * f; if (near(X, Z, pts) || shore(X, Z) > -1.2) { bad = true; break; } } if (bad) continue;
        const gi = Math.floor(x / 16), gj = Math.floor(z / 16); for (let m = -1; m < 2 && !bad; m++) for (let n = -1; n < 2; n++) for (const o of grid.get(K(gi + m, gj + n)) || []) if (Math.hypot(o.x - x, o.z - z) < (o.pier === name && Math.abs((o.nx - nx) + (o.nz - nz)) < 0.2 ? 2 : (o.loa + loa) * 0.5 + 0.5)) { bad = true; break; } if (bad) continue;
        const face = Math.atan2(nx, -nz) * 180 / Math.PI, small = loa < 8, b = { x, z, h: ((r2 < 0.6 ? face : face + 180) % 360 + 360) % 360, loa, beam, kind: name === 'Ribiški pomol' || name.startsWith('Piran north') || name.startsWith('Koper') || name.startsWith('Izola m') ? (r3 < 0.6 ? 'fishing' : 'motor') : r3 < (small ? 0.5 : 0.18) ? 'motor' : 'sail', tint: R(), seed: Math.floor(R() * 1e6), pier: name, nx, nz }; out.push(b); const k2 = K(gi, gj); (grid.get(k2) || grid.set(k2, []).get(k2)).push(b); } } }
  return cache = out;
}
