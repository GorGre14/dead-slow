// How the boat rides the waves. The hull is cut into five slices, two halves each, and every piece floats on the water under it.
// That gives heave, pitch and roll, the shove down a wave face that sets her surfing, and the twist that makes her broach.
// The waves come from sim.sea.height(x, z, t): metres above still water, already calmer where it is sheltered.
import { RHO, G, halfBreadth } from './boats.js';
import { CLMAX } from './workshop.js';

const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
const N = 5;

// Righting arm against heel, radians. Close to a straight line up to 25 degrees, strongest near 60, and the ballast always brings her back.
export function righting(a) {
  const x = Math.abs(a), g = x < 1.95 ? Math.max(0.12, Math.sin(1.45 * x) / 1.45) : 0.12;
  return Math.sign(a) * (x < 0.3 ? Math.sin(1.45 * x) / 1.45 : g);
}

export class Seakeeping {
  constructor(b) {
    this.b = b; const w = []; let sum = 0;
    for (let i = 0; i < N; i++) { const t = 0.07 + 0.86 * i / (N - 1), y = halfBreadth(b, t) * b.beam / 2; w.push({ x: (t - 0.5) * b.loa, y: Math.max(0.15, y * 0.55), a: y }); sum += y; }
    const A = b.loa * b.beam * 0.7; let mx = 0; for (const c of w) { c.a *= A / sum; mx += c.a * c.x; }
    this.x0 = mx / A; for (const c of w) c.x -= this.x0; // she trims level at rest
    this.cells = w; this.T0 = b.mass / (RHO * A); this.top = this.T0 + b.freeBow; this.k = RHO * G;
    this.mz = b.mass * 2; this.Iy = b.mass * (0.25 * b.loa) ** 2 * 1.9;
    const kp = w.reduce((s, c) => s + c.a * c.x * c.x, 0) * this.k;
    this.cz = 2 * 0.38 * Math.sqrt(this.k * A * this.mz); this.cp = 2 * 0.34 * Math.sqrt(kp * this.Iy); this.kp = kp;
    this.vh = 1.25 * Math.sqrt(b.lwl || b.loa * 0.92); this.eta = null; this.bow = 0; this.air = 0; this.slamT = 0; this.surfT = 0; this.stall = 0; this.h = new Float64Array(N * 2);
    this.out = { X: 0, Y: 0, N: 0, roll: 0, stern: 1 };
  }

  // Moves heave and pitch on by dt and returns the push of the waves on the other three axes, and the slope she rolls to
  step(sim, dt) {
    const s = sim.s, o = this.out, H = this.h, sea = sim.sea || sim.env.sea, t = sim.env.t, S = Math.sin(s.h), C = Math.cos(s.h);
    o.X = o.Y = o.N = o.roll = 0; o.stern = 1; let mean = 0;
    for (let i = 0; i < N; i++) for (let j = 0; j < 2; j++) {
      const c = this.cells[i], y = j ? -c.y : c.y, v = sea ? sea.height(s.x + S * c.x + C * y, s.z - C * c.x + S * y, t) : 0; H[i * 2 + j] = v; mean += v / (N * 2);
    }
    let F = 0, M = 0, tilt = 0, area = 0;
    for (let i = 0; i < N; i++) {
      const c = this.cells[i], z = s.heave + c.x * s.pitch, e = (H[i * 2] + H[i * 2 + 1]) / 2, dip = clamp(this.T0 + e - z, 0, this.top), f = this.k * c.a * dip;
      F += f; M += f * c.x; if (!sea) continue;
      const a = Math.max(0, i - 1), b = Math.min(N - 1, i + 1), sx = (H[b * 2] + H[b * 2 + 1] - H[a * 2] - H[a * 2 + 1]) / 2 / (this.cells[b].x - this.cells[a].x), sy = (H[i * 2] - H[i * 2 + 1]) / (2 * c.y);
      const q = Math.min(f, this.k * c.a * this.T0 * 2), fy = -q * sy * 0.8; o.X -= q * sx; o.Y += fy; o.N += fy * c.x; tilt -= sy * c.a; area += c.a;
      if (i === 0) o.stern = clamp(dip / this.T0 * 1.4, 0.15, 1);
      if (i === N - 1) this.dipBow(sim, dt, dip);
    }
    if (area) o.roll = Math.atan(tilt / area) * 0.85;
    const buoy = F, w = this.b.foil; if (w) { const L = this.wings(sim, dt, mean, w); F += L; M -= L * (3 * s.pitch + 1.6 * s.vPitch); s.wet += (clamp(buoy / (this.b.mass * G), 0, 1.2) - s.wet) * Math.min(1, dt * 12); o.roll *= Math.min(1, s.wet); }
    // damping works against the water she sits in, not against the sea bed
    const vw = this.eta == null || !sea ? 0 : clamp((mean - this.eta) / dt, -4, 4); this.eta = mean;
    const wr = sim.light ? null : sim.wreck, W = wr ? wr.weight() : this.b.mass * G; if (wr) F += wr.prop(s); if (!wr || wr.state === 'afloat') { s.vHeave += (F - W - this.cz * (s.vHeave - vw)) / this.mz * dt; s.heave += s.vHeave * dt;
    const lift = clamp((Math.abs(s.stw) / this.vh - 0.9) / 0.5, 0, 1) * (this.b.plane ? 0.045 : 0.015) * (w ? Math.min(1, s.wet) : 1); // bow comes up as she gets onto the plane
    s.vPitch += (M + this.kp * lift - this.cp * s.vPitch) / this.Iy * dt; s.pitch += s.vPitch * dt; }
    if (sea) this.surf(sim, dt, o.X);
    return o;
  }
  // Lift of the wings, in newtons. They hold her at one height over the sea under her. A wing that breaks the surface lets go, and down she comes.
  wings(sim, dt, mean, w) {
    const s = sim.s, W = this.b.mass * G, up = s.up = s.heave - mean + (this.b.mass - this.b.dry) / (RHO * this.b.loa * this.b.beam * 0.7), u = Math.max(0, s.stw), low = up + w.y * 0.8 * Math.abs(Math.sin(s.roll)); this.stall -= dt;
    if (s.fly > 0.5 && this.stall < 0 && (low > w.d - 0.1 || Math.abs(s.roll) > 0.75)) { this.stall = 1.1; sim.events.push({ t: 'touchdown', v: clamp(u / 14, 0.2, 1) }); }
    const most = this.stall > 0 ? 0 : 0.5 * RHO * w.S * CLMAX * u * u * s.wings * s.wings * (sim.parts?.foils ?? 1), L = clamp(W * (1 + 2.6 * (w.h - up) - 0.9 * s.vHeave), -0.2 * W, most); s.fly += (clamp(L / W, 0, 1) - s.fly) * Math.min(1, dt * 12);
    if (!s.air && s.fly > 0.6 && up > w.h * 0.7 && s.wet < 0.15) { s.air = 1; sim.events.push({ t: 'takeoff', v: u }); } else if (s.air && s.wet > 0.6) { s.air = 0; sim.events.push({ t: 'landed', v: u }); } return L;
  }
  // The bow leaves the water, comes down again and stops her for a moment
  dipBow(sim, dt, dip) {
    const v = (dip - this.bow) / dt; this.bow = dip; this.slamT -= dt; this.out.X -= Math.min(1, Math.max(0, v - 0.9) ** 2 * 0.12) * this.b.mass * 1.3 * (sim.s.stw > 0 ? 1 : 0);
    this.air = dip <= 0.01 ? 0.5 : this.air - dt;
    if (this.slamT < 0 && v > 1.7 && v < 20 && (this.air > 0 && dip > 0.01 || dip > this.T0 * 3.2)) { this.slamT = 1.1; sim.events.push({ t: 'slam', v: clamp((v - 1.2) / 3, 0.1, 1) }); }
  }
  surf(sim, dt, X) {
    const s = sim.s, on = s.stw > this.vh * 1.02 && X > this.b.mass * 0.28, off = s.stw < this.vh * 0.95; this.surfT = on ? Math.min(1, this.surfT + dt * 2) : Math.max(0, this.surfT - dt * 0.6);
    if (!s.surf && this.surfT > 0.7) { s.surf = 1; sim.events.push({ t: 'surf', on: true, v: s.stw }); } else if (s.surf && off && this.surfT < 0.3) { s.surf = 0; sim.events.push({ t: 'surf', on: false, v: s.stw }); }
  }
}
