// Wind, gusts and tidal stream. The gust noise is one tileable table that the physics and the water shader both read,
// so the dark cat's-paws on the water are the gusts that will hit the boat.
import { KN } from './boats.js';
import { openness, mainland, ground } from './geo.js';

const S = (a, b, v) => { v = Math.min(1, Math.max(0, (v - a) / (b - a))); return v * v * (3 - 2 * v); }, D = Math.PI / 180;

export function rng(seed) {
  let a = seed >>> 0;
  return () => { a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}

export const GN = 128, GUST_TILE = 220;
export const gustTable = (() => {
  const r = rng(71), f = new Float32Array(GN * GN), waves = [];
  for (let i = 0; i < 46; i++) {
    const kx = Math.round((r() - 0.5) * 14), ky = Math.round((r() - 0.5) * 14), k = Math.hypot(kx, ky);
    if (k < 1.5) continue;
    waves.push([kx, ky, r() * 6.283, 1 / Math.pow(k, 0.75)]);
  }
  let mx = 0;
  for (let j = 0; j < GN; j++) for (let i = 0; i < GN; i++) {
    let s = 0; for (const [a, b, p, w] of waves) s += w * Math.sin(6.28318 * (a * i + b * j) / GN + p);
    f[j * GN + i] = s; mx = Math.max(mx, Math.abs(s));
  }
  for (let i = 0; i < f.length; i++) { const v = f[i] / mx * 1.5; f[i] = Math.max(-1, Math.min(1, v)); }
  return f;
})();

function sampleGust(u, v) {
  u = (u - Math.floor(u)) * GN; v = (v - Math.floor(v)) * GN;
  const i = Math.floor(u) % GN, j = Math.floor(v) % GN, a = u - Math.floor(u), b = v - Math.floor(v);
  const i1 = (i + 1) % GN, j1 = (j + 1) % GN, f = gustTable;
  return (f[j * GN + i] * (1 - a) + f[j * GN + i1] * a) * (1 - b) + (f[j1 * GN + i] * (1 - a) + f[j1 * GN + i1] * a) * b;
}

export class Env {
  // from: degrees the wind blows from, in the local frame. wind, gust in knots. stream in knots, setting towards local south;
  // race: { x0, x1, z0 } keeps the stream inside a channel, without it the stream runs everywhere but fades in sheltered water. veer: slow turn of the wind, degrees per minute, up to veerMax.
  constructor({ from = 0, wind = 5, gust = null, shift = 6, stream = 0, t0 = 0, race = null, veer = 0, veerMax = 60, coast = null } = {}) {
    this.from = from; this.mean = wind * KN; this.gustMs = (gust ?? wind * 1.25) * KN;
    this.amp = this.mean > 0.01 ? Math.max(0, this.gustMs / this.mean - 1) : 0;
    this.shift = shift; this.stream = stream * KN; this.t = t0;
    this.adv = [(t0 * 37.7) % GUST_TILE, (t0 * 91.3) % GUST_TILE]; // another t0 is another afternoon: different gusts in different places
    this.race = race; this.from0 = from; this.veer = veer / 60; this.veerMax = veerMax;
    this.coast = coast; this.lee = new Map(); this.leeDir = 1e9; this.adv0 = t0; this.cur = [1e9, 0, 0, 0]; // coast: the frame of an open-water round, which adds the lee of the hills and the coastal current
  }
  step(dt) {
    this.t += dt; if (this.veer && Math.abs(this.from - this.from0) < this.veerMax) this.from += this.veer * dt;
    if (this.rise) this.blow(dt);
    const d = this.from * Math.PI / 180, s = this.mean * 0.62;
    this.adv[0] += -Math.sin(d) * s * dt; this.adv[1] += Math.cos(d) * s * dt;
  }
  // The wind this round was given is still on its way: light air first, then after some seconds it comes in, and the sea gets up behind it.
  arrive({ wind = 5, after = 40, over = 30 } = {}) { this.rise = { t0: this.t + after, over, a: Math.min(this.mean, wind * KN), b: this.mean, amp: this.amp, k: 0 }; this.blow(0); if (this.sea) this.sea.level = this.rise.target; }
  blow(dt) {
    const r = this.rise, u = Math.min(1, Math.max(0, (this.t - r.t0) / r.over)); r.k = u * u * (3 - 2 * u); this.mean = r.a + (r.b - r.a) * r.k; this.amp = r.amp * (0.4 + 0.6 * Math.min(1, r.k * 3)); this.gustMs = this.mean * (1 + this.amp); r.target = this.sea ? this.sea.share(this.mean) : 1;
    if (this.sea) this.sea.level += (r.target - this.sea.level) * Math.min(1, dt / 22);
  }
  gustAt(x, z) { return sampleGust((x - this.adv[0]) / GUST_TILE, (z - this.adv[1]) / GUST_TILE); }
  dirNow() {
    const t = this.t;
    return this.from + this.shift * (0.6 * Math.sin(t * 0.071 + 1) + 0.4 * Math.sin(t * 0.173 + 2.2));
  }
  // Air velocity vector (the way it blows), world x and z, m/s
  windAt(x, z, out = [0, 0]) {
    const a = this.dirNow() * D, g = this.gustAt(x, z), sh = this.coast ? this.shade(x, z) : 0, s = this.mean * Math.max(0.15, 1 + this.amp * (1 + sh) * g) * (1 - 0.5 * sh);
    const c = Math.cos(a) * 9, n = Math.sin(a) * 9, d = a + this.shift * D * 0.8 * (this.gustAt(x + c, z + n) - this.gustAt(x - c, z - n)); // a gust fans out as it lands: the wind bends away from its middle on both sides
    out[0] = -Math.sin(d) * s; out[1] = Math.cos(d) * s; return out;
  }
  // 0 in the open, up to 1 close under a hill or a row of houses that stands to windward
  shade(x, z) {
    if (Math.abs(this.from - this.leeDir) > 5) { this.leeDir = this.from; this.lee.clear(); } const G = 40, u = x / G, v = z / G, i = Math.floor(u), j = Math.floor(v), a = u - i, b = v - j;
    return (this.leeNode(i, j) * (1 - a) + this.leeNode(i + 1, j) * a) * (1 - b) + (this.leeNode(i, j + 1) * (1 - a) + this.leeNode(i + 1, j + 1) * a) * b;
  }
  leeNode(i, j) {
    const k = i * 100003 + j; let v = this.lee.get(k); if (v != null) return v; v = 0; const d = this.leeDir * D, sx = Math.sin(d), sz = -Math.cos(d);
    for (const r of [45, 90, 160, 270, 430]) { const p = this.coast.world(i * 40 + sx * r, j * 40 + sz * r); v = Math.max(v, S(0.05, 0.36, ground(p[0], p[1]) / r)); } this.lee.set(k, v); return v;
  }
  // The gulf turns anticlockwise: along this shore the water sets from Piran towards Koper, faster round the capes. The tide adds and takes away, and a strong wind drags the top metre along.
  // Speeds are estimates in the range measured in the gulf, a few tenths of a knot on a quiet day.
  coastal(x, z, out) {
    const c = this.cur; if ((x - c[0]) ** 2 + (z - c[1]) ** 2 > 16) {
      const f = this.coast, [X, Z] = f.world(x, z), q = mainland.at(X, Z), off = Math.max(0, -q.d), nx = q.nx, nz = q.nz, cape = Math.exp(-(((X + 6790) / 420) ** 2 + ((Z - 520) / 420) ** 2)) + 0.6 * Math.exp(-(((X + 2811) / 420) ** 2 + ((Z + 640) / 420) ** 2));
      const flow = (0.36 + 0.24 * Math.sin(this.t / 7100 + this.adv0)) * KN * (1 + 1.3 * cape); let vx = 0.88 * flow, vz = -0.47 * flow;
      const w = (this.from + f.rot + 180 + 15) * D, drift = this.mean * 0.022; vx += Math.sin(w) * drift; vz -= Math.cos(w) * drift;
      const wall = 1 - S(60, 900, off), n = vx * nx + vz * nz, m = Math.hypot(vx, vz), tx = vx - n * nx * wall, tz = vz - n * nz * wall, k = S(4, 90, off) * openness(x, z), l = Math.min(1, m / (Math.hypot(tx, tz) || 1)); // close in it can only run along the shore
      c[0] = x; c[1] = z; c[2] = (tx * f.c + tz * f.s) * k * l; c[3] = (-tx * f.s + tz * f.c) * k * l;
    }
    out[0] += c[2]; out[1] += c[3]; return out;
  }
  // Water velocity vector
  streamAt(x, z, out = [0, 0]) {
    out[0] = out[1] = 0; if (this.coast) this.coastal(x, z, out); if (!this.stream) return out; const r = this.race; let k;
    if (r) { k = Math.min(1, Math.max(0, (x - r.x0) / 18), Math.max(0, (r.x1 - x) / 6)) * Math.min(1, Math.max(0, (z - r.z0) / 9)); k = k * k * (3 - 2 * k); } else k = 0.15 + 0.85 * openness(x, z);
    out[1] += this.stream * k; return out;
  }
}
