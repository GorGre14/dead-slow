// The demonstration skipper. Uses only the controls a player has: lever, wheel, thruster, sheets, anchor and crew.
// Each routine is a generator; the game resumes it on every physics tick.
import { KN } from './boats.js';
import { rng } from './env.js';
import { FENDER } from './physics.js';
const clamp = (v, a, b) => v < a ? a : v > b ? b : v, PI = Math.PI, D = PI / 180;
export const wrap = a => { a %= 2 * PI; return a > PI ? a - 2 * PI : a < -PI ? a + 2 * PI : a; };

// Thinking ahead. A good helmsman knows where she will be in ten seconds. This one tries many ways of using wheel, lever and thruster
// on the same forecast the player can switch on (key P), one or two per tick, and does what comes out best so far. Gusts are dark patches on the water, so it can see them coming; shifts of the wind it cannot.
const KNOT = 2;
class Ahead {
  // obs: obstacles to keep off. want(sim, t): cost of being there, per second. o.T: seconds to look ahead. o.margin: metres of water she likes to have around her
  constructor(p, want, o = {}) {
    this.p = p; this.want = want; this.o = { T: 12, margin: 0.4, lever: 0.7, n: 2, keep: 12, soft: 160, over: 40, ...o }; this.K = Math.ceil(this.o.T / KNOT); const c = p.c; this.R = rng(7);
    this.best = { w: Array(this.K).fill(c.wheel), l: Array(this.K).fill(this.o.sail ? c.sheet : c.lever), q: Array(this.K).fill(0) }; this.J = 1e18; this.t0 = p.sim.time; this.tick = 0; 
    const O = this.pts = p.sim.outline.filter((q, i) => i % 2 === 0 || Math.abs(q[0]) > p.b.loa * 0.46); this.buf = new Float64Array(80);
    this.he = O.map((a, i) => { const b = O[(i + 1) % O.length], ex = b[0] - a[0], ey = b[1] - a[1], l = Math.hypot(ex, ey) || 1; let u = [ey / l, -ex / l]; if (u[0] * a[0] + u[1] * a[1] < 0) u = [-u[0], -u[1]]; return [...u, u[0] * a[0] + u[1] * a[1]]; }).filter((_, i) => Math.hypot(O[(i + 1) % O.length][0] - O[i][0], O[(i + 1) % O.length][1] - O[i][1]) > 0.01); this.scan();
  }
  scan() { const s = this.p.s; this.obs = this.p.g.H.near(s.x, s.z, this.p.b.loa / 2 + 14).filter(o => o.kind !== 'buoy' || o.r); this.scanT = this.p.sim.time; }
  mutate() {
    const R = this.R, B = this.best, c = { w: [...B.w], l: [...B.l], q: [...B.q] }, k = R() * this.K | 0, n = R() < 0.4 ? this.K : k + 1 + (R() * 2 | 0), M = this.o.lever, a = R();
    const w = a < 0.5 ? clamp(B.w[k] + (R() - 0.5) * 0.7, -1, 1) : a < 0.75 ? Math.round(R() * 4 - 2) / 2 : null, l = a > 0.4 ? (R() < 0.5 ? clamp(B.l[k] + (R() - 0.5) * 0.3, -M, M) : [0, 0.1, 0.25, 0.45, M, -0.1, -0.3, -0.5, -M][R() * 9 | 0]) : null;
    for (let i = k; i < Math.min(n, this.K); i++) { if (w != null) c.w[i] = w; if (l != null) c.l[i] = Math.abs(l) < 0.08 ? 0 : l; } if (this.p.b.thruster && R() < 0.4) { const v = [0, 0, 1, -1, 0.5, -0.5][R() * 6 | 0]; for (let i = k; i < Math.min(n, this.K); i++) c.q[i] = v; }
    return c;
  }
  set(P, k) { const c = this.p.c, b = this.p.b; c.wheel = P.w[k]; if (this.o.sail) c.sheet = Math.max(0, P.l[k]); else c.lever = P.l[k]; c.thruster = b.outboard ? (P.l[k] < 0 ? -P.w[k] : P.w[k]) : b.thruster ? P.q[k] : 0; }
  // Clear water around the hull, how fast she closes on whatever is nearest, and the push of the fenders.
  // The gap is the widest one over all edges of both outlines. A corner that slips in between two fenders finds bare hull.
  room(dt) {
    const m = this.p.sim, s = m.s, S = Math.sin(s.h), C = Math.cos(s.h), R = m.R, lim = this.o.margin, P = this.pts, HE = this.he, hl = m.b.loa / 2 + (m.b.rudOver || 0) + lim, hb = m.b.beam / 2 + lim, M = m.b.mass, B = this.buf; let J = 0;
    if (this.k++ % 4 === 0) { this.act.length = 0; for (const o of this.obs) { const dx = o.cx - s.x, dz = o.cz - s.z, r = o.R + R + lim + 0.5; if (dx * dx + dz * dz < r * r) this.act.push(o); } }
    for (const o of this.act) { let d = -9, x = 0, y = 0, nx = 0, nz = 0, corner = false;
      if (o.r != null) { const dx = o.cx - s.x, dz = o.cz - s.z, bx = dx * S - dz * C, by = dx * C + dz * S; for (const e of HE) { const v = e[0] * bx + e[1] * by - e[2] - o.r; if (v > d) { d = v; x = bx; y = by; nx = -(S * e[0] + C * e[1]); nz = -(-C * e[0] + S * e[1]); } } }
      else { const pts = o.pts, n = pts.length; let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9; for (let i = 0; i < n; i++) { const a = pts[i][0] - s.x, c = pts[i][1] - s.z, bx = a * S - c * C, by = a * C + c * S; B[i * 2] = bx; B[i * 2 + 1] = by; if (bx < x0) x0 = bx; if (bx > x1) x1 = bx; if (by < y0) y0 = by; if (by > y1) y1 = by; }
        if (x0 > hl || x1 < -hl || y0 > hb || y1 < -hb) continue;
        for (const e of HE) { let w = 1e9, wi = 0; for (let i = 0; i < n; i++) { const v = e[0] * B[i * 2] + e[1] * B[i * 2 + 1]; if (v < w) { w = v; wi = i; } } w -= e[2]; if (w > d) { d = w; x = B[wi * 2]; y = B[wi * 2 + 1]; nx = -(S * e[0] + C * e[1]); nz = -(-C * e[0] + S * e[1]); corner = true; if (d > lim) break; } }
        if (d < lim) { let ar = 0; for (let i = 0; i < n; i++) { const j = (i + 1) % n; ar += B[i * 2] * B[j * 2 + 1] - B[j * 2] * B[i * 2 + 1]; } const sg = ar > 0 ? 1 : -1;
          for (let i = 0; i < n; i++) { const j = (i + 1) % n, ex = B[j * 2] - B[i * 2], ey = B[j * 2 + 1] - B[i * 2 + 1], l = Math.sqrt(ex * ex + ey * ey); if (l < 1e-5) continue; const ux = ey / l * sg, uy = -ex / l * sg; let w = 1e9, wp = null; for (const p of P) { const v = ux * (p[0] - B[i * 2]) + uy * (p[1] - B[i * 2 + 1]); if (v < w) { w = v; wp = p; } } if (w > d) { d = w; x = wp[0]; y = wp[1]; nx = S * ux + C * uy; nz = -C * ux + S * uy; corner = false; if (d > lim) break; } } } }
      if (d < lim) { const v = m.velAt(x, y), vn = -(v[0] * nx + v[1] * nz), vc = Math.max(0, vn - 0.04), e = lim - d; let bare = d < 0.02; if (corner && d < 0.15) { bare = true; for (const f of m.fenders) if (Math.abs(f.x - x) < 0.32 && Math.abs(f.y - y) < 0.5) { bare = false; break; } }
        J += e * e * this.o.keep + (d < 0.3 ? vc * vc * this.o.soft : vc * vc * 6) + (bare ? 40 + 600 * vc * vc - 60 * Math.min(0, d) : 0);
        const f = bare ? Math.max(0, -d * M * 20 + vn * M * 3) * (d < 0 ? 1 : 0) : d < FENDER ? Math.max(0, (FENDER - d) * M * 5.4 + vn * M * 1.5) : 0; if (f) m.push(f * nx, f * nz, x, y); } }
    this.Jr += J * dt;
  }
  cost(P) {
    const p = this.p, m = p.sim, s = m.s, c = p.c, keep = { ...s }, k0 = { ...c }, F = { ...m.F }, time = m.time, ev = m.events, dt = 0.1, t1 = this.o.T; let J = 0, last = this.J || 1e18; m.light = true; m.events = []; this.Jr = 0; this.k = 0; this.act ||= []; m.touch = dt => this.room(dt); const A = m.env.adv, a0 = A[0], a1 = A[1], wd = m.env.from * D, ws = m.env.mean * 0.62 * dt, ax = -Math.sin(wd) * ws, az = Math.cos(wd) * ws;
    const off = time - this.t0; let g = s.gear, pw = c.wheel; for (let i = 0; i < this.K; i++) { J += 0.12 * Math.abs(P.w[i] - pw) + 0.05 * Math.abs(P.w[i]) + 0.25 * Math.abs(P.l[i]); pw = P.w[i]; const h = P.l[i] ? Math.sign(P.l[i]) : 0; if (h !== g && !this.o.sail) { J += 0.5; g = h; } }
    for (let i = 0, n = Math.round(t1 / dt); i < n; i++) { this.set(P, Math.min(this.K - 1, (off + i * dt) / KNOT | 0)); A[0] += ax; A[1] += az; m.step(dt); if (i % 4 === 3) { J += this.want(s, m, i * dt) * (i > n - 5 ? 4 : 1) * 0.4; if (J + this.Jr > last * 1.02 + 0.5) { J = 1e17; break; } } }
    J += this.Jr; A[0] = a0; A[1] = a1; Object.assign(s, keep); Object.assign(c, k0); m.F = F; m.time = time; m.events = ev; m.light = false; m.touch = null; return J;
  }
  step() {
    const B = this.best, m = this.p.sim; while (m.time - this.t0 >= KNOT) { this.t0 += KNOT; for (const k of ['w', 'l', 'q']) { B[k].shift(); B[k].push(B[k].at(-1)); } }
    if (m.time - this.scanT > 2) this.scan(); if (this.tick++ % 24 === 0) { this.J = 1e18; this.J = this.cost(B); }
    for (let i = 0; i < this.o.n; i++) { const c = this.mutate(), J = this.cost(c); if (J < this.J) { this.J = J; this.best = c; } } this.set(this.best, 0);
  }
}

export class Pilot {
  constructor(round) { this.g = round; this.sim = round.sim; this.c = round.sim.ctl; this.crew = round.crew; this.b = round.b; this.o = round.o; this.say = ''; this.it = this[round.sc.id] ? this[round.sc.id]() : null; this.gearHold = 0; this.done = !this.it; this.i = 0; }
  step() { if (this.done) return; const r = this.it.next(); if (r.done) this.done = true; this.gearHold -= 1 / 120; }
  get s() { return this.sim.s; }

  // ---- building blocks
  ob(k) { if (this.b.outboard) this.c.thruster = k; } // swing the outboard
  speed(want) { // hold a speed over the ground, m/s
    const e = want - this.s.u; let l = this.c.lever; const k = this.b.outboard ? 0.95 : 0.7;
    if (this.gearHold <= 0) {
      const cur = Math.sign(l); let g = cur;
      if (e > 0.12) g = 1; else if (e < -0.16) g = -1; else if (cur > 0 && e < -0.03) g = 0; else if (cur < 0 && e > 0.03) g = 0;
      if (g !== cur) this.gearHold = 0.9; l = g;
    }
    this.c.lever = l === 0 ? 0 : Math.sign(l) * (0.1 + clamp(Math.abs(e) * k, 0, 0.75)); if (Math.sign(l) !== Math.sign(e)) this.c.lever = Math.sign(l) * 0.1;
  }
  head(h, kp = 2.4, kd = 3) { // steer a heading; works ahead and astern
    const e = wrap(h - this.s.h), w = clamp(kp * e - kd * this.s.r, -1, 1), u = this.s.stw ?? this.s.u;
    this.c.wheel = u < -0.12 ? -w : w; if (this.b.outboard) this.c.thruster = this.s.gear < 0 ? -w : w; if (this.b.thruster) this.c.thruster = Math.abs(e) > 0.09 && Math.abs(u) < 0.9 ? clamp(4 * e - 5 * this.s.r, -1, 1) : 0;
  }
  // follow a straight track through (x, z) on bearing h. rev: stern first, h is still the way the bow points
  track(x, z, h, look = 7, rev = false) {
    const S = Math.sin(h), C = Math.cos(h), e = (this.s.x - x) * C + (this.s.z - z) * S; // to starboard of the track
    const vx = this.s.u * Math.sin(this.s.h) + this.s.v * Math.cos(this.s.h), vz = -this.s.u * Math.cos(this.s.h) + this.s.v * Math.sin(this.s.h);
    const ve = vx * C + vz * S, va = Math.abs(this.s.u); let corr = Math.atan(e / look) * 1.0;
    const drift = va > 0.25 ? Math.atan2(ve, va) + (rev ? -1 : 1) * -wrap(this.s.h - h) : 0; // crab angle needed
    corr = clamp(corr + drift, -0.6, 0.6); this.head(rev ? h + corr : h - corr); return e;
  }
  along(x, z, h) { return (this.s.x - x) * Math.sin(h) - (this.s.z - z) * Math.cos(h); } // metres past the point
  *wait(t) { for (let i = 0; i < t * 120; i++) yield; }
  *until(f, max = 60, act = null) { for (let i = 0; i < max * 120; i++) { if (f()) return true; if (act) act(); yield; } return false; }
  *line(id, max = 15, act = null) { for (let i = 0; i < max * 120; i++) { if (this.crew.line(id)) return true; if (!this.crew.job && i % 12 === 0) this.crew.request(id); if (act) act(); yield; } return !!this.crew.line(id); }
  haul(id, on = 1) { this.crew.haul(id, on); }
  *snug(ids, t = 8) { for (const id of ids) this.haul(id, 1); yield* this.wait(t); for (const id of ids) this.haul(id, 0); }
  stop() { this.c.lever = 0; this.c.wheel = 0; this.c.thruster = 0; }
  // Which end hangs out? > 0 the stern, < 0 the bow, metres
  skew() { const g = this.o.goal, l = this.sim.lines[0]; if (g.type !== 'berth' || !l) return 0; return -Math.sign(this.sim.toBody(...l.shore)[1]) * -Math.sin(wrap(this.s.h - g.h * D)) * this.b.loa; }
  *finish(ids) {
    this.say = 'Hauling in and making fast.'; this.stop();
    for (let k = 0; k < 5; k++) {
      const q = this.skew(), wait = Math.abs(q) > (k ? 0.13 * this.b.loa : 0.7) ? ids.filter(id => (id === 'stern') !== q > 0) : []; // the end that hangs out comes in first
      if (wait.length) { this.say = `${k ? 'Easing the' : 'Holding the'} ${q > 0 ? 'bow' : 'stern'} line so the ${q > 0 ? 'stern' : 'bow'} can come in.`; if (k) { for (const id of wait) this.haul(id, -1); yield* this.wait(Math.min(1.6, Math.abs(q) * 0.7)); } for (const id of wait) this.haul(id, 0); }
      for (const id of ids) if (!wait.includes(id)) this.crew.tighten(id, this.b.mass * (0.25 + k * 0.08)); if (yield* this.until(() => wait.length && q > 0 !== this.skew() > 0, k || !wait.length ? 14 : 7)) for (const id of ids) this.haul(id, 0); // parallel: enough
    }
  }

  // ---- alongside landing: approach at an angle, swing parallel, stop
  *alongside({ x, z, h, side, ang, v0, v1, turnAt, first = 'bow', second = 'stern', stopAt = 0.4 }) {
    const a = h + side * ang * D; // approach bearing converges on the berth
    const tgt = [x - Math.sin(h) * turnAt * 0.0, z];
    this.say = `Approaching at ${Math.round(ang)} degrees, ${(v0 / KN).toFixed(1)} knots.`;
    yield* this.until(() => this.along(tgt[0], tgt[1], a) > -turnAt * 2.2, 90, () => { this.track(tgt[0], tgt[1], a); this.speed(v0); });
    this.say = 'Slowing down. Letting her coast.';
    yield* this.until(() => this.along(tgt[0], tgt[1], a) > -turnAt, 60, () => { this.track(tgt[0], tgt[1], a, 5); this.speed(v1); });
    this.say = 'Swinging parallel, then a touch astern.';
    yield* this.until(() => Math.abs(wrap(this.s.h - h)) < 5 * D || this.along(x, z, h) > 1, 12, () => { this.head(h, 3.5, 1.6); this.speed(v1 * 0.9); });
    yield* this.until(() => Math.abs(this.s.u) < 0.1, 12, () => { this.head(h, 2.5, 2.5); this.speed(0); if (!this.crew.job && !this.crew.line(first) && this.sim.sog < 0.9) this.crew.request(first); });
    this.say = 'Lines ashore.'; this.stop();
  }

  // ---- scenarios
  *first() {
    const g = this.o.goal, Q = globalThis.TUNE || {}; this.say = 'Coming in at a narrow angle, slowly, fenders out.';
    yield* this.dock(g, ['bow', 'stern'], { vmax: 0.85, brake: 0.1, margin: 0.3, soft: 400, keep: 6, max: 150, ...Q }); yield* this.finish(['bow', 'stern']);
  }
  // Bring her to rest at a berth, thinking ahead all the way in. ids: lines to pass as soon as they reach
  berthing(g, { vmax = 0.9, brake = 0.13, creep = 0.16, wh = 1, up = 0, pull = 1.5, ...o } = {}) {
    const h = g.h * D, S = Math.sin(h), C = Math.cos(h), L = this.b.loa;
    return new Ahead(this, s => { const dx = s.x - g.x, dz = s.z - g.z, lon = dx * S - dz * C, lat = dx * C + dz * S - up * clamp(-lon / L - 0.1, 0, 1), q = wrap(s.h - h), p = Math.hypot(lon, 1.5 * lat), V = Math.hypot(s.u, s.v), over = Math.max(0, V - Math.min(vmax, creep + brake * p)), near = Math.exp(-p / (L * 0.6)); return p * p / (p + pull) + wh * q * q * (0.6 + 7 * near) + (o.over || 40) * over * over + near * s.r * s.r * 8; }, o);
  }
  *dock(g, ids, o = {}) {
    const A = this.berthing(g, o), h = g.h * D; let k = 0, on = 0;
    for (let i = 0; i < (o.max || 90) * 120; i++) {
      A.step(); if (o.each) o.each(); const id = ids[k]; if (id) { if (this.crew.line(id)) { k++; continue; } const lon = (this.s.x - g.x) * Math.sin(h) - (this.s.z - g.z) * Math.cos(h); if (!this.crew.job && i % 12 === 0 && Math.abs(lon) < (o.reach || 3) && this.sim.sog < (o.vline || 0.6)) { if (this.crew.request(id) === 'ok') this.say = `${this.crew.def(id).name} ashore.`; } } else if ((on += 1 / 120) > (o.settle ?? 8) || (this.sim.sog < 0.12 && Math.abs(wrap(this.s.h - h)) < 0.12)) return true; // lines on: bring her to rest before anybody hauls
      yield;
    }
    return false;
  }
  // Get her to a pose or a point with room around her: h null means any heading will do. Ends within r metres (and dh radians) or when the round is over
  *place(x, z, h, { r = 2.5, dh = 0.35, vmax = 1.1, max = 90, each = null, ...o } = {}) {
    const A = new Ahead(this, s => { const p = Math.hypot(s.x - x, s.z - z), q = h == null ? 0 : wrap(s.h - h), V = Math.hypot(s.u, s.v), over = Math.max(0, V - Math.min(vmax, 0.35 + 0.16 * p)); return p * p / (p + 1.5) + q * q * (0.8 + 5 * Math.exp(-p / this.b.loa)) + 40 * over * over; }, o);
    return yield* this.until(() => this.g.done || Math.hypot(this.s.x - x, this.s.z - z) < r && (h == null || Math.abs(wrap(this.s.h - h)) < dh), max, () => { A.step(); if (each) each(); });
  }
  get turn() { return { galeb: 28, maestral: 24, burin: 18 }[this.b.id] || 13.5; } // metres she needs to turn round at low speed
  *finger() { yield* this.bowIn(); }
  *bora() { yield* this.bowIn(); }
  *bowIn(Q = globalThis.TUNE || {}) {
    const g = this.o.goal, L = this.b.loa, zf = this.s.z, bora = this.g.sc.id === 'bora', slow = this.turn > 26; // slow to answer: turn early and with full power
    this.say = 'Down the fairway, keeping to the south side.';
    yield* this.until(() => this.s.x < g.x + Math.max(L * (Q.lead ?? 1.5), this.turn * (Q.lt ?? (bora && slow ? 1 : 0.75))), 120, () => { this.track(0, zf, 270 * D); this.speed(Q.v0 ?? (bora ? 1.3 : 0.95)); });
    this.say = bora ? 'Turning in, with the speed on until the bow is between the boats.' : 'Turning in. She pivots around the keel.';
    const o = { vmax: Q.vmax ?? (bora ? 1.4 : 0.95), brake: Q.brake, wh: Q.wh, margin: Q.margin ?? 0.4, soft: Q.soft ?? (bora ? 800 : 600), over: Q.over ?? 40, keep: Q.keep ?? 30, T: Q.T ?? (bora && slow ? 20 : 12), n: Q.n ?? 2, lever: Q.lever ?? (bora && slow ? 1 : 0.7), creep: Q.creep, up: Q.up ?? (bora ? slow ? 2 : 0.5 : 0) };
    for (let go = 0; go < 4; go++) { // hooked on the end of the finger or blown past: back out into the lane and try again
      if (yield* this.dock(g, ['bow', 'stern'], { ...o, max: go < 3 ? 38 : 90 }) || this.sim.lines.length) break;
      this.say = 'Not this time. Out again, and round for another go.'; yield* this.place(g.x + 4, zf + 1, null, { r: 4, vmax: 1.2, max: 40, lever: 1, soft: 600, keep: 20 }); yield* this.place(g.x + L * 1.4, zf + 0.5, 290 * D, { r: 3.5, dh: 0.6, vmax: 1.3, max: 60, lever: 1, T: 14, soft: 600, keep: 20 }); this.say = 'And in, with a bit more speed.';
    }
    yield* this.finish(['bow', 'stern']);
  }
  *backout() {
    const g = this.o.goal, Q = globalThis.TUNE || {}, L = this.b.loa, x0 = this.s.x, z0 = this.o.start.z; this.say = 'Lines off.'; yield* this.wait(1.5); this.crew.letGoAll(); yield* this.wait(0.3);
    const o = { margin: Q.margin ?? 0.5, keep: Q.keep ?? 30, soft: Q.soft ?? 600 }, T = this.turn; this.say = 'Straight into astern, with enough power to get steerage.'; yield* this.place(x0, z0 + L * (Q.a ?? 0.95), 0.1, { r: L * 0.3, vmax: 1, ...o });
    this.say = 'Bow is clear. Stern to the west.'; yield* this.place(x0 - T * (Q.b ?? 0.25), g.z, (Q.h ?? 50) * D, { r: 3, dh: 0.3, max: 40, ...o });
    this.say = 'Now ahead, helm over to starboard.'; yield* this.place(x0 + T * (Q.c ?? 0.7), g.z, 90 * D, { r: 4, dh: 0.4, max: 120, ...o });
    this.say = 'Out along the fairway.'; yield* this.until(() => this.g.done, 90, () => { this.track(0, g.z, 90 * D); this.speed(1.1); });
  }
  *blownoff() {
    const g = this.o.goal, Q = globalThis.TUNE || {}, L = this.b.loa; this.say = 'Steep and with some way on, aiming the bow at the bollard.';
    yield* this.until(() => this.s.z < g.z + L * (Q.t ?? 2), 90, () => { this.track(g.x - 0.5, g.z + L * 0.1, 48 * D, 6); this.speed(Q.v0 ?? 1.15); });
    this.say = 'Carrying speed for as long as possible, then the stern in.'; yield* this.dock(g, ['mid', 'bow', 'stern'], { vmax: Q.vmax ?? 1.15, brake: Q.brake ?? 0.2, creep: Q.creep ?? 0.15, reach: 5, vline: 0.9, soft: Q.soft ?? 160, keep: Q.keep ?? 6, margin: 0.3, ...Q });
    yield* this.finish(['mid', 'bow', 'stern']);
  }
  *gap() {
    const g = this.o.goal, off = this.b.beam * 2.1; this.say = 'Along the quay, two beams off.';
    yield* this.until(() => this.s.x < g.x + 2.5, 90, () => { this.track(0, g.z + off, 270 * D, 9); this.speed(clamp((this.s.x - g.x) * 0.09, 0.3, 0.85)); });
    this.say = 'Stop level with the gap and let the wind do the work.';
    yield* this.until(() => this.s.z < g.z + 0.5, 60, () => { const e = wrap(270 * D - this.s.h); this.speed(clamp((this.s.x - g.x) * 0.22, -0.25, 0.25)); this.head(270 * D, 4, 4);  });
    this.stop(); this.say = 'Alongside. Lines on.'; yield* this.line('bow'); yield* this.line('stern'); yield* this.finish(['bow', 'stern']);
  }
  *sternto() {
    const g = this.o.goal, L = this.b.loa, Q = globalThis.TUNE || {}, o = { margin: Q.margin ?? 0.4, keep: Q.keep ?? 30, soft: Q.soft ?? 600 }; this.say = 'Past the berth, then swing the stern towards it.';
    yield* this.until(() => this.s.x < g.x + this.turn * 0.6, 90, () => { this.track(0, this.o.start.z, 270 * D); this.speed(0.95); });
    yield* this.place(g.x + (Q.sx ?? (this.b.walk > 0.25 ? -5 : -0.8)), g.z + L * (Q.a ?? (this.b.walk > 0.25 ? 2.6 : 2)), 180 * D, { r: 3, dh: 0.35, vmax: 0.9, T: 14, ...o });
    this.say = 'Stern first now. Building steerage way.'; yield* this.dock(g, ['sternS', 'sternP'], { vmax: 1, brake: 0.14, pull: 0.6, reach: 1.6, vline: 0.6, settle: 1, ...o });
    this.say = 'Lazy line to the bow.'; this.stop(); yield* this.line('lazy', 20); this.haul('lazy', 1); yield* this.wait(12); this.haul('lazy', 0); yield* this.wait(6);
  }
  *anchor() {
    const g = this.o.goal, Q = globalThis.TUNE || {}, o = { margin: Q.margin ?? 0.4, keep: Q.keep ?? 30, soft: Q.soft ?? 600 }; if (this.b.walk > 0.25) { this.say = 'She walks to port in astern, so the line-up starts well to the other side.'; yield* this.place(g.x + (Q.sx ?? -4), this.s.z + (Q.sz ?? 8), (Q.h ?? 160) * D, { r: 2, dh: 0.25, vmax: 0.8, T: 16, ...o }); }
    this.say = 'Lined up. Letting go the anchor.'; yield* this.until(() => Math.abs(this.s.u) < 0.2, 10, () => { this.head(180 * D); this.speed(0); }); this.sim.dropAnchor(); yield* this.wait(3.5);
    this.say = 'Chain running. Astern towards the berth.'; let braked = false;
    yield* this.dock(g, ['sternP', 'sternS'], { vmax: 1, brake: 0.14, pull: 0.6, reach: 1.6, vline: 0.6, settle: 3, each: () => { if (!braked && (this.s.z < g.z + 0.15 || this.crew.line('sternP'))) { braked = true; this.sim.anchor.mode = 'brake'; this.say = 'Brake on. Stern lines.'; } }, ...o });
    this.stop(); this.sim.anchor.mode = 'brake'; this.say = 'Heaving in chain to hold the bow off.'; this.sim.anchor.haul = 1; yield* this.until(() => this.sim.anchor.tension > this.b.mass * 0.5, 40); this.sim.anchor.haul = 0; yield* this.wait(4);
    const lat = () => g.x - this.s.x, w = lat() > 0 ? 'sternP' : 'sternS', l = lat() > 0 ? 'sternS' : 'sternP'; // blown to one side of the berth: work the stern across on the lines
    for (let k = 0; k < 6 && !this.g.done && Math.abs(lat()) > 0.7; k++) { this.say = 'Working the stern across with the windward line.'; this.haul(l, -1); this.haul(w, 1); yield* this.until(() => Math.abs(lat()) < 0.4, 5); this.haul(l, 0); this.haul(w, 0); yield* this.wait(5); }
  }
  *ferry() {
    const g = this.o.goal; this.say = 'Stemming the stream, standing still over the ground.';
    yield* this.until(() => this.s.z < g.z + 0.8, 120, () => { this.track(112, 0, 0, 9); this.speed(clamp((this.s.z - g.z) * 0.12, 0, 0.7)); });
    this.say = 'Bow a few degrees towards the pontoon. The stream pushes her across.';
    yield* this.until(() => this.s.x > g.x - 0.35, 120, () => { const d = g.x - this.s.x; this.head(clamp(d * 0.06, 0.03, 0.3), 3.5, 3); this.speed(clamp((this.s.z - g.z) * 0.3, -0.3, 0.3)); });
    const hold = () => { this.head(0.02, 3, 3); this.speed(clamp((this.s.z - g.z) * 0.35, -0.3, 0.3)); }; this.say = 'Upstream line first, engine still holding her.'; yield* this.line('bow', 20, hold); this.haul('bow', 1); yield* this.line('stern', 20, hold); yield* this.finish(['bow', 'stern']);
  }
  *pinned() {
    this.say = 'Everything off except the bow spring.'; yield* this.wait(1); for (const id of ['stern', 'sspring', 'bow']) this.crew.letGo(id);
    this.say = 'Helm to the quay, ahead against the spring. Watch the stern lift off.';
    yield* this.until(() => wrap(90 * D - this.s.h) > 48 * D, 60, () => { this.c.wheel = -1; this.ob(-1); const l = this.crew.line('bspring'); this.c.lever = l && l.tension > 1700 ? 0.3 : 0.62; });
    this.say = 'Neutral, spring off, and hard astern.'; this.c.lever = 0; this.c.wheel = 0; this.ob(0); this.crew.letGoAll();
    const G = this.o.goal, S = this.o.start; yield* this.until(() => this.s.z > S.z + this.b.loa * 1.1 || this.g.done, 60, () => { this.head(42 * D, 2.5, 2); this.c.lever = -0.95; });
    this.say = 'Room enough. Under control, and away from the quay.'; yield* this.place(G.x, G.z, null, { r: 3, vmax: 1.4, T: 14 });
  }
  // ---- under sail
  sailTo(x, z) { const b = Math.atan2(x - this.s.x, -(z - this.s.z)); const lee = Math.atan2(this.s.v, Math.max(0.5, this.s.u)); this.head(b - lee, 2.6, 3); return Math.hypot(x - this.s.x, z - this.s.z); }
  sheetFor(v) { const e = v - this.s.u; this.c.sheet = clamp((this.c.sheet || 0.5) + clamp(e, -0.5, 0.5) * 0.012, 0.05, 0.85); }
  *buoy() {
    const g = this.o.goal, Q = globalThis.TUNE || {}, w = () => this.sim.env.dirNow() * D, x0 = this.o.start.x, z0 = this.o.start.z;
    for (let go = 0; go < 4 && !this.crew.line('buoy'); go++) {
      const d = Q.d ?? 11 + (this.b.loa - 8) * 0.6; let px, pz; this.g.autoTrim = false; this.c.mainUp = this.c.jibOut = true; const aim = () => { px = g.x - Math.sin(w()) * d + (Q.ox ?? this.turn * 0.45); pz = g.z + Math.cos(w()) * d; }; aim(); this.say = go ? 'And again, close reaching to a point downwind of it.' : 'Sailing to a point downwind of the buoy.';
      yield* this.until(() => Math.hypot(this.s.x - px, this.s.z - pz) < 1.6 || this.s.x < px, 120, () => { aim(); this.sailTo(px, pz); this.sheetFor(Q.v ?? 1.2); });
      this.say = 'Head to wind. Sheets off.'; this.c.sheet = 0; this.c.jibOut = false; let slow = 0;
      yield* this.until(() => this.crew.line('buoy') || (slow += this.s.u < 0.08 && !this.crew.job ? 1 / 120 : 0) > 2.5, 60, () => { this.sailTo(g.x, g.z - 1.5); const far = Math.hypot(this.s.x - g.x, this.s.z - g.z) - this.b.loa / 2; this.c.sheet = this.s.u < Math.min(0.9, 0.35 + 0.07 * far) ? 0.6 : 0; if (!this.crew.job) this.crew.request('buoy'); });
      if (this.crew.line('buoy')) break;
      this.say = 'Short of it. Bearing away for another go.'; this.c.jibOut = true; this.g.autoTrim = true; yield* this.sailLeg(x0 - 2, z0 - 6, 6);
      this.say = 'Turning back towards it.'; yield* this.until(() => Math.abs(wrap(this.s.h - Math.atan2(g.x - this.s.x, this.s.z - g.z - 10))) < 25 * D, 40, () => { this.c.wheel = 1; });
    }
    if (this.crew.line('buoy')) { this.say = 'Got it. Sails down.'; this.c.mainUp = false; this.c.jibOut = false; this.c.wheel = 0; } yield* this.wait(20);
  }
  // Sail to a point, tacking when it lies too close to the wind. Yields until within r.
  *sailLeg(x, z, r, { near = 44, wide = 60, say = '' } = {}) {
    let tack = 0; const T = 400 + Math.hypot(x - this.s.x, z - this.s.z) / 1.2;
    for (let i = 0; i < T * 120; i++) {
      const dx = x - this.s.x, dz = z - this.s.z, d = Math.hypot(dx, dz); if (d < r) return true;
      const wd = this.sim.env.dirNow() * D, brg = Math.atan2(dx, -dz), rel = wrap(brg - wd); // bearing of the target off the wind
      let h;
      if (Math.abs(rel) < near * D) {
        if (!tack) tack = wrap(this.s.h - wd) >= 0 ? 1 : -1; // keep the tack she is on
        const cross = wrap(brg - (wd + tack * near * D)) * tack; // how far past the other layline
        if (rel * tack < 0 && Math.abs(rel) > (near - 5) * D || (this.lim && this.lim(tack))) { if (!this.tackT || this.tackT < this.sim.time - 9) { tack = -tack; this.tackT = this.sim.time; this.say = 'Tacking.'; } }
        h = wd + tack * (near + clamp((1.9 - this.s.u) * 13, 0, 13)) * D; if (this.sim.time - (this.tackT || -9) > 5) this.say = 'Beating to windward, close-hauled.';
      } else { tack = 0; h = brg; if (say) this.say = say; }
      const lee = Math.atan2(this.s.v, Math.max(0.8, this.s.u)); this.head(h - (tack ? 0 : lee), 2.2, 2.6); this.c.lever = 0; yield;
    }
    return false;
  }
  // steer by engine through a list of points, slowing for the last one
  *motor(pts, v = 1.6, r = 7) { for (const [x, z, k = 1] of pts) yield* this.until(() => Math.hypot(this.s.x - x, this.s.z - z) < r || this.g.done, 240, () => { this.head(Math.atan2(x - this.s.x, -(z - this.s.z)) - Math.atan2(this.s.v, Math.max(0.6, this.s.u)) * 0.7, 2.4, 3); this.speed(v * k); }); }
  *hoist(h, v = 1.4) { this.say = 'Main up, jib out, engine off the hook.'; this.c.mainUp = true; this.c.jibOut = true; yield* this.until(() => this.s.main > 0.95 && this.s.jib > 0.95, 14, () => { this.head(h); this.speed(v); }); this.stop(); this.g.autoTrim = true; yield* this.wait(1); }
  *daysail() {
    const L = (x, z) => this.g.H.L(x, z), w = this.g.H.marks[0], m = this.g.H.marks[1], hw = this.sim.env.from * D;
    this.say = 'Engine running, lines off.'; yield* this.wait(1.5); this.crew.letGoAll();
    this.say = 'Ahead, and off the pontoon as she gathers way.'; yield* this.until(() => this.s.z < this.o.start.z - 9, 30, () => { this.head(9 * D, 2, 2); this.speed(1.0); });
    this.say = 'North between the pier ends.'; yield* this.motor([[-16, 6], [-13, -44]], 1.5);
    this.say = 'East along the inside of the breakwater.'; yield* this.motor([[22, -78], L(262, -112), L(312, -140)], 1.9);
    this.say = 'Round the green light and out.'; yield* this.motor([L(330, -178), L(300, -213, 1), L(232, -205), L(172, -186)], 1.9, 9); this.say = 'Between the buoys.'; yield* this.motor([L(134, -179), L(70, -196)], 2.2, 9);
    yield* this.hoist(hw - 50 * D); const a = Math.atan2(w.x - this.s.x, -(w.z - this.s.z));
    yield* this.sailLeg(w.x + 12, w.z - 9, 9); this.say = 'White mark to port, bearing away.'; yield* this.sailLeg(w.x - 10, w.z - 13, 9);
    yield* this.sailLeg(m.x - 6, m.z - 14, 10, { say: 'Reaching across to the red mark.' }); yield* this.sailLeg(m.x - 13, m.z + 4, 9, { say: 'Round the red mark, and gybe.' }); yield* this.sailLeg(m.x + 6, m.z + 16, 10, {});
    const g = L(100, -186); yield* this.sailLeg(g[0], g[1], 12, { say: 'Running home.' }); yield* this.sailLeg(...L(150, -180), 12, {});
    this.say = 'Engine on, sails down.'; this.c.mainUp = false; this.c.jibOut = false; yield* this.motor([L(172, -186), L(232, -205), L(300, -213), L(332, -178)], 1.8, 9); this.say = 'Inside, slowly.'; yield* this.motor([L(312, -140), L(262, -112)], 1.4, 5); yield* this.until(() => this.g.done, 40, () => { this.head(270 * D); this.speed(0.6); });
  }
  *cans() {
    this.say = 'Hard on the wind.'; this.g.autoTrim = true; yield* this.sailLeg(-112, 458, 8, { near: 43 }); yield* this.sailLeg(-150, 464, 9, { near: 43 }); yield* this.sailLeg(-168, 436, 10, { say: 'Bearing away round the windward mark.' });
    yield* this.sailLeg(-72, 238, 9, { say: 'Down to the wing mark.' }); yield* this.sailLeg(-44, 244, 8, { say: 'Gybing round the mark.' }); yield* this.sailLeg(116, 300, 8, { say: 'Last leg. Straight for the line.' }); yield* this.sailLeg(150, 300, 8, {});
  }
  *dead() {
    const g = this.o.goal, Q = globalThis.TUNE || {}, ax = g.x + (Q.ax ?? 11), az = g.z + (Q.az ?? 15); this.say = 'Close reach to a point just off the south end.';
    yield* this.until(() => Math.hypot(this.s.x - ax, this.s.z - az) < 2.5 || this.s.x < ax, 90, () => { const d = this.sailTo(ax, az); this.sheetFor(clamp(d * 0.09, 1.2, 1.9)); });
    this.say = 'Jib away. Playing the main sheet to bring her alongside.'; this.c.jibOut = false;
    yield* this.dock(g, ['bow', 'stern'], { sail: true, lever: 1, vmax: 1.2, brake: 0.12, margin: 0.3, keep: 6, soft: 300, reach: 4, vline: 0.8, each: () => { if (this.crew.line('bow')) { this.c.mainUp = false; } }, ...Q });
    this.say = 'Lines on, main down.'; this.c.mainUp = false; this.c.sheet = 0; yield* this.finish(['bow', 'stern']);
  }
  *raft() {
    const g = this.o.goal, L = this.b.loa; this.say = 'Past the raft, two lengths off.'; const Q = globalThis.TUNE || {};
    yield* this.until(() => this.s.x < g.x - (Q.back ?? 25), 90, () => { this.track(0, Q.z ?? Math.max(-42, g.z + this.turn + 4), 270 * D); this.speed(1.0); });
    this.say = 'Turning to starboard, towards the pier.'; yield* this.until(() => Math.abs(wrap(this.s.h - 80 * D)) < 25 * D, 40, () => { this.c.wheel = 1; this.ob(1); if (this.b.thruster) this.c.thruster = 1; this.c.lever = this.s.u > 1 ? 0.12 : 0.3; });
    this.ob(0); this.say = 'Coming in at a narrow angle, the wind is the brake.'; yield* this.dock(g, ['bow', 'stern'], { vmax: 0.8, margin: 0.3, soft: 300, keep: 6, ...Q }); yield* this.finish(['bow', 'stern']);
  }
  *lunch() {
    const w = () => this.sim.env.dirNow() * D; this.say = 'In between the anchored boats, engine only.'; yield* this.motor([[36, 30]], 1.5); yield* this.motor([[24, -34]], 1.0, 4);
    this.say = 'Head to wind and stop.'; yield* this.until(() => this.s.u < 0.12, 25, () => { this.head(w()); this.speed(0); }); this.stop(); this.sim.dropAnchor(); this.say = `Anchor away in ${this.sim.anchor.depth.toFixed(0)} metres.`; yield* this.wait(4);
    this.say = 'Back slowly while the chain runs.'; yield* this.until(() => this.sim.anchor.out > (this.sim.anchor.depth + 1.3) * 4.6, 90, () => { this.head(w()); this.speed(-0.55); });
    this.sim.anchor.mode = 'brake'; this.say = 'Brake on, digging it in.'; yield* this.until(() => (this.sim.anchor.peak || 0) > this.b.mass * 0.36, 40, () => { this.head(w()); this.c.lever = Math.max(-1, this.c.lever - 0.05 / 120 - (this.c.lever > -0.4 ? 0.4 : 0)); }); this.stop(); this.say = 'Holding. Lunch.'; yield* this.until(() => this.g.done, 200);
  }
  *coasthop() {
    const L = (x, z) => this.g.H.L(x, z); this.g.autoTrim = true; this.say = 'Broad reach along the coast.';
    yield* this.sailLeg(...L(-2650, -950), 40, { say: 'Broad reach along the coast, Strunjan ahead.' }); yield* this.sailLeg(...L(-3400, -900), 40, { say: 'Past Cape Ronek. The cliffs are to port.' }); yield* this.sailLeg(...L(-6500, 190), 40, { say: 'Running down to Punta.' });
    yield* this.sailLeg(...L(-6990, 480), 25, { say: 'Wide of the lighthouse.' }); yield* this.sailLeg(...L(-6850, 760), 20, { say: 'Hardening up round the point.' }); yield* this.sailLeg(...L(-6640, 985), 20, { say: 'Reaching in towards the harbour.' });
    this.say = 'Engine on, sails down.'; this.c.mainUp = this.c.jibOut = false; const rot = this.g.rot; yield* this.until(() => this.s.main < 0.05 && this.s.jib < 0.05, 12, () => { this.head(-rot * D + 130 * D); this.speed(1.0); });
    this.say = 'Between the mole and the customs pier.'; yield* this.motor([L(-6538, 1022)], 1.9, 8); if (this.b.id === 'pi702') yield* this.motor([L(-6505, 983), L(-6489, 961)], 1.3, 6); else { const e = L(-6503.5, 981), v = L(-6538, 1022), w = L(-6493, 968); yield* this.place(e[0], e[1], Math.atan2(e[0] - v[0], v[1] - e[1]), { r: 4, dh: 0.5, vmax: 1.3, margin: 2, soft: 600, T: 14 }); yield* this.place(w[0], w[1], null, { r: 6, vmax: 1.1, margin: 1.5, soft: 600, T: 14 }); } const b = L(-6447.3, 1032.6), c = L(-6485.3, 978.9), h = Math.atan2(b[0] - c[0], -(b[1] - c[1])), off = 0.232 + this.b.beam / 2, px = c[0] + Math.sin(h) * 34 - Math.cos(h) * 0, pz = c[1] - Math.cos(h) * 34;
    const nx = -Math.cos(h), nz = -Math.sin(h), gx = px + nx * off, gz = pz + nz * off, lat = () => (this.s.x - gx) * nx + (this.s.z - gz) * nz, lon = () => (this.s.x - gx) * Math.sin(h) - (this.s.z - gz) * Math.cos(h); // the pier is to starboard, wind sets us on
    if (this.b.id === 'pi702') { yield* this.until(() => lon() > -3, 90, () => { this.track(gx + nx * 5, gz + nz * 5, h, 9); this.speed(clamp(-lon() * 0.09, 0.3, 0.9)); }); this.say = 'Level with a free stretch. The wind does the rest.';
      yield* this.until(() => lat() < 0.5, 60, () => { this.speed(clamp(-lon() * 0.22, -0.25, 0.25)); this.head(h, 4, 4); }); this.stop(); this.say = 'Alongside. Lines on.'; yield* this.line('bow'); yield* this.line('stern'); }
    else yield* this.dock({ x: gx, z: gz, h: h / D }, ['bow', 'stern'], { vmax: 0.9, margin: 0.3, soft: 600, keep: 20, max: 200, vline: 0.8 });
    yield* this.finish(['bow', 'stern']);
  }
  *alaya() {
    const L = (x, z) => this.g.H.L(x, z), g = { ...this.o.goal, h: 90 }; this.say = 'Into Marina Portorož, everybody sit down.'; yield* this.motor([L(-4320, 3286), L(-4286, 3294)], 1.7, 7);
    this.say = 'Round the pier head and into the basin.'; yield* this.motor([L(-4246, 3306), L(-4238, 3336), L(-4205, 3358)], 1.4, 7); this.say = 'The guest pontoon. Port side to.';
    yield* this.dock(g, ['bow', 'stern'], { vmax: 1.0, margin: 0.3, soft: 400, keep: 6, max: 160 }); yield* this.finish(['bow', 'stern']);
  }
}
