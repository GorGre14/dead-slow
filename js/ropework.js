// The boat worked by hand: what a pair of arms can do with a sheet, a halyard, the anchor chain, a warp, the starter cord and the tiller.
// No graphics here, so it runs in Node. hands.js feeds it the movement of the player's hands and draws the arms.
//
//   pull(id, metres)    rope drawn in by a stroke. How much of it stays in depends on what hangs on the other end
//   slip(id, on)        let it run through the hands, under control
//   fling(id)           let go of it altogether
//   load(id)            newtons on the rope in your hands
//   ids: 'main', 'jib' (sheets), 'kicker', 'backstay' (js/trim.js), 'mainUp', 'jibUp' (halyards), 'chain', or the id of a mooring line
import { G, KN } from './boats.js';
import { bedAt } from './anchor.js';

const clamp = (v, a, b) => v < a ? a : v > b ? b : v, wrap = a => Math.atan2(Math.sin(a), Math.cos(a)), D = 180 / Math.PI;
export const ARM = 430; // what two hands hold for a while, newtons
// metres of rope from right out to right in, or from deck to masthead, on Blue Balls. A bigger boat has more of it and bigger winches.
const ROPE = { main: 8, jib: 4.6, mainUp: 8.8, jibUp: 7.4, kicker: 1.4, backstay: 1.2 }; // the last two: from slack to bar tight

export class Ropework {
  constructor(round) { this.R = round; this.sim = round.sim; this.b = round.b; this.bank = {}; this.run = {}; this.gain = {}; this.k = round.b.loa / 8; this.gear = Math.pow(round.b.mainA / 16.5, 1.25); this.tries = 0; this.need = 0; this.free = 0; this.auto = null; this.burnT = 0; this.shore = null; }
  say(e) { this.sim.events.push(e); }

  // ---- how hard it pulls
  load(id) {
    const s = this.sim.s, b = this.b, q = 0.61 * s.aws * s.aws, fill = a => clamp(a / 14, 0, 1), g = this.gear;
    if (id === 'main') return q * b.mainA * s.main * s.main * (0.12 + fill(s.mainAoa)) * 0.62 / 4 / g + 12; // a four-part tackle
    if (id === 'jib') return q * b.jibA * s.jib * (0.08 + fill(s.jibAoa)) * 0.62 / 2 / g + 8; // two turns round the winch
    if (id === 'mainUp') return (9 * G * s.main + 14 + q * b.mainA * s.main * fill(s.mainAoa) * 0.2) / g + (s.main > 0.95 ? 150 : 0); // cloth, friction in a full sail, and the last hand's breadth
    if (id === 'jibUp') return (6 * G * s.jib + 12 + q * b.jibA * s.jib * fill(s.jibAoa) * 0.18) / g + (s.jib > 0.95 ? 120 : 0);
    if (id === 'kicker') return 15 + q * b.mainA * s.main * fill(s.mainAoa) * 0.1 / g + 150 * this.get(id) ** 3; // eight parts, stiff at the end
    if (id === 'backstay') return 30 + (120 + q * b.jibA * s.jib * 0.12) * this.get(id) ** 2 / g;
    if (id === 'chain') { const a = this.sim.anchor; return a ? (a.set ? a.tension : 60) * 0.8 / this.k ** 2 + 13 * Math.min(a.depth, a.out) : 0; }
    const l = this.sim.lines.find(l => l.id === id); return l ? l.tension : 0;
  }
  // share of a stroke that comes in against this load: all of it when slack, none when it is more than you can hold
  bite(id) { return clamp(1.3 - this.load(id) / ARM, 0, 1); }

  // ---- what the hands do
  take(id) { // the crew keeps the other sheet
    const c = this.sim.ctl, R = this.R; if (id === 'main' || id === 'jib') { c.jibSheet ??= c.sheet; const o = id === 'main' ? 'jib' : 'main'; R.autoTrim = R.autoTrim === true || R.autoTrim === o ? o : false; }
    if (id === 'kicker' || id === 'backstay') c[id] ??= this.get(id);
    if (id === 'mainUp') c.mainAt ??= this.sim.s.main; if (id === 'jibUp') c.jibAt ??= this.sim.s.jib; if (id === 'chain' && this.sim.anchor?.set) this.sim.anchor.mode = 'brake';
  }
  drop(id) { this.run[id] = 0; this.bank[id] = 0; if (id === 'chain' && this.sim.anchor) this.sim.anchor.haul = 0; if (id === 'mainUp' || id === 'jibUp') this.home(id); }
  pull(id, m) { if (m <= 0) return; this.run[id] = 0; this.bank[id] = Math.min(0.9, (this.bank[id] || 0) + m); }
  slip(id, on) { if (this.run[id] !== 2) this.run[id] = on ? 1 : 0; if (on) this.bank[id] = 0; if (id === 'chain' && this.sim.anchor?.set) this.sim.anchor.mode = on ? 'free' : 'brake'; }
  fling(id) {
    this.bank[id] = 0; if (id === 'chain') { if (this.sim.anchor?.set) this.sim.anchor.mode = 'free'; } else if (id in ROPE) this.run[id] = 2; else this.R.crew.letGo(id);
    if (id in ROPE) this.say({ t: 'whizz', id });
  }
  get(id) { const c = this.sim.ctl, h = this.sim.shape; return id === 'kicker' ? c.kicker ?? h.main.set.kicker : id === 'backstay' ? c.backstay ?? h.main.set.flat : id === 'main' ? c.sheet : id === 'jib' ? c.jibSheet ?? c.sheet : id === 'mainUp' ? c.mainAt ?? this.sim.s.main : c.jibAt ?? this.sim.s.jib; }
  put(id, v) { const c = this.sim.ctl; v = clamp(v, 0, 1); if (id === 'kicker' || id === 'backstay') c[id] = v; else if (id === 'main') c.sheet = v; else if (id === 'jib') c.jibSheet = v; else if (id === 'mainUp') { c.mainAt = v; c.mainUp = v > 0.5; } else { c.jibAt = v; c.jibOut = v > 0.5; } }
  home(id) { const v = this.get(id); if (v > 0.985) this.put(id, 1); else if (v < 0.03) this.put(id, 0); }
  anchorOver() { const sim = this.sim; if (sim.anchor || sim.depth > 40) return false; sim.dropAnchor(); return true; }
  get bottom() { const s = this.sim.s; return bedAt(this.sim.world, s.x, s.z).name; }

  // The starter cord. A lazy pull does nothing; a good one mostly works, and a cold motor on a hangover does not care how good it was.
  cord(speed) {
    const c = this.sim.ctl; if (!this.sim.engineOk || c.run) return 'on'; if (speed < 1.3) return 'weak'; this.tries++; this.need ||= 1 + Math.floor(Math.random() * 3.2);
    if (this.tries < this.need) { this.say({ t: 'cough', v: Math.min(1, speed / 3) }); return 'cough'; } this.tries = this.need = 0; c.run = true; c.lever = 0; this.sim.s.rpm = 300; this.say({ t: 'started' }); return 'on';
  }
  kill() { const c = this.sim.ctl; if (!c.run) return; c.run = false; c.lever = 0; this.tries = this.need = 0; this.say({ t: 'stopped' }); }

  // A coil thrown at the quay: dx, dz is where you look, power 0..1. The hand, not the crew, decides whether it gets there.
  throwLine(id, dx, dz, power) {
    const crew = this.R.crew, d = crew.def(id), sim = this.sim; if (!d || crew.line(id) || crew.job) return 'busy';
    const bp = sim.cl[d.from.find(k => this.shoreSide(k)) || d.from[0]], p = sim.toWorld(bp[0], bp[1]), l = Math.hypot(dx, dz) || 1, r = 1 + 8.5 * power, land = [p[0] + dx / l * r, p[1] + dz / l * r], f = crew.find(d); this.shore = { id, p, land, t: 0, hit: false };
    if (f && !f.cleat.seabed) { // somebody ashore, or the eye itself, takes it when it lands near the cleat, or beyond it in the right direction
      const cx = f.cleat.x - p[0], cz = f.cleat.z - p[1], along = (cx * dx + cz * dz) / l, off = Math.abs(cx * dz - cz * dx) / l; if (off < 0.9 + along * 0.18 && r > along - 0.5 && r < along + 3.2) { const q = crew.request(id); if (q === 'ok') { crew.job.T = 1.15; crew.job.own = true; this.shore = null; } return q; }
    }
    this.say({ t: 'missed', id, name: d.name, own: true }); return f ? 'short' : 'far';
  }
  shoreSide(k) { const bp = this.sim.cl[k], w = this.sim.toWorld(bp[0], bp[1]); return this.R.H.cleatsNear(w[0], w[1], 6).some(c => { const p = this.sim.toBody(c.x, c.z); return Math.sign(p[1] - bp[1]) === Math.sign(bp[1]) || Math.abs(bp[1]) < 0.3; }); }

  // ---- the tiller. s: side force on the blade, felt through a long lever
  get helmLoad() { return this.b.wheel ? 0 : Math.abs(this.sim.F.rudder || 0) * 0.075; }
  // A mate takes over when you walk away: he keeps the angle to the wind under sail, the heading under motor
  relieve(on) { const s = this.sim.s; if (!on) { this.auto = null; return; } if (this.auto) return; const sail = Math.max(s.main, s.jib) > 0.4 && s.gear === 0; this.auto = { sail, h: s.h, twa: wrap(s.h - this.wind()) }; if (sail) this.auto.twa = Math.sign(this.auto.twa || 1) * clamp(Math.abs(this.auto.twa), 42 / D, 165 / D); }
  wind() { const w = this.R.env.windAt(this.sim.s.x, this.sim.s.z, this._w ||= [0, 0]); return Math.atan2(-w[0], w[1]); } // where it comes from, as a bearing
  steer(dt) { const s = this.sim.s, a = this.auto; if (!a) return; a.w = a.w == null ? this.wind() : a.w + wrap(this.wind() - a.w) * Math.min(1, dt * 0.35); const h = a.sail ? a.w + a.twa : a.h, u = s.stw, k = u < -0.1 ? -1 : 1, want = Math.abs(u) < 0.15 && s.gear === 0 ? 0 : clamp(k * (2.2 * wrap(h - s.h) - 2.6 * s.r), -1, 1), c = this.sim.ctl; c.wheel += clamp(want - c.wheel, -1.6 * dt, 1.6 * dt); }

  step(dt) {
    const sim = this.sim, s = sim.s, c = sim.ctl; this.steer(dt);
    for (const id in ROPE) {
      const len = ROPE[id] * this.k, up = id.endsWith('Up'), v = this.get(id), run = this.run[id] || 0, bank = this.bank[id] || 0; let n = v;
      if (bank > 0) { const m = Math.min(bank, 2.6 * dt), got = m * this.bite(id); this.bank[id] = bank - m; n = v + got / len; }
      if (run) { const f = clamp(this.load(id) / 160, up ? 0.5 : 0.25, 2.2); n = v - (run === 2 ? up ? 1.1 : 0.9 * f : (up ? 0.32 : 0.34) * f) * dt; if (n <= 0) this.run[id] = 0; }
      if (n !== v) { this.put(id, n); if (up && n >= 0.985 && v < 0.985) { this.put(id, 1); this.say({ t: 'hoisted', id }); } }
    }
    const a = sim.anchor; if (a?.set && this.bank.chain > 0) { const m = Math.min(this.bank.chain, 1.6 * dt), lim = a.depth + 1.3; this.bank.chain -= m; a.out = Math.max(lim, a.out - m * this.bite('chain')); this.free = 0.6; }
    if (a) { this.free = Math.max(0, this.free - dt); if (this.held === 'chain') a.haul = this.free > 0 ? 0.05 : 0; }
    for (const l of sim.lines) {
      const bank = this.bank[l.id] || 0; if (bank > 0) { const q = l.tension / this.b.mass, rate = q < 0.1 ? 1.7 : q < 0.24 ? 0.5 : q < 0.5 ? 0.12 : 0, m = Math.min(bank, rate * dt); this.bank[l.id] = Math.max(0, bank - Math.max(m, dt * 0.5)); l.auto = 0; l.rest = Math.max(0.35, Math.min(l.rest, sim.lineLen(l) + 0.02) - m); }
      if (this.run[l.id]) l.rest = Math.min(l.rest + 0.6 * dt, l.maxLen || 26);
    }
    // more than two arms can hold: it goes, and takes some skin along
    const h = this.held; if (h && h in ROPE && !this.run[h]) { const f = this.load(h); if (f > ARM * 1.6) { this.put(h, this.get(h) - clamp((f - ARM * 1.6) / ARM, 0, 1.5) * 0.35 * dt); if ((this.burnT -= dt) <= 0) { this.burnT = 2.5; this.say({ t: 'burn', id: h, v: clamp(f / ARM / 3, 0.2, 1) }); } } }
    if (this.shore && (this.shore.t += dt) > 1.6) this.shore = null;
  }
}

// Does the boom sweep through a head at body point [starboard, height, aft]? was and now: boom angles in degrees. Returns metres per second, or 0
export function boomHit(p, was, now, dt, boom) { // boom: { z, y, E }
  const x = p[0], z = p[2] - boom.z, r = Math.hypot(x, z); if (z <= 0 || r > boom.E || r < 0.25 || Math.abs(p[1] - boom.y) > 0.17 || !(dt > 0)) return 0;
  const a = -Math.atan2(x, z) * D; if ((was - a) * (now - a) > 0 || was === now) return 0; return Math.abs(now - was) / D * r / dt;
}
export { KN };
