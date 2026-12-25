// The mate who does the work in free mode, so that the player only has to say where to and how fast. No graphics here, so it runs in Node.
// He holds the course when nobody steers, hoists, trims and drops the sails, starts the motor when she is stuck head to wind,
// and stops her with the anchor down. Round (game.js) makes one when the scenario says easy: true, and free.js puts the buttons on it.
//
//   toggle()     stop here, or let's go      sail(up?)   both sails up or down
//   free()       back to the last open water, when she is hard aground
//   busy, away   set from outside: somebody has the helm; the player is in the water and the crew is fetching them
const D = Math.PI / 180, clamp = (v, a, b) => v < a ? a : v > b ? b : v, wrap = a => Math.atan2(Math.sin(a), Math.cos(a));
const CHAIN = 5; // the crew is strong today: the anchor is up in seconds

export class Mate {
  constructor(round) { this.R = round; this.sim = round.sim; this.stopped = false; this.weigh = false; this.rig = false; this.course = null; this.own = this.sim.ctl.lever; this.help = false; this.w = null; this.weighT = this.lieT = this.lineT = this.ironT = this.stuckT = this.markT = 0; this.swung = 0; this.marks = []; this.busy = () => false; this.away = () => false; }
  get c() { return this.sim.ctl; }
  get sails() { return this.c.mainUp || this.c.jibOut; }
  // lying still with nothing that would move her
  get idle() { return this.stopped || !this.weigh && !this.sails && !this.c.lever && this.sim.sog < 0.6; }
  get stuck() { return this.stuckT > 4 && this.marks.length > 0; }
  lever(v) { this.c.lever = this.own = v; if (v) this.c.run = true; }
  set(up) { const c = this.c; c.mainUp = c.jibOut = up; c.mainAt = c.jibAt = c.kicker = c.backstay = null; this.R.autoTrim = true; this.course = null; }

  toggle() { this.idle ? this.go() : this.stop(); }
  sail(up = !this.sails) { if (up && (this.stopped || this.sim.anchor)) return this.go(); this.set(up); }
  stop() { this.stopped = true; this.lieT = 0; this.weigh = this.rig = this.help = false; this.set(false); this.lever(0); }
  go(sails = true) { this.stopped = this.help = false; this.course = null; this.weigh = !!this.sim.anchor || this.R.swim > 0; this.weighT = 0; if (this.weigh) this.rig = sails; else if (sails) this.set(true); }
  free() {
    const m = this.marks[0], s = this.sim.s; if (!m) return; this.sim.lines.length = 0; this.sim.anchor = null; this.sim.shoal = null; s.x = m[0]; s.z = m[1]; s.h = wrap(m[2] + Math.PI); s.u = s.v = s.r = 0; this.stopped = this.weigh = this.help = false; this.set(false); this.lever(0); this.stuckT = 0;
  }

  wind(dt) { const s = this.sim.s, v = this.R.env.windAt(s.x, s.z, this._v ||= [0, 0]), w = Math.atan2(-v[0], v[1]); return this.w = this.w == null ? w : this.w + wrap(w - this.w) * Math.min(1, dt * 0.35); } // where it comes from, without the flutter
  step(dt) {
    const { sim, c } = this, s = sim.s, w = this.wind(dt); if (this.away()) { this.course = null; this.own = c.lever; return; }
    if (sim.anchor && !this.stopped && !this.weigh) { this.stopped = true; this.own = c.lever; } // dropped by hand, from the bow
    if (this.stopped && c.lever !== this.own) this.go(false); // whoever takes the lever wants to leave
    this.look(dt); if (this.stopped) return this.lie(dt);
    if (this.weigh) this.up(dt);
    this.lineT = sim.lines.length && (Math.abs(c.lever) > 0.3 || this.sails) ? this.lineT + dt : 0; if (this.lineT > 1) this.R.crew.letGoAll();
    this.motor(dt, Math.abs(wrap(s.h - w))); this.steer(dt, w);
    // the outboard turns with the tiller, which is what gets a slow boat round
    if (sim.b.outboard && (!c.thruster || c.thruster === this.swung)) c.thruster = this.swung = s.gear && Math.abs(s.u) < 2.4 ? c.wheel : 0;
  }
  // way off her, then the hook, then enough chain. In a gale she never quite stops, so after a while it goes down anyway
  lie(dt) {
    const { sim, c } = this, s = sim.s, a = sim.anchor; c.wheel = 0; if (c.thruster === this.swung) c.thruster = this.swung = 0;
    if (!a) { this.lieT += dt; const go = this.lieT > 12; this.lever(!go && s.u > (this.own ? 0.35 : 0.9) && sim.engineOk ? -0.75 : 0); if (!c.lever && sim.sog < (go ? 4 : 1.7) && !sim.lines.length && sim.depth > sim.b.draft + 0.3 && sim.depth < 40) sim.dropAnchor(); return; }
    if (c.lever) this.lever(0); a.haul = 0; if (a.set) a.mode = a.out >= Math.min(55, 4 * (a.depth + 1.3)) ? 'brake' : 'free';
  }
  // everybody out of the water first, for as long as is polite
  up(dt) {
    const { sim } = this, a = sim.anchor; this.weighT += dt; if (this.R.swim > 0 && this.weighT < 25) return;
    if (a) { a.mode = 'brake'; a.haul = CHAIN; this.chainT = (this.chainT || 0) + dt; if (this.chainT < 8) return; sim.anchor = null; sim.events.push({ t: 'anchorup' }); } // it was under a rock
    this.chainT = 0; this.weigh = false; if (this.rig) this.set(true); this.rig = false;
  }
  motor(dt, off) {
    const { sim, c } = this, s = sim.s; if (this.help && c.lever !== this.own) this.help = false; if (!this.sails) { if (this.help) { this.help = false; this.lever(0); } return; }
    if (this.help) { if (off > 48 * D && s.stw > 1.6) { this.help = false; this.lever(0); } return; }
    this.ironT = !c.lever && off < 42 * D && s.stw < 1.1 ? this.ironT + dt : 0; if (this.ironT > 1.2 && sim.engineOk) { this.ironT = 0; this.help = true; this.lever((s.aws || 0) > 9 ? 1 : 0.6); }
  }
  // nobody at the helm: under sail he keeps the angle to the wind, never so close that she stops; under motor he goes straight
  steer(dt, w) {
    const { sim, c } = this, s = sim.s; if (this.busy() || this.R.hands?.auto) { this.course = null; return; } const sail = this.sails && (!c.lever || this.help); if (this.course?.sail !== sail) this.course = null;
    if (!this.course) { const h = s.h + s.r * 0.5; let a = wrap(h - w); a = (Math.sign(a) || 1) * clamp(Math.abs(a), 48 * D, 160 * D); this.course = { sail, h, a }; }
    const low = clamp((1.9 - s.stw) * 14, 0, 16) * D, a = this.course.a, h = sail ? w + Math.sign(a) * Math.max(Math.abs(a), 48 * D + low) : this.course.h, // slow and close to the wind: bear away until she runs again
      k = s.stw < -0.1 || s.u < -0.1 ? -1 : 1, want = Math.abs(s.u) < 0.15 && !s.gear ? 0 : clamp(k * (2.2 * wrap(h - s.h) - 2.6 * s.r), -1, 1); c.wheel += clamp(want - c.wheel, -1.8 * dt, 1.8 * dt);
  }
  // where there was still water under her, and whether she is getting anywhere
  look(dt) {
    const { sim, c } = this, s = sim.s, push = !this.stopped && !this.weigh && (c.lever || this.sails); this.stuckT = push && sim.sog < 0.25 ? this.stuckT + dt : Math.max(0, this.stuckT - 4 * dt);
    if ((this.markT -= dt) > 0) return; this.markT = 2; if (sim.depth > sim.b.draft + 2 && !sim.near.length && !sim.shoal) { this.marks.push([s.x, s.z, s.h]); if (this.marks.length > 4) this.marks.shift(); }
  }
}

// ---- where and in what weather. Places in world metres, headings and winds in true degrees
export const PLACES = {
  izola: { name: 'Izola', venue: 'marina', at: [-60, -420], h: 250 },
  moon: { name: 'Moon Bay', venue: 'moon', at: [-3080, -820], h: 250 },
  piran: { name: 'Piran', venue: 'race', at: [-6900, 250], h: 220 },
  portoroz: { name: 'Portorož', venue: 'portoroz', at: [-4900, 2850], h: 250 },
  koper: { name: 'Koper', venue: 'terminal', at: [5250, -1900], h: 250 },
  sea: { name: 'Open sea', venue: 'race', at: [-4500, -2200], h: 250 },
};
const wx = (from, wind, gust, o) => ({ true: from, wind, gust, ...o });
export const SKIES = {
  sun: { name: 'Sun', time: 'midday', wind: wx(312, 11, 14) },
  sunset: { name: 'Sunset', time: 'golden', wind: wx(312, 9, 12) },
  night: { name: 'Night', time: 'night', wind: wx(312, 8, 10) },
  storm: { name: 'Storm', time: 'storm', wind: wx(245, 28, 38, { shift: 12 }) },
  burja: { name: 'Burja', time: 'burja', wind: wx(55, 32, 46, { shift: 9 }) },
};
// A scenario like those in scenarios.js, made to order. at: [world x, world z, true heading] keeps her where she is
export function freeSail(place = 'izola', sky = 'sun', at = null) {
  const P = PLACES[place] || PLACES.izola, K = SKIES[sky] || SKIES.sun, [x, z, h] = at || [...P.at, P.h];
  return {
    id: 'free', easy: true, free: true, far: true, trim: true, place: P.name, spot: place, sky, venue: P.venue, title: 'Just sail', diff: 0, time: K.time, wind: { ...K.wind },
    goal: 'Nothing to do, nowhere to be. Sail, stop, jump in, go somewhere else.', brief: 'The crew does the work and nothing breaks.', how: [],
    setup(H, b) { H.populate(); const [X, Z] = H.L(x, z); return { rig: 'alongside', start: { x: X, z: Z, h: h - H.frame.rot, kn: at ? 1 : 3.5, main: 1, jib: 1, sheet: 0.5 }, goal: { type: 'free' } }; },
  };
}
