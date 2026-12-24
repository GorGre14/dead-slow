// The sandy town beach of Portorož: where the sand lies, where the rows of parasols stand and where the palms grow. World metres, no graphics here.
import { COASTS, ground, houses, mainland } from './geo.js';
import { nightGround } from './night/route.js';

const PARTS = [[-5010, -4772, 2350, 2470], [-4618, -4425, 2340, 2470]]; // [x0, x1, z0, z1] stretches of shore with sand
let done = null;
// strips: cross-sections { x, z, nx, nz, a, b } with sand from a to b metres inland, null between two stretches. rows: [x, z, heading out to sea]. palms: [x, z]
export function beach() {
  if (done) return done; const strips = [], rows = [], palms = [], H = houses().filter(h => h[0] > -5080 && h[0] < -4350 && h[1] > 2150 && h[1] < 2500), blocked = (x, z) => nightGround(x, z) || H.some(h => { const c = Math.cos(h[4]), s = Math.sin(h[4]), u = (x - h[0]) * c + (z - h[1]) * s, v = (z - h[1]) * c - (x - h[0]) * s; return Math.abs(u) < h[2] / 2 + 4 && Math.abs(v) < h[3] / 2 + 4; });
  for (const c of COASTS) { let k = 0, on = false; for (let i = 0; i < c.length - 1; i++) { const [ax, az] = c[i], [bx, bz] = c[i + 1], l = Math.hypot(bx - ax, bz - az); for (; k < l; k += 7) { const x = ax + (bx - ax) * k / l, z = az + (bz - az) * k / l; if (!PARTS.some(p => x > p[0] && x < p[1] && z > p[2] && z < p[3])) { if (on) strips.push(null); on = false; continue; }
    let nx = 0, nz = 0; for (const e of [-8, 0, 8]) { const q = mainland.at(x + (bx - ax) / l * e, z + (bz - az) / l * e); nx += q.nx; nz += q.nz; } const n = Math.hypot(nx, nz) || 1; nx /= n; nz /= n; let b = 5; while (b < 34 && !blocked(x + nx * (b + 1), z + nz * (b + 1)) && mainland.at(x + nx * b, z + nz * b).d > b * 0.8) b++; if (b < 11) { if (on) strips.push(null); on = false; continue; } strips.push({ x, z, nx, nz, a: 5, b }); on = true; } k -= l; } }
  for (let i = 1; i < strips.length - 1; i++) { const p = strips[i - 1], q = strips[i], r = strips[i + 1]; if (p && q && r) q.w = Math.min(q.b, (p.b + q.b + r.b) / 3); } strips.forEach((q, i) => { if (!q) return; q.b = q.w || q.b; const h = Math.atan2(-q.nz, -q.nx); for (let d = 8.5; d < q.b - 4; d += 5.2) rows.push([q.x + q.nx * d, q.z + q.nz * d, h]); if (i % 2 === 0) { const x = q.x + q.nx * (q.b + 1.6), z = q.z + q.nz * (q.b + 1.6); if (!blocked(x, z)) palms.push([x, z]); } });
  const a = 8.4 * Math.PI / 180; for (let u = -58; u <= 74; u += 11) { const v = 30 + (Math.round(u / 11) & 1) * 8, x = -4500 + u * Math.cos(a) - v * Math.sin(a), z = 2254 + u * Math.sin(a) + v * Math.cos(a); if (!blocked(x, z)) palms.push([x, z]); } // in front of the old grand hotel
  return done = { strips, rows, palms: palms.map(p => [...p, ground(p[0], p[1])]) };
}
