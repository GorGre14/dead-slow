// The sea as numbers: one set of trochoidal waves that the water shader draws and the physics floats on. No graphics here.
// Height and period follow the wind, the fetch and the time it has been blowing; headlands and moles throw a lee.
// Everything is a pure function of place and time, so a forecast may ask about any moment.
import { GRID, sheltered, openness, shore } from './geo.js';

export const NW = 16, MAX_SHEL = 16, CALM = 0.035; // waves in the sum, sheltered places passed to the shader, what still gets into a harbour
const G = 9.81, S = (a, b, v) => { v = Math.min(1, Math.max(0, (v - a) / (b - a))); return v * v * (3 - 2 * v); };

// Open water beyond the map, in km, for wind from each true bearing: short across the Gulf of Trieste, long down the Adriatic
const FETCH = [[0, 22], [45, 17], [90, 14], [135, 10], [180, 30], [225, 110], [270, 95], [315, 32], [360, 22]];
const fetchFrom = b => { b = (b % 360 + 360) % 360; for (let i = 1; i < FETCH.length; i++) if (b <= FETCH[i][0]) { const [a, p] = FETCH[i - 1], [c, q] = FETCH[i]; return (p + (q - p) * (b - a) / (c - a)) * 1000; } return 22000; };
// Significant height (m) and peak period (s) after some hours of wind U (m/s) over a fetch F (m)
export function growth(U, F) { if (U < 0.5) return { hs: 0.015, tp: 1.1 }; const hours = 2.5 + 3.5 * S(8, 18, U), x = Math.min(G * F / (U * U), Math.pow(G * hours * 3600 / U / 77.23, 1.5), 22000); return { hs: Math.max(0.015, 0.0016 * Math.sqrt(x) * U * U / G), tp: Math.max(1.1, 0.25 * Math.cbrt(x) * U / G) }; }

// ---- lee of the land: how much of the open-water wave height reaches each cell of a 100 m grid over the whole coast
const LS = 100, LX = Math.ceil(GRID.nx * GRID.st / LS) + 1, LZ = Math.ceil(GRID.nz * GRID.st / LS) + 1; let wet = null; const leeCache = new Map();
const wetMap = () => { if (!wet) { wet = new Uint8Array(LX * LZ); for (let j = 0; j < LZ; j++) for (let i = 0; i < LX; i++) wet[j * LX + i] = shore(GRID.x0 + i * LS, GRID.z0 + j * LS) < 0 ? 1 : 0; } return wet; };
function leeMap(from) { // from: true bearing the wind comes from
  const key = (Math.round(from / 10) * 10 % 360 + 360) % 360; if (leeCache.has(key)) return leeCache.get(key); const w = wetMap(), rays = [], raw = new Float32Array(LX * LZ), out = new Uint8Array(LX * LZ); let all = 0;
  for (let o = -75; o <= 75; o += 15) { const a = (key + o) * Math.PI / 180, c = Math.cos(o * Math.PI / 180), k = c * c, F = Math.min(20000, fetchFrom(key + o)); rays.push([Math.sin(a), -Math.cos(a), k, F]); all += k * F; }
  for (let j = 0; j < LZ; j++) for (let i = 0; i < LX; i++) { if (!w[j * LX + i]) { raw[j * LX + i] = -1; continue; } let e = 0; for (const [dx, dz, k, F] of rays) { let x = i, z = j, n = 0, f = F; for (;;) { x += dx; z += dz; n++; const a = Math.round(x), b = Math.round(z); if (a < 0 || b < 0 || a >= LX || b >= LZ) break; if (!w[b * LX + a]) { f = n * LS; break; } } e += k * Math.min(f, F); } raw[j * LX + i] = Math.sqrt(e / all); }
  // cells on land take the value of the water beside them, so the edge does not flatten the waves along the shore
  for (let j = 0; j < LZ; j++) for (let i = 0; i < LX; i++) { let v = raw[j * LX + i]; if (v < 0) { let s = 0, n = 0; for (let b = -1; b <= 1; b++) for (let a = -1; a <= 1; a++) { const q = raw[Math.min(LZ - 1, Math.max(0, j + b)) * LX + Math.min(LX - 1, Math.max(0, i + a))]; if (q >= 0) { s += q; n++; } } v = n ? s / n : 0.1; } out[j * LX + i] = Math.round(Math.min(1, v) * 255); }
  leeCache.set(key, out); return out;
}

const rand = seed => () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
export class Sea {
  // from: wind bearing in the local frame, wind: mean speed in m/s, frame: the round's Frame (null: open water, no land), scale: wave height on top of what the wind makes
  constructor({ from = 0, wind = 3, frame = null, scale = 1, hs = null, tp = null } = {}) {
    this.frame = frame; this.fr = frame ? { x: frame.x, z: frame.z, c: frame.c, s: frame.s } : { x: 0, z: 0, c: 1, s: 0 }; const bearing = from + (frame ? frame.rot : 0), F = this.fetch = fetchFrom(bearing), g = growth(wind, F);
    this.from = from; this.wind = wind; this.hs = (hs ?? g.hs) * scale; this.tp = tp ?? g.tp * Math.sqrt(Math.max(0.5, Math.min(1.6, scale))); this.lee = frame ? { d: leeMap(bearing), nx: LX, nz: LZ, x0: GRID.x0, z0: GRID.z0, st: LS } : null;
    const a = from * Math.PI / 180; this.dir = [-Math.sin(a), Math.cos(a)]; this.waves = this.build(); this.level = 1;
  }
  // Slices of a wind-sea spectrum (Donelan), each with its own direction. w: [kx, kz, omega, amplitude, phase, dx, dz]
  build() {
    const R = rand(4711), fp = 1 / this.tp, lo = 0.72, hi = 3.3, W = []; let e = 0; for (let i = 0; i < NW; i++) { const q = (i + 0.25 + 0.5 * R()) / NW, r = lo * Math.pow(hi / lo, q), s = r < 1 ? 0.07 : 0.09, spec = Math.pow(r, -4) * Math.exp(-Math.pow(r, -4)) * Math.pow(2.6, Math.exp(-((r - 1) ** 2) / (2 * s * s))) * r, spread = 0.26 + 0.42 * Math.min(1, Math.abs(r - 1)), om = 2 * Math.PI * fp * r, k = om * om / G, o = (R() + R() - 1) * 1.5 * spread, c = Math.cos(o), n = Math.sin(o), dx = this.dir[0] * c - this.dir[1] * n, dz = this.dir[0] * n + this.dir[1] * c; W.push([dx * k, dz * k, om, Math.sqrt(spec), R() * 6.28318, dx, dz]); e += spec / 2; }
    const m = this.hs / 4 / Math.sqrt(e); let ka = 0, v = 0; for (const w of W) { w[3] *= m; const k = Math.hypot(w[0], w[1]) * w[3]; ka += k; v += k * k / 2; } this.q = Math.min(1, 0.92 / Math.max(ka, 1e-6)); this.slope = Math.sqrt(v); return W; // q: how peaked the crests are, slope: rms steepness
  }
  // share of the open-sea wave height at a point, 0.035 in a marina to 1 outside
  exposure(x, z) {
    let k = 1; const m = this.lee, f = this.fr; if (m) { const u = Math.min(m.nx - 1.001, Math.max(0, (f.x + x * f.c - z * f.s - m.x0) / m.st)), v = Math.min(m.nz - 1.001, Math.max(0, (f.z + x * f.s + z * f.c - m.z0) / m.st)), i = u | 0, j = v | 0, a = u - i, b = v - j, d = m.d, n = j * m.nx + i; k = ((d[n] * (1 - a) + d[n + 1] * a) * (1 - b) + (d[n + m.nx] * (1 - a) + d[n + m.nx + 1] * a) * b) / 255; k *= CALM + (1 - CALM) * openness(x, z); } return k * this.level;
  }
  // The surface over a fixed point: h height, sx and sz slope, vx vy vz velocity of the water itself (m/s), fold 0..1 how close the crest is to breaking
  sample(x, z, t, o = {}) {
    const e = this.exposure(x, z), W = this.waves, q = this.q * e; let px = x, pz = z; if (this.hs * e > 0.03) for (let n = 0; n < 4; n++) { let ax = 0, az = 0; for (const w of W) { const s = Math.sin(px * w[0] + pz * w[1] - w[2] * t + w[4]) * w[3]; ax += w[5] * s; az += w[6] * s; } px = x + ax * q; pz = z + az * q; }
    let h = 0, gx = 0, gz = 0, xx = 1, xz = 0, zz = 1, vx = 0, vy = 0, vz = 0; for (const w of W) { const f = px * w[0] + pz * w[1] - w[2] * t + w[4], s = Math.sin(f) * w[3], c = Math.cos(f) * w[3]; h += c; gx -= w[0] * s; gz -= w[1] * s; xx -= q * w[5] * w[0] * c; xz -= q * w[5] * w[1] * c; zz -= q * w[6] * w[1] * c; vx += w[5] * w[2] * c; vz += w[6] * w[2] * c; vy += w[2] * s; }
    const J = Math.max(0.12, xx * zz - xz * xz); gx *= e; gz *= e; o.h = h * e; o.sx = (gx * zz - gz * xz) / J; o.sz = (gz * xx - gx * xz) / J; o.vx = vx * e; o.vy = vy * e; o.vz = vz * e; o.fold = Math.min(1, Math.max(0, 1 - (xx * zz - xz * xz))); return o;
  }
  height(x, z, t) {
    const e = this.exposure(x, z), W = this.waves, q = this.q * e; let px = x, pz = z; if (this.hs * e > 0.03) for (let n = 0; n < 3; n++) { let ax = 0, az = 0; for (const w of W) { const s = Math.sin(px * w[0] + pz * w[1] - w[2] * t + w[4]) * w[3]; ax += w[5] * s; az += w[6] * s; } px = x + ax * q; pz = z + az * q; }
    let h = 0; for (const w of W) h += w[3] * Math.cos(px * w[0] + pz * w[1] - w[2] * t + w[4]); return h * e;
  }
  // horizontal velocity of the water at the surface, for whatever drifts in it
  flow(x, z, t, out = [0, 0]) { const o = this.sample(x, z, t, this._o || (this._o = {})); out[0] = o.vx; out[1] = o.vz; return out; }
  share(U) { return Math.min(1, growth(U, this.fetch).hs / growth(this.wind, this.fetch).hs); } // how much of its full height the sea would have in a lighter wind
  hsAt(x, z) { return this.hs * this.exposure(x, z); }
}

// ---- the same thing for shaders. rest is a point of the still sea; the surface point is rest + d.
export const SEA_GLSL = `
uniform float uT, uSeaQ, uSeaLv; uniform vec4 uWv[${NW}]; uniform vec4 uWv2[${NW}]; uniform vec4 uShel[${MAX_SHEL}]; uniform float uShelR[${MAX_SHEL}]; uniform sampler2D uLee; uniform vec4 uFr, uLeeM; uniform vec2 uLeeN;
float openness(vec2 p){ float e = 1e9; for (int i = 0; i < ${MAX_SHEL}; i++) { vec2 a = uShel[i].xy, d = uShel[i].zw - a; e = min(e, distance(p, a + d * clamp(dot(p - a, d) / dot(d, d), 0.0, 1.0)) - uShelR[i]); } return smoothstep(0.0, 70.0, e); }
vec2 toWorld(vec2 p){ return uFr.xy + vec2(p.x * uFr.z - p.y * uFr.w, p.x * uFr.w + p.y * uFr.z); }
float exposure(vec2 p){ if (uLeeM.w < .5) return uSeaLv; vec2 u = (toWorld(p) - uLeeM.xy) / uLeeM.z; return texture2D(uLee, (clamp(u, vec2(0.0), uLeeN - 1.001) + .5) / uLeeN).r * (${CALM} + ${1 - CALM} * openness(p)) * uSeaLv; }
`;
export const shelters = () => sheltered().slice(0, MAX_SHEL);
