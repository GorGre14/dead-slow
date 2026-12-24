// Wind, gusts and tidal stream. The gust noise is one tileable table that the physics and the water shader both read,
// so the dark cat's-paws on the water are the gusts that will hit the boat.
import { KN } from './boats.js';
import { growth } from './sea.js';
import { openness } from './geo.js';

const growthOf = U => growth(U, 20000).hs;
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
  constructor({ from = 0, wind = 5, gust = null, shift = 6, stream = 0, t0 = 0, race = null, veer = 0, veerMax = 60 } = {}) {
    this.from = from; this.mean = wind * KN; this.gustMs = (gust ?? wind * 1.25) * KN;
    this.amp = this.mean > 0.01 ? Math.max(0, this.gustMs / this.mean - 1) : 0;
    this.shift = shift; this.stream = stream * KN; this.t = t0;
    this.adv = [(t0 * 37.7) % GUST_TILE, (t0 * 91.3) % GUST_TILE]; // another t0 is another afternoon: different gusts in different places
    this.race = race; this.from0 = from; this.veer = veer / 60; this.veerMax = veerMax;
  }
  step(dt) {
    this.t += dt; if (this.veer && Math.abs(this.from - this.from0) < this.veerMax) this.from += this.veer * dt;
    if (this.rise) this.blow(dt);
    const d = this.from * Math.PI / 180, s = this.mean * 0.62;
    this.adv[0] += -Math.sin(d) * s * dt; this.adv[1] += Math.cos(d) * s * dt;
  }
  // The wind this round was given is still on its way: light air first, then after some seconds it comes in, and the sea gets up behind it.
  arrive({ wind = 5, after = 40, over = 30 } = {}) { this.rise = { t0: this.t + after, over, a: Math.min(this.mean, wind * KN), b: this.mean, amp: this.amp, k: 0, h: growthOf(this.mean) }; this.blow(0); if (this.sea) this.sea.level = this.rise.target; }
  blow(dt) {
    const r = this.rise, u = Math.min(1, Math.max(0, (this.t - r.t0) / r.over)); r.k = u * u * (3 - 2 * u); this.mean = r.a + (r.b - r.a) * r.k; this.amp = r.amp * (0.4 + 0.6 * Math.min(1, r.k * 3)); this.gustMs = this.mean * (1 + this.amp); r.target = Math.min(1, growthOf(this.mean) / r.h);
    if (this.sea) this.sea.level += (r.target - this.sea.level) * Math.min(1, dt / 22);
  }
  gustAt(x, z) { return sampleGust((x - this.adv[0]) / GUST_TILE, (z - this.adv[1]) / GUST_TILE); }
  dirNow() {
    const t = this.t;
    return this.from + this.shift * (0.6 * Math.sin(t * 0.071 + 1) + 0.4 * Math.sin(t * 0.173 + 2.2));
  }
  // Air velocity vector (the way it blows), world x and z, m/s
  windAt(x, z, out = [0, 0]) {
    const d = this.dirNow() * Math.PI / 180, s = this.mean * Math.max(0.15, 1 + this.amp * this.gustAt(x, z));
    out[0] = -Math.sin(d) * s; out[1] = Math.cos(d) * s; return out;
  }
  // Water velocity vector
  streamAt(x, z, out = [0, 0]) {
    out[0] = out[1] = 0; if (!this.stream) return out; const r = this.race; let k;
    if (r) { k = Math.min(1, Math.max(0, (x - r.x0) / 18), Math.max(0, (r.x1 - x) / 6)) * Math.min(1, Math.max(0, (z - r.z0) / 9)); k = k * k * (3 - 2 * k); } else k = 0.15 + 0.85 * openness(x, z);
    out[1] = this.stream * k; return out;
  }
}
