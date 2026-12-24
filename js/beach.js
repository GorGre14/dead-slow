// The sandy town beach of Portorož, east of the pavilions, behind a pale stone walk: where the sand lies, where the rows of parasols stand and where the palms grow. World metres, no graphics here.
import { nightGround } from './night/route.js';
import { COASTS, ground, houses, mainland } from './geo.js';

const PARTS = [[-4470, -4366, 2380, 2492]]; // [x0, x1, z0, z1] stretches of shore with sand
let done = null;
// strips: cross-sections { x, z, nx, nz, a, b } with sand from a to b metres inland, null between two stretches. rows: [x, z, heading out to sea]. palms: [x, z]
export function beach() {
  if (done) return done; const strips = [], rows = [], palms = [], H = houses().filter(h => h[0] > -5080 && h[0] < -4350 && h[1] > 2150 && h[1] < 2500), blocked = (x, z) => H.some(h => { const c = Math.cos(h[4]), s = Math.sin(h[4]), u = (x - h[0]) * c + (z - h[1]) * s, v = (z - h[1]) * c - (x - h[0]) * s; return Math.abs(u) < h[2] / 2 + 4 && Math.abs(v) < h[3] / 2 + 4; });
  for (const c of COASTS) { let k = 0, on = false; for (let i = 0; i < c.length - 1; i++) { const [ax, az] = c[i], [bx, bz] = c[i + 1], l = Math.hypot(bx - ax, bz - az); for (; k < l; k += 7) { const x = ax + (bx - ax) * k / l, z = az + (bz - az) * k / l; if (!PARTS.some(p => x > p[0] && x < p[1] && z > p[2] && z < p[3])) { if (on) strips.push(null); on = false; continue; }
    let nx = 0, nz = 0; for (const e of [-8, 0, 8]) { const q = mainland.at(x + (bx - ax) / l * e, z + (bz - az) / l * e); nx += q.nx; nz += q.nz; } const n = Math.hypot(nx, nz) || 1; nx /= n; nz /= n; let b = 9; while (b < 46 && !blocked(x + nx * (b + 1), z + nz * (b + 1)) && mainland.at(x + nx * b, z + nz * b).d > b * 0.8) b++; if (b < 15) { if (on) strips.push(null); on = false; continue; } strips.push({ x, z, nx, nz, a: 9, b }); on = true; } k -= l; } }
  for (let i = 1; i < strips.length - 1; i++) { const p = strips[i - 1], q = strips[i], r = strips[i + 1]; if (p && q && r) q.w = Math.min(q.b, (p.b + q.b + r.b) / 3); } strips.forEach((q, i) => { if (!q) return; q.b = q.w || q.b; const h = Math.atan2(-q.nz, -q.nx); for (let d = 12; d < q.b - 4; d += 5.2) rows.push([q.x + q.nx * d, q.z + q.nz * d, h]); if (i % 2 === 0) { const x = q.x + q.nx * (q.b + 1.6), z = q.z + q.nz * (q.b + 1.6); if (!blocked(x, z)) palms.push([x, z]); } });
  const a = 8.4 * Math.PI / 180; for (let u = -58; u <= 74; u += 11) { const v = 30 + (Math.round(u / 11) & 1) * 8, x = -4538 + u * Math.cos(a) - v * Math.sin(a), z = 2248 + u * Math.sin(a) + v * Math.cos(a); if (!blocked(x, z)) palms.push([x, z]); } // in front of the old grand hotel
  return done = { strips, rows, palms: palms.filter(p => !nightGround(...p)).map(p => [...p, ground(p[0], p[1])]) };
}

// The shore road of Portorož, on its real line
export const OBALA = [[-4955, 2423], [-4871, 2395], [-4803, 2360], [-4741, 2328], [-4685, 2312], [-4629, 2307], [-4569, 2314], [-4505, 2324], [-4451, 2328], [-4396, 2340], [-4349, 2361], [-4321, 2403], [-4298, 2472], [-4275, 2556]];
// The stone pines that shade Obala on both sides: [x, z]
export function pines() { const out = []; for (let i = 0; i < OBALA.length - 1; i++) { const [ax, az] = OBALA[i], [bx, bz] = OBALA[i + 1], L = Math.hypot(bx - ax, bz - az), ux = (bx - ax) / L, uz = (bz - az) / L; for (let l = 5; l < L; l += 12) for (const s of [-10, 10]) out.push([ax + ux * l - uz * s, az + uz * l + ux * s]); } return out; }
// on the road, its pavements or the sand: nothing grows or parks here
const near = (x, z, a, b) => { const dx = b[0] - a[0], dz = b[1] - a[1], t = Math.min(1, Math.max(0, ((x - a[0]) * dx + (z - a[1]) * dz) / (dx * dx + dz * dz))); return Math.hypot(x - a[0] - dx * t, z - a[1] - dz * t); };
export function keepClear(x, z) { if (x < -4970 || x > -4260 || z < 2290 || z > 2570) return false; for (let i = 0; i < OBALA.length - 1; i++) if (near(x, z, OBALA[i], OBALA[i + 1]) < 9) return true; return beach().strips.some(q => { if (!q) return false; const d = (x - q.x) * q.nx + (z - q.z) * q.nz; return d > 0 && d < q.b + 1 && Math.abs((x - q.x) * q.nz - (z - q.z) * q.nx) < 6; }); }
