// Puts a scenario together: harbour, wind, boat, crew and goal. No graphics here, so it runs in Node for testing.
import { BOATS } from './boats.js';
import { fitOut, WAVES } from './workshop.js';
import { Env } from './env.js';
import { Sea } from './sea.js';
import { Sim } from './physics.js';
import { buildHarbour } from './harbour.js';
import { Crew, Goal } from './crew.js';
import { Mate } from './mate.js';

export const DT = 1 / 120;
const norm = a => (a % 360 + 360) % 360;
export class Round {
  // wind: { true: compass degrees or from: local degrees, wind, gust, shift, stream, waves } overrides the scenario's weather, any part of it.
  // kit: what the workshop put on her (workshop.js). round.b is this round's own copy of the boat record
  constructor(sc, { boat = 'pi702', wind = null, t0 = 20, from = null, kit = null } = {}) {
    this.sc = sc; this.b = fitOut(BOATS[boat], kit); this.b.keel = this.b.keel.map(k => ({ ...k })); /* a wreck changes them */ const sea = WAVES[this.b.kit.waves]; /* what breaks today is whole again tomorrow */ const venue = (from && sc.startVenue?.[from]) || sc.venue; this.from = from;
    this.H = buildHarbour(this.b, 5 + sc.id.length * 7, venue, !!sc.far); const rot = this.rot = this.H.frame.rot;
    const w = { ...sc.wind, stream: sc.stream || 0, race: sc.race || null, ...(wind || {}) }; if (wind?.from == null) w.from = norm((wind?.true ?? sc.wind.true) - rot); if (sc.far || sc.free) w.coast = this.H.frame;
    const o = sc.setup(this.H, this.b, { from, wind: w.from }); this.o = o; const g = o.goal, L = this.b.loa;
    this.H.finish([[o.start.x, o.start.z, L * 0.9], ...(g.x != null ? [[g.x, g.z, L * 0.7]] : []), ...(o.clear || [])], { far: !!sc.far });
    this.env = new Env({ ...w, t0 }); this.env.sea = new Sea({ from: w.from, wind: this.env.mean, frame: this.H.frame, scale: w.waves ?? 1, hs: sea.hs, tp: sea.tp }); for (let i = 0; i < 200; i++) this.env.step(0.1); if (w.rise) this.env.arrive(w.rise);
    this.sim = new Sim({ boat: this.b, world: this.H, env: this.env, start: o.start }); this.b = this.sim.b; if (this.b.kit.people) this.sim.people = this.b.kit.people;
    if (sc.noEngine) { this.sim.engineOk = false; this.sim.s.rpm = 0; }
    this.crew = new Crew(this.sim, this.H, o.rig, { lazyX: o.lazyX }); if (o.lines) this.crew.setup(o.lines);
    this.goal = new Goal(g); this.time = 0; this.done = false; this.track = []; this.trackT = 0; this.maxSog = 0; this.moves = 0; this._g = 0; this._c = 0; this.autoTrim = !!sc.trim; // true, or 'main' or 'jib' when the crew has only that sheet
    if (sc.easy) { this.mate = new Mate(this); this.sim.wreck.safe = true; } // free mode: somebody does the work, and nothing breaks
    this.hands = null; // js/ropework.js, while somebody works the boat by hand
  }
  get heading() { return norm(this.sim.s.h * 57.29578 + this.rot); } // true
  get windFrom() { return norm(this.env.dirNow() + this.rot); }
  step(dt = DT) {
    if (this.autoTrim) this.trim(dt); if (this.sim.ctl.dump && (!this.autoTrim || this.autoTrim === 'jib')) this.sim.ctl.dump = Math.max(0, this.sim.ctl.dump - 20 * dt); this.hands?.step(dt); this.mate?.step(dt);
    this.env.step(dt); this.sim.step(dt); this.crew.step(dt); this.time += dt; this.maxSog = Math.max(this.maxSog, this.sim.sog);
    if (this.sim.s.gear !== this._g) { if (this.sim.s.gear) this.moves++; this._g = this.sim.s.gear; }
    this.trackT -= dt; if (this.trackT <= 0) { this.trackT = this.sc.far ? 1 : 0.5; const s = this.sim.s; this.track.push([this.time, s.x, s.z, s.h, this.sim.sog]); }
    this._c += dt; if (this._c > 0.045) { if (!this.done && this.goal.check(this.sim, this.crew, this._c)) this.done = true; this._c = 0; }
  }
  // The crew on the sheets: keep the sails just past luffing
  trim(dt) { const s = this.sim.s, c = this.sim.ctl; if (s.main + s.jib < 0.2) return; const A = Math.abs(s.awa) * 57.2958; const up = c.wheel * Math.sign(s.awa) > 0.5; // helm hard over towards the wind: she is trying to tack
    if (this.sim.time > 2 && s.gear === 0 && (A < 26 && s.stw < 0.75 || up && A < 38 && s.stw < 1.1)) c.backJib ||= Math.abs(c.wheel) > 0.5 && A < 38 ? Math.sign(c.wheel) : -s.side; else if (A > 40 || s.stw > 1.3 || s.gear) c.backJib = 0; // the crew holds the jib out so that it pushes the bow the way the helm wants to go, and keeps at it until she sails again
    const F = this.sim.flow, who = this.autoTrim, heel = Math.abs(s.roll), lie = Math.max(0, heel - 0.62) * 1.6, step = (v, w) => v + Math.max((heel > 0.55 ? -1.1 : -0.28) * dt, Math.min(0.2 * dt, Math.min(1, Math.max(0, w - lie)) - v));
    if (who !== 'jib') { const off = -c.wheel * Math.sign(s.awa), d = Math.min(35, Math.max(0, heel - 0.37) * 110 + (A < 75 ? Math.max(0, off - 0.3) * 60 : 0)); c.dump = (c.dump || 0) + Math.max(-9 * dt, Math.min(28 * dt, d - (c.dump || 0))); } // leaning too far, or the helm wants to bear away and the main holds her up: spill wind from the main first
    const sheet = s.main > 0.2 ? 1 - (F.want('main') - 4) / 78 : 1 - (F.want('jib') - 11) / 69, jib = 1 - (F.want('jib') - 11) / 69;
    if (who !== 'jib') c.sheet = step(c.sheet, sheet); if (c.jibSheet != null && who !== 'main') { c.jibSheet = step(c.jibSheet, who === true ? c.sheet : jib); if (who === true && Math.abs(c.jibSheet - c.sheet) < 0.01) c.jibSheet = null; } }
  score() {
    const s = this.sim, w = s.wreck, broke = w.lost || w.holes.length || Object.keys(s.parts).some(k => s.parts[k] < 0.7 && (k !== 'foils' || s.b.foil)), bill = Math.round((w.state === 'afloat' && !w.over ? s.damage : 0) / 10) * 10 + (broke ? w.bill : 0), par = this.sc.par || 120;
    const hull = s.hits.filter(h => h.hull && h.v > 0.05).length, over = this.time / par;
    let stars = 3; if (bill > 60 || s.maxImpact > 0.42 || over > 1.6) stars = 2; if (bill > 700 || s.maxImpact > 0.9) stars = 1; if (bill > 6000) stars = 0; if (this.goal.g.type === 'rescue' && !w.lost) stars = Math.max(1, stars); if (this.goal.g.type === 'survive') stars = w.lost ? 1 : bill > 6000 ? 2 : 3; // coming home is the exercise
    return { stars, bill, time: this.time, par, maxImpact: s.maxImpact, hull, shifts: this.moves, maxSog: this.maxSog, worstLine: s.worstLine, hits: s.hits };
  }
}
