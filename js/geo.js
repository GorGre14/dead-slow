// The real coast, as numbers: shoreline, piers, heights and land cover from Koper to Piran. No graphics here.
// World metres: x east, z south of 45.535 N 13.65 E. Rounds are played in a local frame, turned so that its quay lies along x.
import * as C from './coast.js';

export const dec = a => { let x = 0, z = 0; const o = []; for (let i = 0; i < a.length; i += 2) o.push([(x += a[i]) / 10, (z += a[i + 1]) / 10]); return o; };
const bytes = s => { const b = atob(s), o = new Uint8Array(b.length); for (let i = 0; i < b.length; i++) o[i] = b.charCodeAt(i); return o; };
const S = (a, b, v) => { v = Math.min(1, Math.max(0, (v - a) / (b - a))); return v * v * (3 - 2 * v); };

// Travelling along any of these lines the land is on the left
export const COASTS = C.COAST.map(dec);
export const ISLES = C.ISLES.map(([kind, q]) => ({ kind, pts: dec(q) }));       // breakwaters, solid piers, groynes: closed outlines
export const PIERS = C.PIERS.map(([name, floating, q]) => ({ name, floating, pts: dec(q) })); // pontoons and jetties in the three harbours, centre lines
export const JETTIES = C.PIERS2.map(dec);                                       // the same elsewhere on the coast
export const WALLS = C.WALLS.map(dec);                                          // Piran's town walls

// ---- signed distance to the shoreline, positive on land. A tree of cells remembers which segments can be nearest.
const CELL = [640, 160, 40, 10];
export class Field {
  constructor(lines) { // lines: [pts, closed]
    const A = [], prev = [], next = []; for (const [p, closed] of lines) { const n = p.length, m = closed ? n : n - 1, base = prev.length; for (let i = 0; i < m; i++) { const a = p[i], b = p[(i + 1) % n], dx = b[0] - a[0], dz = b[1] - a[1], l = Math.hypot(dx, dz) || 1e-6; A.push(a[0], a[1], dx, dz, 1 / (l * l), dz / l, -dx / l); prev.push(i ? base + i - 1 : closed ? base + m - 1 : -1); next.push(i < m - 1 ? base + i + 1 : closed ? base : -1); } }
    this.a = new Float64Array(A); this.prev = prev; this.next = next; this.n = prev.length; this.all = Uint16Array.from({ length: this.n }, (_, i) => i); this.lv = CELL.map(() => new Map()); this.tmp = new Float64Array(this.n); this.q = { d: 0, nx: 0, nz: 0, seg: -1 };
  }
  near(x, z) { // candidates for a point: walk down the tree, each level filters the list of the one above
    let c = this.all; for (let k = 0; k < 4; k++) { const G = CELL[k], i = Math.floor(x / G), j = Math.floor(z / G), key = i * 100003 + j, L = this.lv[k]; let e = L.get(key); if (!e) { const cx = (i + 0.5) * G, cz = (j + 0.5) * G, a = this.a, T = this.tmp; let m = 1e18; for (let n = 0; n < c.length; n++) { const s = c[n] * 7, ex = cx - a[s], ez = cz - a[s + 1], dx = a[s + 2], dz = a[s + 3]; let t = (ex * dx + ez * dz) * a[s + 4]; t = t < 0 ? 0 : t > 1 ? 1 : t; const u = ex - dx * t, v = ez - dz * t, d = Math.sqrt(u * u + v * v); T[n] = d; if (d < m) m = d; } const o = [], lim = m + G * 1.4143; for (let n = 0; n < c.length; n++) if (T[n] <= lim) o.push(c[n]); e = { c: o, m }; L.set(key, e); } c = e.c; if (c.length < 6 || e.m > G * 14) break; } return c;
  }
  trim() { this.lv[2].clear(); this.lv[3].clear(); } // building the scenery asks for places all over the coast; a round needs only those around it, and finds them again
  at(x, z) { // returns { d, nx, nz, seg }: distance (land +) and the unit normal of the nearest shore pointing inland
    const c = this.near(x, z), a = this.a; let b = 1e18, bi = -1, bt = 0; for (let n = 0; n < c.length; n++) { const s = c[n] * 7, ex = x - a[s], ez = z - a[s + 1], dx = a[s + 2], dz = a[s + 3]; let t = (ex * dx + ez * dz) * a[s + 4]; t = t < 0 ? 0 : t > 1 ? 1 : t; const u = ex - dx * t, v = ez - dz * t, d = u * u + v * v; if (d < b - 1e-9) { b = d; bi = c[n]; bt = t; } }
    const s = bi * 7; let nx = a[s + 5], nz = a[s + 6]; const o = bt <= 0 ? this.prev[bi] : bt >= 1 ? this.next[bi] : -1; if (o >= 0) { nx += a[o * 7 + 5]; nz += a[o * 7 + 6]; const l = Math.hypot(nx, nz) || 1; nx /= l; nz /= l; } const ex = x - a[s] - a[s + 2] * bt, ez = z - a[s + 1] - a[s + 3] * bt, q = this.q; q.d = Math.sqrt(b) * (ex * nx + ez * nz >= 0 ? 1 : -1); q.nx = nx; q.nz = nz; q.seg = bi; return q;
  }
}
export const mainland = new Field(COASTS.map(p => [p, false])), isles = new Field(ISLES.map(i => [i.pts, true]));
export const shore = (x, z) => Math.max(mainland.at(x, z).d, isles.at(x, z).d);

// ---- heights and land cover on a 50 m grid
export const GRID = C.GRID; const dm = bytes(C.DEM), cv = bytes(C.COVER), { x0, z0, st, nx, nz, top } = GRID;
const HT = Float32Array.from(dm, v => { const q = v / 255; return q * q * top; });
export function dem(x, z) { // smooth cubic interpolation of the survey heights
  let u = (x - x0) / st, v = (z - z0) / st; u = u < 1 ? 1 : u > nx - 2.001 ? nx - 2.001 : u; v = v < 1 ? 1 : v > nz - 2.001 ? nz - 2.001 : v; const i = u | 0, j = v | 0, a = u - i, b = v - j, k = j * nx + i;
  const a0 = ((2 - a) * a - 1) * a * 0.5, a1 = ((3 * a - 5) * a * a + 2) * 0.5, a2 = ((4 - 3 * a) * a + 1) * a * 0.5, a3 = (a - 1) * a * a * 0.5, R = o => HT[o - 1] * a0 + HT[o] * a1 + HT[o + 1] * a2 + HT[o + 2] * a3;
  const h = R(k - nx) * ((2 - b) * b - 1) * b * 0.5 + R(k) * ((3 * b - 5) * b * b + 2) * 0.5 + R(k + nx) * ((4 - 3 * b) * b + 1) * b * 0.5 + R(k + 2 * nx) * (b - 1) * b * b * 0.5; return h > 0 ? h : 0;
}
// 0 fields and gardens, 1 forest, 2 scrub, 3 vineyards, olives and orchards, 4 built up
export function cover(x, z) { if (paved(x, z, 48)) return 4; const i = Math.min(nx - 1, Math.max(0, Math.round((x - x0) / st))), j = Math.min(nz - 1, Math.max(0, Math.round((z - z0) / st))), k = j * nx + i; return cv[k >> 1] >> (k & 1 ? 4 : 0) & 15; }
// [x, z, width, depth, angle (rad, width axis from east towards south), height, kind 0 tiled roof | 1 flat roof | 2 church, in one of the three old towns or marinas]
export function houses() { const b = bytes(C.HOUSES), o = []; const i16 = k => { const v = b[k] | b[k + 1] << 8; return v > 32767 ? v - 65536 : v; }; for (let k = 0; k + 7 < b.length; k += 8) { const x = i16(k) / 4, z = i16(k + 2) / 4; o.push([x, z, b[k + 4] / 2, b[k + 5] / 2, b[k + 6] / 256 * Math.PI, b[k + 7] >> 2, b[k + 7] & 3, x > -250 && x < 1200 && z > -900 && z < 400 || x > -6950 && x < -6150 && z > 450 && z < 1500 || x > 5450 && x < 6750 && z > -1900 && z < -1050]); } return o; }

// ---- where the sea cannot reach: capsules [ax, az, bx, bz, r] in world metres
export const SHELTER = [[60, 25, 560, -150, 112], [522, -402, 530, -395, 34], [470, -440, 480, -438, 40], [-6420, 920, -6385, 960, 66], [-6410, 800, -6408, 800, 40], [5712, -1500, 5795, -1360, 52], [5940, -1712, 6030, -1705, 46], [-4230, 3200, -4200, 3500, 90]];
let live = SHELTER; export const sheltered = () => live;
export function openness(x, z) { let e = 1e9; for (let i = 0; i < live.length; i++) { const q = live[i], ax = q[0], az = q[1], r = q[4], dx = q[2] - ax, dz = q[3] - az, t = Math.min(1, Math.max(0, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz))), d = Math.hypot(x - ax - dx * t, z - az - dz * t) - r; if (d < e) e = d; } return S(0, 70, e); }

// ---- local frames: anchor local point a on world point w, heading of local north = rot (degrees)
export class Frame {
  constructor(a, w, rot) { this.rot = rot; const t = this.th = rot * Math.PI / 180; this.c = Math.cos(t); this.s = Math.sin(t); this.x = w[0] - (a[0] * this.c - a[1] * this.s); this.z = w[1] - (a[0] * this.s + a[1] * this.c); }
  world(x, z) { return [this.x + x * this.c - z * this.s, this.z + x * this.s + z * this.c]; }
  local(X, Z) { const a = X - this.x, b = Z - this.z; return [a * this.c + b * this.s, -a * this.s + b * this.c]; }
  use() { live = SHELTER.map(([a, b, c, d, r]) => [...this.local(a, b), ...this.local(c, d), r]); return this; } // openness() now speaks local metres
}
const along = (p, q, at = 0.5) => ({ rot: Math.atan2(q[1] - p[1], q[0] - p[0]) * 180 / Math.PI, m: [p[0] + (q[0] - p[0]) * at, p[1] + (q[1] - p[1]) * at] });
const quay = (p, q, x, at) => { const e = along(p, q, at); return new Frame([x, -70], e.m, e.rot); }; // p to q runs along local +x with the water on its right
export const FRAMES = {
  marina: new Frame([-36.7, -18], [134, -32.7], along([-8, -27.4], [134, -32.7]).rot),   // Izola marina, pier B on the local x axis
  pierS: quay([401.6, -467.5], [492.5, -476], 45),                                       // Izola town pier, south face
  pierN: (() => { const e = along([490.5, -488.8], [400, -480.7]); return new Frame([-35.4, -18], e.m, e.rot + 90); })(), // same pier, seaward face, as a T-head
  piran: quay([-6362.9, 987], [-6421, 1057.8], -45),                                     // Piran, the stern-to quay
  customs: quay([-6447.3, 1032.6], [-6485.3, 978.9], 45),                                // Piran, inside of the customs pier
  terminal: quay([5859.7, -1621], [5717.6, -1573.8], 45),                                // Koper passenger quay
  koperPier: (() => { const e = along([5752.2, -1468.2], [5812.3, -1470.4]); return new Frame([126.5, -8], e.m, e.rot + 90); })(), // Koper customs pier, north face
  moon: new Frame([40, 20], [-3250, -640], 150),                                         // Moon Bay under the Strunjan cliffs
  race: new Frame([0, 330], [-7050, 1250], 62),                                          // off Piran
};

// ---- the land surface (world metres, y up from the waterline). Terrain, houses, trees and roads all stand on this.
const seg = (x, z, ax, az, bx, bz) => { const dx = bx - ax, dz = bz - az, t = Math.min(1, Math.max(0, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz || 1))); return Math.hypot(x - ax - dx * t, z - az - dz * t); };
export const TOWNS = [[640, -330, 620], [120, 230, 460], [-6480, 780, 520], [6150, -1480, 720], [5450, -1050, 420], [-4700, 2350, 700], [6880, -2500, 1180]]; // [x, z, r]: quays instead of beaches
const inTown = (x, z) => { let k = 0; for (const [cx, cz, r] of TOWNS) { const d = Math.hypot(x - cx, z - cz); if (d < r) k = Math.max(k, 1 - S(r * 0.8, r, d)); } return k > 0 && x < -5800 ? k * (1 - PIRAN_N(x, z)) : k; };
// The Port of Koper: a flat, paved, treeless plate 2.5 m above the water, from the cruise quay to the ore terminal. 0 outside, 1 inside.
const PORT = [[6060, -1700], [6560, -1655], [6900, -1480], [7260, -1500], [7620, -1750], [8060, -2000], [8060, -3010], [7560, -3130], [7560, -3520], [6400, -3520], [6060, -2300]];
export function port(x, z) {
  if (x < 6060 || x > 8060 || z < -3520 || z > -1480) return 0; let e = 1e9, c = false;
  for (let i = 0, j = PORT.length - 1; i < PORT.length; j = i++) { const [ax, az] = PORT[i], [bx, bz] = PORT[j]; if (az > z !== bz > z && x < (bx - ax) * (z - az) / (bz - az) + ax) c = !c; e = Math.min(e, seg(x, z, ax, az, bx, bz)); }
  return c ? S(0, 40, e) : 0;
}
export const quayTop = (x, z) => 1.3 + 1.2 * port(x, z); // height of the masonry above the water
// The old coast road from Koper to Izola, closed to cars: a level shelf between the water and the slope. 0..1 along it.
export const coastRoad = (x, z) => z > -1200 && z < -250 ? S(1400, 1470, x) * S(5400, 5330, x) : 0;
// The survey grid is too coarse for two things in Piran: the terrace of St George's church, and the cliff it stands on.
const PIRAN_N = (x, z) => S(105, 60, seg(x, z, -6395, 545, -5860, 745)) * S(-6500, -6420, x);
const terrace = (x, z) => x > -6620 && x < -6050 && z > 440 && z < 860 ? 23 * S(150, 38, seg(x, z, -6385, 596, -6250, 655)) : 0;
// The same grid also rounds off the Strunjan cliffs, which stand up to 80 m out of the sea between Cape Ronek and Moon Bay.
const strunjan = (x, z) => x < -3800 || x > -2250 || z > 340 ? 0 : S(-3800, -3560, x) * S(-2250, -2500, x) * S(340, 40, z);
const relief = (x, z) => { const h = dem(x, z) * (1 + 0.7 * strunjan(x, z)), t = terrace(x, z); return t > h ? t : h; };
// Paved squares: Tartini Square in Piran is low and flat, the survey smears the church hill across it. Then Koper's, and Izola's square and boatyard. [x, z, flat radius, blend radius, height or null]
export const SQUARES = [[-6368, 712, 56, 88, 2.4], [6226, -1448, 24, 40, null], [578, -424, 30, 40, null], [1085, -495, 52, 60, null]];
export const paved = (x, z, grow = 0) => SQUARES.some(q => Math.hypot(x - q[0], z - q[1]) < q[2] + grow);
export function profile(x, z) { const p = shape(x, z); if (p.d > 0) for (const q of SQUARES) if (q[4] != null) { const k = S(q[3], q[2], Math.hypot(x - q[0], z - q[1])); if (k && p.h > q[4]) p.h += (q[4] - p.h) * k; } return p; }
// Behind the bay of Strunjan the ground lies level with the sea: Stjuža, a lagoon shut off by a dyke, and the salt pans south of it.
export const STJUZA = [[-3652, 425], [-3600, 362], [-3500, 340], [-3405, 378], [-3362, 450], [-3372, 560], [-3402, 640], [-3372, 712], [-3450, 722], [-3530, 702], [-3602, 668], [-3630, 610], [-3642, 520]];
export const PANS = [[-3640, 806], [-3554, 797], [-3526, 795], [-3445, 818], [-3378, 819], [-3357, 790], [-3350, 761], [-3329, 706], [-3208, 752], [-3078, 823], [-3036, 850], [-3036, 886], [-3168, 990], [-3303, 984], [-3457, 974], [-3587, 960], [-3706, 932]];
// boats lie in both of these: the short arm of the sea between the lagoon and the pans, and the channel along the foot of the hill
export const ARM = [[-3600, 736], [-3498, 733], [-3415, 743], [-3352, 739], [-3368, 777], [-3392, 782], [-3536, 777], [-3555, 784], [-3601, 773]];
export const ROJE = [[-3700, 944], [-3587, 972], [-3457, 986], [-3303, 996], [-3168, 1003], [-3168, 1019], [-3303, 1012], [-3457, 1002], [-3587, 988], [-3704, 960]];
export const FLAT = 1.7; // height of the mud round the ponds
export function inside(p, x, z) { let c = false, e = 1e9; for (let i = 0, j = p.length - 1; i < p.length; j = i++) { const a = p[i], b = p[j], dx = b[0] - a[0], dz = b[1] - a[1], t = Math.min(1, Math.max(0, ((x - a[0]) * dx + (z - a[1]) * dz) / (dx * dx + dz * dz))); e = Math.min(e, Math.hypot(x - a[0] - dx * t, z - a[1] - dz * t)); if (a[1] > z !== b[1] > z && x < (b[0] - a[0]) * (z - a[1]) / (b[1] - a[1]) + a[0]) c = !c; } return c ? e : -e; } // metres inside a polygon, negative outside
export const wetland = (x, z) => x < -3720 || x > -3020 || z < 310 || z > 1035 ? -99 : Math.max(inside(STJUZA, x, z), inside(PANS, x, z), inside(ARM, x, z) + 9, inside(ROJE, x, z) + 9);
function shape(x, z) { // { d: distance inland, h: height, cliff: 0..1 how much this stretch of shore is a cliff, quay: 0..1 walled waterfront, w: how far inland the cliff face reaches }
  const a = mainland.at(x, z), d = a.d, nx_ = a.nx, nz_ = a.nz; if (d < 40) { const di = isles.at(x, z).d; if (di > d) return { d: di, h: di > 0 ? quayTop(x, z) : 0, cliff: 0, quay: 1, w: 0 }; }
  const quay = inTown(x, z); if (d <= 0) return { d, h: 0, cliff: 0, quay, w: 0 };
  const here = relief(x, z), e = 70 - d, top = e > 0 ? relief(x + nx_ * e, z + nz_ * e) : here, cliff = S(13, 26, top) * (1 - quay) * (1 - coastRoad(x, z)), pk = port(x, z), rd = d < 34 ? coastRoad(x, z) : 0; let low = here * S(0, 60, d) * (1 - pk) + quayTop(x, z) * quay + (1 - quay) * (1.1 * S(0, 14, d) + 1.9 * S(40, 200, d) * S(4, 0.5, here)); { const w = wetland(x, z); if (w > -22) low += ((w > 0 ? FLAT - 0.5 : FLAT + 0.5) - low) * S(-22, -4, w); } if (rd) low += (1.9 * S(0, 5, d) - low) * rd * S(34, 15, d);
  if (!cliff) return { d, h: low, cliff, quay, w: 0 }; const W = Math.min(24, 5 + top * 0.34), wall = Math.max(here * S(4, W, d), top * 0.93 * S(3, W, d) + top * 0.07 * S(W, 75, d)); return { d, h: low + (wall - low) * cliff, cliff, quay, w: W * S(0, 0.4, cliff) };
}
// Lawns that somebody keeps short: [x, z, length, width, degrees, ride-on mower]
export const LAWNS = [[492, -722, 46, 26, 22.5, 1], [-256, 152, 30, 18, 112.5, 0], [-5314, 1110, 34, 20, 157.5, 0], [-5848, 2180, 30, 18, 135, 0], [-4904, 2380, 34, 20, 0, 0], [-3802, 192, 40, 24, 112.5, 1], [5500, -896, 40, 22, 22.5, 1], [5908, -1631, 26, 12, 148, 0], [5712, -1060, 90, 46, 133, 1]];
const LAWN = LAWNS.map(([a, b, w, d, r]) => { const e = r * Math.PI / 180; return [a, b, w, d, Math.cos(e), Math.sin(e)]; });
export const onLawn = (x, z, m = 0) => LAWN.some(([a, b, w, d, c, s]) => { if (Math.abs(x - a) + Math.abs(z - b) > w + d + 3 * m) return false; const u = (x - a) * c + (z - b) * s, v = (z - b) * c - (x - a) * s; return Math.abs(u) < w / 2 + m && Math.abs(v) < d / 2 + m; });
export const ground = (x, z) => profile(x, z).h;

// ---- depth of the sea bed (negative), from the distance to the shore d < 0
// The marina at Portorož is dredged, up to its entrance
const DREDGED = (x, z) => S(1.15, 0.85, Math.hypot((x + 4210) / 260, (z - 3340) / 230));
export const depth = (x, z, d) => { const q = Math.max(inTown(x, z), DREDGED(x, z)), o = openness0(x, z); return -(q * 4.6 + (1 - q) * (2.4 * S(0, 16, -d) + 2.6 * S(10, 90, -d)) + (9 * S(40, 260, -d) + 2 * q * S(0, 60, -d)) * (0.15 + 0.85 * o)); };
const openness0 = (x, z) => { let e = 1e9; for (const [ax, az, bx, bz, r] of SHELTER) e = Math.min(e, seg(x, z, ax, az, bx, bz) - r); return S(0, 70, e); };

// ---- lights and buoys on their charted positions: [x, z, colour, height of the light, what it stands on: 'own' if its place draws it]
export const LIGHTS = [[175.8, -229.5, 'red', 5.9, 'own'], [293.9, -164, 'green', 6, 'tower'], [402.6, -475.4, 'red', 5.3, 'own'], [471.2, -732.2, 'white', 7, 'post'], [-6522.8, 978.3, 'red', 7, 'tower'], [-6484.9, 984.2, 'green', 7, 'tower'], [5754.1, -1464.7, 'green', 7, 'tower'], [5627.8, -1488, 'red', 7, 'tower'], [5953.9, -1717.3, 'green', 5, 'post'], [5901.5, -1725.6, 'red', 5, 'post']];
export const BUOYS = [[129.3, -241.6, 'red'], [140.3, -198.3, 'red'], [282.6, -228.6, 'red'], [224.3, -179.5, 'green'], [126.9, -159.6, 'green'], [-6719, 759.4, 'yellow']];
