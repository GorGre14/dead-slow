// What breaks, and what happens then. Hard knocks wear the parts of the boat down, holes let the water in, the mast goes over the side,
// a boat without her keel turns over, and a boat full of water goes to the bottom. No graphics here: wreck-view.js draws it, sos.js looks after the people.
//
//   sim.parts      { hull, keel, rudder, mast, main, jib, engine, foils }: 1 sound .. 0 gone
//   sim.water      kg of water in the boat
//   sim.wreck      this: holes, state 'afloat' | 'sinking' | 'sunk', over (upside down), lost (nobody can stay on board)
//   b.strength     optional, from the workshop: { hull: factor on the speed of a knock, mast: N m of heeling she can carry, sails: m/s of apparent wind, foils: m/s }
//   safe           true: knocks are only knocks. Nothing breaks, nothing leaks, nobody is thrown off (free mode)
//   pump           kg/s that somebody is getting rid of (sos.js counts the buckets);  tow: [x, z] newtons, while she is being pulled
//
// Events: crash { v, at, dir, n } a knock that throws people about, n of them over the side;  hole, plug, keel, mast { side }, rip { id }, drowned (the engine), rudder, capsize, sinking, sunk
import { RHO, G } from './boats.js';
import { righting } from './seakeeping.js';
import { bedAt } from './anchor.js';

const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
const HARD = { rock: 1, quay: 0.9, ship: 0.85, boat: 0.6, pontoon: 0.55, wreck: 0.5 }, BED = { rock: 1, sand: 0.3, weed: 0.25, mud: 0.15 };
// above this much speed (m/s, times how hard the thing is) it is more than paint; and from here on it is a hole
const DENT = 0.6, HOLE = 1.7;
const PRICE = { hull: 9000, keel: 7000, rudder: 1200, mast: 6500, main: 1900, jib: 1300, engine: 2400, foils: 5200 };

export class Wreck {
  constructor(sim) {
    const b = sim.b; this.sim = sim; sim.parts = { hull: 1, keel: 1, rudder: 1, mast: 1, main: 1, jib: 1, engine: 1, foils: 1 }; sim.water = 0; this.holes = []; this.state = 'afloat'; this.over = false; this.pump = 0; this.tow = null; this.seed = 7;
    this.base = { mx: sim.mx, my: sim.my, K: sim.Krol, mass: b.mass }; this.area = b.loa * b.beam * 0.7; this.free = Math.min(b.freeBow, b.freeStern); this.full = (this.free - 0.1) * RHO * this.area; // this much water and the sea comes over the side
    const S = b.strength || {}; this.hard = S.hull || 1; this.stick = S.mast || sim.Krol * 0.8; this.cloth = S.sails || 21; this.wing = S.foils || 4; this.dep = null; this.poundT = 0; this.overT = 0; this.wetT = 0; this.sinkT = 0; this.keelless = false; this.bed = 'mud'; this.low = 0; this.fell = 0;
  }
  rnd() { this.seed = (this.seed * 16807) % 2147483647; return this.seed / 2147483647; }
  say(t, o = {}) { this.sim.events.push({ t, ...o }); }
  get lost() { return this.over || this.state !== 'afloat'; }
  get hurt() { const w = this.sim.water; this.wet = w > (this.wet ? 10 : 60); return this.wet || this.holes.some(h => !h.plug); }
  // what it costs to put right; a boat on the sea bed costs a boat
  get bill() { const p = this.sim.parts; let s = 0; for (const k in PRICE) if (k !== 'foils' || this.sim.b.foil) s += PRICE[k] * (1 - p[k]) * (this.base.mass / 2150); if (this.state !== 'afloat') s = Math.max(s, 24000 * this.base.mass / 2150); return Math.round(s / 10) * 10; }
  wear(k, d) { if (this.safe) return; const p = this.sim.parts, was = p[k]; if (!(d > 0) || was <= 0) return; p[k] = Math.max(0, was - d); if (p[k] < 0.02) p[k] = 0; if (!p[k]) this.gone(k); }

  // ---- knocks. v: closing speed in m/s, at: where, in the world
  hit(v, kind, at) {
    if (this.state !== 'afloat') return; const { sim } = this, e = v * (HARD[kind] || 0.5) / this.hard; if (e < DENT) return; const p = sim.toBody(at[0], at[1]), H = sim.b.loa / 2;
    this.wear('hull', 0.05 * Math.pow(e - DENT + 0.4, 1.7)); if (p[0] < -H * 0.72) { this.wear('rudder', 0.22 * (e - DENT)); if (sim.b.outboard && e > 2) this.drown(); } if (sim.b.foil && v > this.wing) this.wear('foils', 1); if (e > 2) this.wear('mast', (e - 1.9) * 0.22 * (1 + 0.6 * Math.max(sim.s.main, sim.s.jib)));
    if (e > HOLE) this.hole(p[0], p[1], 0.0035 * Math.pow(e - HOLE + 0.6, 1.6)); this.jolt(e, at);
  }
  // people keep going when the boat stops
  jolt(e, at) { if (this.safe || e < 1.5 || this.lost) return; const s = this.sim.s, S = Math.sin(s.h), C = Math.cos(s.h); this.say('crash', { v: e, at: [...at], n: Math.min(5, Math.floor((e - 1.5) * 1.15 + this.rnd() * 0.8)), dir: [S * s.u + C * s.v, -C * s.u + S * s.v] }); }
  // what she is sitting on: right under a rocky shore it is rock, whatever the chart says
  ground() { const { sim } = this; return sim.near.some(o => o.kind === 'rock') ? 'rock' : bedAt(sim.world, sim.s.x, sim.s.z).name; }
  // the keel finds the bottom at v m/s
  touch(v) {
    if (this.state !== 'afloat') return; const { sim } = this, s = sim.s, bed = this.bed = this.ground(), k = (BED[bed] || 0.3) / this.hard; this.wear('keel', 0.05 * k * v * v); if (sim.b.foil && v > this.wing * 0.6) this.wear('foils', 1); if (v * k > 1.4) { this.wear('rudder', 0.12 * v * k); if (sim.parts.keel < 0.75 && sim.parts.keel > 0) this.hole(sim.b.loa * 0.06, 0.1, 0.002 * v, true); } this.jolt(v * k * 0.75, [s.x, s.z]);
  }
  hole(x, y, a, keel = false) {
    if (this.safe) return;
    a *= 0.75 + this.rnd() * 0.6; const b = this.sim.b, big = 0.06 * (b.loa / 7) ** 2, near = this.holes.find(h => !h.plug && Math.hypot(h.x - x, h.y - y) < 0.7); if (near) { near.a = Math.min(big * 1.2, near.a + a); near.grew = true; } else { if (this.holes.length > 7) return; this.holes.push({ x: clamp(x, -b.loa * 0.48, b.loa * 0.47), y, a: Math.min(big, a), side: y < 0 ? -1 : 1, keel, plug: 0 }); } if (!this.over) this.say('hole', { a });
  }
  plug() { const h = this.holes.filter(q => q.plug < 1).sort((a, b) => b.a - a.a)[0]; if (h) { h.plug = 1; this.say('plug'); } return h; } // a cushion, a T-shirt and somebody's back
  drown() { const { sim } = this; if (this.safe || !sim.parts.engine) return; sim.parts.engine = 0; sim.engineOk = false; sim.s.gear = 0; sim.s.rpm = 0; sim.ctl.lever = 0; this.say('drowned'); }
  gone(k) {
    const { sim } = this, s = sim.s, b = sim.b; if (k === 'mast') { sim.ctl.mainUp = sim.ctl.jibOut = false; s.main = s.jib = 0; sim.swing = null; this.fell = Math.abs(s.roll) > 0.12 ? Math.sign(s.roll) : -(s.side || 1); b.cx *= 0.8; b.cy *= 0.55; b.ceH *= 0.45; this.say('mast', { side: this.fell }); }
    else if (k === 'main' || k === 'jib') this.say('rip', { id: k }); else if (k === 'rudder') this.say('rudder'); else if (k === 'foils') this.say('foils'); else if (k === 'keel') this.dropKeel();
    else if (k === 'hull') this.hole((this.rnd() - 0.4) * b.loa * 0.6, this.rnd() < 0.5 ? -1 : 1, 0.05 * (b.loa / 7) ** 2); // a big boat opens up a big hole
  }
  // the bulb and the fin stay on the rock, with a good part of her weight. What is left has no reason to stay upright
  dropKeel() {
    const { sim } = this, b = sim.b, s = sim.s; this.keelless = true; b.mass = this.base.mass * 0.64; if (b.dry) { b.dry *= 0.64; sim._W = null; } /* weigh() goes by the dry weight */ b.draft = Math.min(b.draft, b.canoe + 0.2); for (const k of b.keel) k.a *= 0.06; this.base.mx *= 0.64; this.base.my *= 0.64; sim.R = b.loa / 2 + 1; s.p += 0.35 * (Math.sign(s.roll) || 1); this.hole(b.loa * 0.05, 0.05, 0.007, true); this.say('keel');
  }

  // ---- floating
  // righting arm against heel. Without a keel she is steady for a moment, past 50 degrees she goes all the way, and upside down she is steadier than ever. Water inside runs to the low side
  right(a) { if (this.keelless) return 0.42 * Math.sin(2 * a) - 0.3 * Math.sin(a); return righting(a) * (1 - 0.55 * clamp(this.sim.water / this.full, 0, 1)); }
  get limit() { return this.keelless ? 1e9 : 1.9; }
  // what the sea has to carry, newtons; and how much the bottom carries when she sits on it
  weight() { return ((this.sim.weigh ? 0 : this.sim.water) + this.sim.b.mass) * G; }
  prop(s) { if (this.dep == null || this.over) return 0; const g = this.dep + s.heave - this.sim.b.draft; return g < 0 ? clamp(-g / 0.12, 0, 1.4) * this.sim.b.mass * G * 0.8 - s.vHeave * this.sim.b.mass * 2.5 : 0; }

  step(dt) {
    const { sim } = this, s = sim.s, b = sim.b, p = sim.parts, c = sim.ctl, d = sim.depth; if (d < 90) this.dep = this.dep == null ? d : this.dep + (d - this.dep) * Math.min(1, dt * 5); this.poundT -= dt;
    // sails that are gone stay gone; torn ones pull with what is left
    if (p.mast <= 0) { c.mainUp = c.jibOut = false; s.main = s.jib = 0; } else { if (p.main < 0.1) c.mainUp = false; if (p.jib < 0.1) c.jibOut = false; }
    if (this.state === 'afloat') { this.rig(dt); this.pound(); this.grind(); this.leak(dt); this.turn(dt); if (sim.water >= this.full) { this.state = 'sinking'; this.sinkT = 0; const h = this.holes.reduce((m, q) => m + q.x * q.a, 0); this.low = h < 0 ? -1 : 1; this.drown(); this.say('sinking'); } } else this.sink(dt);
    if (!sim.weigh) { sim.mx = this.base.mx + sim.water; sim.my = this.base.my + sim.water * 0.6; }
    if (this.tow) { const l = Math.min(1, this.towK = (this.towK || 0) + dt * 0.3); sim.push(this.tow[0] * l, this.tow[1] * l, b.loa * 0.45, 0, 0.2); } else this.towK = 0;
  }
  rig(dt) {
    const { sim } = this, s = sim.s, p = sim.parts, up = Math.max(s.main, s.jib), V = s.aws || 0; if (p.mast <= 0) return;
    for (const k of ['main', 'jib']) if (s[k] > 0.25 && V > this.cloth) this.wear(k, (V / this.cloth - 1) * (s[k + 'Aoa'] < 5 ? 0.75 : 0.45) * dt); // a sail that flogs in a gale does not last
    const load = Math.abs(sim.F.sail || 0) * sim.b.loa * 0.5; if (up > 0.3 && load > this.stick) this.wear('mast', (load / this.stick - 1) * 0.9 * dt); if (Math.abs(s.roll) > 1.35) this.wear('mast', 0.3 * dt * (0.3 + up)); // the masthead is in the water
    for (const e of sim.events) if (e.t === 'gybe' && !e._w) { e._w = 1; if (e.v > 0.75 && V > 11) this.wear('mast', (e.v - 0.6) * (V / 14) * 0.45); }
  }
  // sitting on the bottom in a sea: lifted, dropped, lifted, dropped
  pound() {
    if (this.safe) return;
    const { sim } = this, s = sim.s; if (!sim.shoal || this.dep == null || this.over || this.poundT > 0 || s.vHeave > -0.22) return; if (this.dep + s.heave - sim.b.draft > 0) return; const v = Math.min(2, -s.vHeave), bed = this.bed = this.ground(), k = (BED[bed] || 0.3) / this.hard; this.poundT = 0.9;
    this.wear(this.keelless ? 'hull' : 'keel', 0.17 * k * v); this.wear('hull', 0.05 * k * v); this.wear('rudder', 0.05 * k * v); this.wear('mast', 0.03 * k * v); if (k > 0.5 && this.rnd() < 0.3 * v) this.hole((this.rnd() - 0.4) * sim.b.loa * 0.7, (this.rnd() < 0.5 ? -1 : 1) * sim.b.beam * 0.4, 0.003 + 0.006 * v);
    this.say('pound', { v: v * k, at: [s.x, s.z] }); sim.damage += Math.round(120 * k * v);
  }
  // held against a wall or a ship's side by the sea, every wave drags her up and down it
  grind() {
    if (this.safe) return;
    const { sim } = this, v = Math.abs(sim.s.vHeave); if (this.poundT > 0 || v < 0.55) return; for (const [o, c] of sim.contacts) if (HARD[o.kind] > 0.8 && (sim.time - c.h < 0.1 || (v > 1.1 && sim.time - c.f < 0.1))) { // the fenders take the ordinary chop
      const at = sim.q && [sim.q.cx, sim.q.cz], p = at ? sim.toBody(at[0], at[1]) : [0, sim.b.beam / 2]; this.poundT = 1.1; this.wear('hull', 0.022 * v / this.hard); this.wear('mast', 0.006 * v); if (sim.parts.hull < 0.75 && this.rnd() < 0.3) this.hole(clamp(p[0], -sim.b.loa * 0.4, sim.b.loa * 0.42), Math.sign(p[1] || 1) * sim.b.beam * 0.42, 0.003 + 0.004 * v); this.say('pound', { v: v * 0.6, at: at || [sim.s.x, sim.s.z] }); sim.damage += Math.round(70 * v); return; }
  }
  // through each hole with the difference between the levels inside and outside: orifice flow. Leaning away from a hole helps, less and less as she fills
  leak(dt) {
    if (this.safe) return;
    const { sim } = this, s = sim.s, wet = sim.water / (RHO * this.area * 0.8); let q = 0; for (const h of this.holes) { const under = clamp(0.12 + (h.keel ? 0.2 : 0) + sim.water / (RHO * this.area) + h.side * s.roll * sim.b.beam * 0.4 * (1 - sim.water / this.full), 0, 1.4), head = Math.max(0, under - Math.max(0, wet - 0.2)); h.in = h.a * (1 - 0.85 * h.plug) * 0.62 * Math.sqrt(2 * G * head) * RHO; q += h.in; }
    if (!this.over) for (const e of sim.events) if (!e._l) { if (e.t === 'slam' && e.v > 0.55) { e._l = 1; q += 70 * e.v / dt * (1 + sim.water / this.full); } else if (e.t === 'knockdown') { e._l = 1; q += 420 / dt; } }
    if (this.over) q = Math.min(q, 4); this.in = q; sim.water = clamp(sim.water + (q - (this.over ? 0 : this.pump)) * dt, 0, this.full + 1);
  }
  turn(dt) {
    const { sim } = this, s = sim.s, a = Math.abs(Math.atan2(Math.sin(s.roll), Math.cos(s.roll))); if (a > 1.25) { this.wetT += dt; if (this.wetT > 1.2) this.drown(); } else this.wetT = 0; if (this.over) return; if (this.keelless && a > 1.75) { this.over = true; this.drown(); this.wear('mast', 1); sim.b.ceH = 0.2; sim.lines.length = 0; sim.water = Math.max(sim.water, this.full * 0.25); this.say('capsize'); }
  }
  // down she goes, the holed end first, and lies over on the bottom. The masthead of a small boat still shows in ten metres
  sink(dt) {
    const { sim } = this, s = sim.s, b = sim.b; this.sinkT += dt; const D = this.dep ?? 8, floor = -Math.max(0.25, D - (this.over ? 0.75 : Math.min(b.draft, 0.75))), k = Math.min(1, this.sinkT / 9), v = -0.1 - 0.75 * k * k; if (this.state === 'sunk') { s.vHeave = 0; s.u *= 1 - 2 * dt; s.v *= 1 - 2 * dt; s.r *= 1 - 2 * dt; s.p = 0; return; }
    s.vHeave = v; s.heave = Math.max(floor, s.heave + v * dt); const near = clamp((s.heave - floor) / 2, 0, 1), lie = this.over ? Math.PI * Math.sign(s.roll || 1) : (this.fell || Math.sign(s.roll) || 1) * 0.62, m = Math.min(1, dt * 0.8); s.pitch += (-this.low * 0.42 * k * near - s.pitch) * m; s.vPitch = 0; s.roll += (lie * (1 - near) + (this.over ? lie * near : 0) - s.roll) * m; s.p = 0; s.u *= 1 - 0.6 * dt; s.v *= 1 - 0.6 * dt; s.r *= 1 - 0.6 * dt; sim.lines.length = 0;
    if (s.heave <= floor + 0.01 && this.sinkT > 6) { this.state = 'sunk'; this.say('sunk', { deep: D }); }
  }
}
