// The wind on the sails. One place for every angle: the forces in physics.js, the cloth and the telltales all read it here. No graphics, so it runs in Node.
//
//   sim.shape.main, sim.shape.jib   { twist, depth }: how far the head falls off against the foot in degrees, camber as a share of the chord. Set by trim.js, read here
//   sim.flow.main,  sim.flow.jib    { V, awa, aoa, luff, stall, back, shade, load }: the sail as a whole, renewed on every tick (not by the forecasts)
//   sim.flow.at('jib', v, out)      { aoa, luff, stall, V, wind, lee, leech }: one height, v = 0 foot to 1 head
//
// aoa: degrees between the wind at that height and the cloth. POSITIVE: the wind pushes the cloth to leeward as s.side has it (side 1: wind from starboard, cloth pushed to port).
// NEGATIVE: it pushes the other way, as on a boom that has not come across yet in a gybe. That holds in the middle of a tack or gybe too: where the boom really is counts, not where it ought to be.
// luff, stall, back, shade and the telltales run from 0 to 1. wind, lee, leech: 1 streams aft, 0 has no steady flow. V: wind at that height, m/s.
//
// Lift and drag follow the tables of the Offshore Racing Congress (VPP documentation 2023, tables 5.1, 5.4 and 5.7), turned from "best trim at this wind angle" into "this angle of the cloth to the wind".
import { RHOA } from './boats.js';
const D = 180 / Math.PI, clamp = (v, a, b) => v < a ? a : v > b ? b : v;
const S = (a, b, v) => { v = clamp((v - a) / (b - a), 0, 1); return v * v * (3 - 2 * v); };

// degrees of aoa: under luff the front edge lifts, best is what a good trimmer aims for, from stall on the flow lets go, at deep it is gone
export const SAIL = { main: { luff: 6, best: 17, stall: 22, deep: 36 }, jib: { luff: 7, best: 16, stall: 21, deep: 34 }, kite: { luff: 13, best: 25, stall: 32, deep: 50 } };
const AOA = [0, 3, 6, 10, 14, 18, 22, 27, 32, 38, 50, 68, 90, 110, 180];
const TAB = {
  main: { L: [0, 0.1, 0.52, 0.98, 1.26, 1.4, 1.42, 1.32, 1.12, 0.94, 0.7, 0.39, 0, -0.3, 0], D: [0.07, 0.06, 0.035, 0.02, 0.025, 0.045, 0.1, 0.27, 0.56, 0.9, 1.12, 1.3, 1.35, 1.25, 0.12] },
  jib: { L: [0, 0.06, 0.48, 1.0, 1.34, 1.48, 1.47, 1.32, 1.1, 0.9, 0.66, 0.36, 0, -0.28, 0], D: [0.085, 0.07, 0.04, 0.028, 0.03, 0.04, 0.09, 0.25, 0.5, 0.72, 0.88, 0.95, 0.95, 0.9, 0.12] },
  kite: { L: [0, 0, 0.05, 0.33, 0.75, 1.06, 1.21, 1.25, 1.2, 1.08, 0.85, 0.48, 0, -0.2, 0], D: [0.14, 0.14, 0.15, 0.16, 0.18, 0.21, 0.24, 0.29, 0.36, 0.45, 0.6, 0.75, 0.8, 0.75, 0.2] },
};
function lut(Y, x) { for (let i = 1; i < AOA.length; i++) if (x <= AOA[i]) return Y[i - 1] + (Y[i] - Y[i - 1]) * (x - AOA[i - 1]) / (AOA[i] - AOA[i - 1]); return Y[Y.length - 1]; }

// The widest angle the sheets allow at the foot, degrees from the centreline. dump: the crew eases the main a bit more in a gust
export const mainLimit = (c, b) => Math.min(82, 4 + (1 - c.sheet) * 78 + (c.dump || 0));
export const jibLimit = (c, b) => Math.max(b.jibMin || 11, (b.rig?.kite ? 2 : 11) + (1 - (c.jibSheet ?? c.sheet)) * 69); // the balloon wants more wind on it than a jib

// three slices of each sail: height, share of the area
const CUT = { main: [[0.17, 0.44], [0.5, 0.35], [0.8, 0.21]], jib: [[0.17, 0.52], [0.5, 0.33], [0.8, 0.15]] }, MID = { main: 0.418, jib: 0.374 };
const blank = () => ({ V: 0, awa: 0, aoa: 0, luff: 0, stall: 0, back: 0, shade: 0, load: 0, cl: 0 });

export class Airflow {
  constructor(sim) {
    this.sim = sim; const b = sim.b, kite = !!b.rig?.kite; this.main = blank(); this.jib = blank(); this.kind = { main: 'main', jib: kite ? 'kite' : 'jib' };
    this.luffLen = { main: 2 * Math.sqrt(b.mainA), jib: (kite ? 1.25 : 2.3) * Math.sqrt(b.jibA) }; this.foot = { main: b.freeStern + 1, jib: b.freeBow + 0.2 };
    this.w = [0, 0]; this.f = { X: 0, Y: 0, K: 0 }; this.o = {};
  }

  // wx, wy: the true wind over the ground in boat axes (ahead, starboard) at ten metres
  air(wx, wy) { this.w[0] = wx; this.w[1] = wy; }

  // The open wind z metres above the water, felt on board: out.V m/s, out.awa radians, positive from starboard. For the masthead vane, flag and yarns
  aloft(z, out = {}) { const s = this.sim.s, k = Math.pow(Math.max(0.5, z) / 10, 0.11), x = this.w[0] * k - s.u, y = this.w[1] * k - s.v - s.p * z; out.V = Math.sqrt(x * x + y * y); out.awa = Math.atan2(-y, -x); return out; }

  // Wind and angle at one height. The wind is stronger aloft, so it also comes from further aft there; as she rolls the masthead swings through the air
  local(sail, v, o) {
    const sim = this.sim, s = sim.s, z = this.foot[sail] + this.luffLen[sail] * v * s[sail], k = Math.pow(z / 10, 0.11), side = s.side, wide = Math.abs(s.awa) * D;
    const damp = sim.light ? 0 : wide > 145 ? 0.8 - (wide - 145) / 35 * 1.7 : 0.8; // reaching, the sails damp the rolling; dead downwind they feed it
    const x = this.w[0] * k - s.u, y = (this.w[1] * k - s.v) * Math.cos(s.roll) - s.p * z * damp; o.V = Math.sqrt(x * x + y * y);
    let a = o.V < 0.05 ? wide : Math.atan2(-y, -x) * D * side; if (a < -90) a += 360; o.w = a; // past 180: by the lee
    // the two sails work on each other: the jib heads the main, the main lifts the jib
    const near = 1 - S(55, 110, wide); if (sail === 'main') a -= 6 * near * clamp(this.jib.cl, 0, 1.5) / 1.4 * s.jib; else a += 3 * near * clamp(this.main.cl, 0, 1.5) / 1.4 * s.main * s.main;
    const c = (sail === 'main' ? s.boom : s.clew) * side + sim.shape[sail].twist * v; let q = a - c; if (q > 180) q -= 360; else if (q < -180) q += 360;
    o.aoa = q; return o;
  }
  at(sail, v, o = {}) {
    this.local(sail, v, o); const T = SAIL[this.kind[sail]], a = o.aoa, deep = S(T.stall, T.deep, a), near = 1 - S(28, 52, Math.abs(this.sim.s.awa) * D), end = T.stall + 8 - 10 * v - near * 8 * S(0.5, 0.88, v); // end: where the flow leaves the back edge, first of all high up. Upwind in good trim the top one is always about to go
    o.luff = 1 - S(1, T.luff, a); o.stall = a < -45 ? 1 : deep; o.wind = S(T.luff - 1.5, T.luff + 4, a) * (1 - 0.6 * S(50, 80, a)); o.lee = a < 0 ? 0.3 * S(-15, 0, a) : 1 - S(T.stall - 1, T.stall + 5, a); // the windward one lifts before the cloth shakes
    o.leech = a < 0 ? 0 : S(1, 6, a) * (1 - S(end - 5, end + 5, a)); return o;
  }

  // Push of one sail on the boat, newtons in boat axes, and its heeling moment about the waterline
  force(sail, area, zce) {
    const sim = this.sim, s = sim.s, f = this.f, me = this[sail], o = this.o, T = TAB[this.kind[sail]], shape = sim.shape[sail]; f.X = f.Y = f.K = 0;
    const show = !sim.light, wide = Math.abs(s.awa) * D, side = s.side; if (show) { me.load = me.shade = me.back = 0; }
    if (area < 0.3) { if (show) { me.cl = 0; this.read(sail, me); } return f; }
    let full = 1; if (sail === 'jib') { full = 1 - (this.kind.jib === 'kite' ? 0.45 * S(145, 180, wide) : 0.85 * S(125, 170, wide)) * s.main; if (show) me.shade = 1 - full; } // downwind the main takes the jib's wind
    const flat = this.kind[sail] === 'kite' ? 0.23 : 0.115, more = 1 + 2 * clamp(shape.depth - flat, -0.06, 0.06), half = Math.cos(s.roll); let cl = 0, n = 0;
    for (const [v, share] of CUT[sail]) {
      this.local(sail, v, o); const a = Math.abs(o.aoa), sg = o.aoa < 0 ? -1 : 1, held = sg > 0 ? 1 : S(20, 50, a); // slack cloth cannot push against its own sheet
      const L = lut(T.L, a) * more * held, Cd = lut(T.D, a) + 0.078 * L * L + Math.max(0, shape.depth - flat) * 0.6; cl += L * sg * share;
      const q = 0.5 * RHOA * o.V * o.V * area * share * full, w = o.w / D, si = Math.sin(w), co = Math.cos(w), l = L * sg * q, d = Cd * q, y = -side * (l * co + d * si);
      f.X += l * si - d * co; f.Y += y * half; f.K += y * (zce + (v - MID[sail]) * this.luffLen[sail] * 0.8); n += Math.abs(l * co + d * si) + Math.abs(l * si - d * co);
    }
    if (show) { me.cl += (cl - me.cl) * 0.05; this.read(sail, me); me.load = n; }
    return f;
  }
  read(sail, me) { const o = this.at(sail, 0.45, this.o); me.V = o.V; me.awa = o.w > 180 ? (o.w - 360) * this.sim.s.side : o.w * this.sim.s.side; me.aoa = o.aoa; me.luff = o.luff; me.stall = o.stall; me.back = sail === 'jib' && this.sim.ctl.backJib ? 1 : S(0, 12, -o.aoa); }

  // Where a good trimmer wants the foot of a sail, degrees
  want(sail) { const s = this.sim.s, o = this.local(sail, 0.45, this.o), c = (sail === 'main' ? s.boom : s.clew) * s.side; return o.aoa + c - SAIL[this.kind[sail]].best; }
}
