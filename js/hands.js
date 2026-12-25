// Your own hands on the boat, seen through your own eyes: what there is to take hold of, how the mouse becomes the pull of an arm, and where the hands are drawn.
// The strength, the friction and the consequences are in ropework.js; the eyes, the legs and the body are in pov.js.
//
//   hold E or the left button      take hold. A short press keeps hold until the next one
//   mouse towards you              pull, one arm's length after another. Away from you: reach for the next grip
//   right button                   let it slip through the hands
//   X                              let it go altogether
//   on a touch screen: tap to take hold and to let go, drag down to pull, and the buttons of touch.js for the rest
//
//   needs 0 | 1 | 2, side 'L' | 'R'   hands in use, for whoever wants to put a beer in the other one (party thread)
//   load 0 .. 1.5                     how hard it pulls, against what you can hold
import * as THREE from 'three';
import { Ropework, boomHit, ARM } from './ropework.js';
import { Rope } from './fx.js';
import { std, Builder } from './kit.js';
import { gripOf } from './grips.js';
import { DEV } from './device.js';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), clamp = (v, a, b) => Math.min(b, Math.max(a, v)), ease = v => v * v * (3 - 2 * v), pick = L => L[Math.floor(Math.random() * L.length)];
const ROPE = { userData: { grip: { how: 'round', r: 0.009, y: 0 } } }, BAR = { userData: { grip: { how: 'round', r: 0.02, y: 0 } } }; // what the fingers close around: a rope, a handle
const STROKE = 0.4, PULL = 0.0024, TWO = new Set(['mainUp', 'jibUp', 'chain', 'line', 'throw']);
const T = 'Toni', I = 'iris', VI = 'vida', N = 'fair', B = 'dark'; // whoever is not the captain has no name, only an id: coach.js
const SAY = {
  cough: [[B, 'It coughed. That is a good sign. For a smoker.'], [N, 'Harder! Like you mean it!'], [VI, 'My hairdryer starts on the first pull.'], [T, 'She is only warming up. So are you.']],
  started: [[T, 'There she goes. I never doubted the motor. You, a little.'], [N, 'It lives!']],
  missed: [[I, 'Nice throw. The fish have it now.'], [B, 'You threw that like a handbag.'], [T, 'The quay is the big grey thing.']],
  burn: [[N, 'Do you smell barbecue? That is his hands.'], [T, 'Let it slip before it takes the skin off!']],
  bonk: [[B, 'That is why they call it a boom.'], [VI, 'Are you okay? How many of me do you see?'], [T, 'The boom always wins.']],
  hoisted: [[VI, 'Look at that. Muscles!'], [T, 'Up she is. Now somebody bring that hero a beer.']],
  heap: [[T, 'Well. It is down.'], [I, 'I was sunbathing under that.']],
};

export class Hands {
  constructor(game) {
    this.game = game; this.needs = 0; this.side = 'R'; this.load = 0; this.g = null; this.phase = 0; this.rmb = false; this.told = {}; this.cool = {}; this.flow = 0;
    this.group = new THREE.Group(); this.tail = new Rope(this.group, '#d9c23a', 0.008); this.cast = new Rope(this.group, '#f3f1e8', 0.011); this.coil = this.makeCoil(); this.hook = this.makeAnchor(); this.fists = [];
    const el = this.el = document.createElement('div'); el.id = 'grip'; el.hidden = true; el.innerHTML = '<b></b><i><i></i></i><span></span>'; document.getElementById('app').append(el);
    this.touch = DEV.phone;
    addEventListener('keyup', e => { if (e.code === 'KeyE' || e.code === 'Enter') this.up(); }); addEventListener('mouseup', e => { if (e.button === 0) this.up(); if (e.button === 2) this.slip(false); }); addEventListener('mousedown', e => { if (e.button === 2 && this.on) this.slip(true); });
    addEventListener('contextmenu', e => { if (this.on) e.preventDefault(); }); addEventListener('blur', () => this.release()); addEventListener('wheel', e => { if (this.g?.rope) { if (e.deltaY > 0) this.pull(0.16); } }, { passive: true });
    addEventListener('keyup', e => { if (e.code === this.spent) this.spent = null; }, true);
    addEventListener('keydown', e => { if (e.code === this.spent) return void e.stopImmediatePropagation(); /* the X that let go does not also make you crouch */ if (e.repeat || !this.g) return; if (e.code === 'KeyX') { e.preventDefault(); e.stopImmediatePropagation(); this.spent = 'KeyX'; this.fling(); } else if ((e.code === 'KeyE' || e.code === 'Enter') && this.g.stuck) { e.preventDefault(); e.stopImmediatePropagation(); this.again(); } }, true);
    addEventListener('mousedown', e => { if (e.button === 0 && this.g?.stuck) { e.preventDefault(); e.stopImmediatePropagation(); this.again(); } }, true);
  }
  get pov() { return this.game.pov; }
  get on() { return !!(this.pov?.on && this.game.mode === 'play' && !this.game.paused && !this.game.pilot && this.pov.place !== 'away'); }
  makeCoil() { const B = new Builder(); for (let i = 0; i < 4; i++) { const P = []; for (let k = 0; k < 14; k++) { const a = k / 14 * Math.PI * 2; P.push([Math.cos(a) * (0.1 + i * 0.006), Math.sin(a) * (0.17 + i * 0.008), (i - 1.5) * 0.014]); } B.tube('rope', '#f3f1e8', P, 0.0085, 30, 5, true); } const m = B.mesh(); m.visible = false; return m; }

  makeAnchor() { const B = new Builder(), Z = '#a7afb3'; B.bar('metal', Z, [0, 0.03, 0], [0, -0.42, 0], 0.013, 0.016, 8); B.tube('metal', Z, [[-0.03, 0.03, 0], [-0.03, 0.09, 0], [0.03, 0.09, 0], [0.03, 0.03, 0]], 0.007, 10, 5); for (const s of [1, -1]) B.quad('metal', Z, [0, -0.44, 0], [s * 0.17, -0.38, 0.05], [s * 0.1, -0.2, 0.17], [0, -0.3, 0.06], [0, 0, -5]).quad('metal', '#8d969b', [0, -0.445, -0.004], [s * 0.17, -0.385, 0.046], [s * 0.1, -0.205, 0.166], [0, -0.305, 0.054], [0, 0, 5]); const m = B.mesh(); m.visible = false; return m; }

  // a new round: the same hands on other ropes
  begin(round, model) {
    this.release(); this.R = round; this.m = model; this.W = new Ropework(round); round.hands = this.W; this.was = null; this.shot = null; this.cast.hide(); this.tail.hide(); this.wasAt = null; model.body.add(this.group, this.coil, this.hook); this.places(); for (const t of this.mine || []) this.pov.things.remove?.(t.id); this.mine = []; const add = t => { this.mine.push(t); this.pov.things.add(t); };
    const P = this.P, c = round.sim.ctl, s = round.sim.s, E = 'hand:', rope = (id, at, label, when, o = {}) => add({ id: E + id, at, r: o.r || 2, label, when: () => this.free && when(), use: () => this.grab({ id, rope: true, kind: o.kind || id, label: o.name || id }) });
    rope('main', () => P.main, () => 'Main sheet', () => s.main > 0.1, { name: 'Main sheet' });
    rope('jib', () => P.jib[this.lee], () => 'Jib sheet', () => s.jib > 0.1, { name: 'Jib sheet' });
    if (P.kicker) rope('kicker', () => P.kicker, () => 'Kicker', () => s.main > 0.5, { name: 'Kicker' });
    if (P.backstay) rope('backstay', () => P.backstay, () => 'Backstay', () => s.main + s.jib > 0.5, { name: 'Backstay' });
    rope('mainUp', () => P.mainUp, () => s.main > 0.9 ? 'Main halyard' : s.main > 0.05 ? 'Main halyard, half way' : 'Hoist the main', () => true, { name: 'Main halyard' });
    rope('jibUp', () => P.jibUp, () => s.jib > 0.9 ? 'Jib halyard' : 'Hoist the jib', () => true, { name: 'Jib halyard' });
    rope('chain', () => P.bow, () => round.sim.anchor.mode === 'free' ? 'Grab the chain' : 'Anchor chain', () => !!round.sim.anchor, { name: 'Anchor chain', r: 2.1 });
    add({ id: E + 'anchor', at: () => P.bow, r: 2.1, label: () => 'Throw the anchor', when: () => this.free && !round.sim.anchor && round.sim.depth < 40, use: () => this.grab({ id: 'anchor', kind: 'anchor', label: 'Anchor' }) });
    for (const d of round.crew.defs) {
      const spot = () => this.cleat(d); rope(d.id, spot, () => d.name, () => !!round.crew.line(d.id), { kind: 'line', name: d.name });
      add({ id: E + 'throw:' + d.id, at: spot, r: 2.1, label: () => d.rule === 'buoy' ? 'Catch the buoy' : d.rule === 'lazy' ? 'Fish up the lazy line' : `Throw the ${d.name.toLowerCase()}`, when: () => this.free && !round.crew.line(d.id) && !round.crew.job && !!round.crew.cand[d.id], use: () => { if (d.rule === 'buoy' || d.rule === 'lazy') { const q = round.crew.request(d.id); if (q !== 'ok') this.game.input.tell('line', { id: d.id, result: q }); else round.crew.job.own = true; } else this.grab({ id: d.id, kind: 'throw', label: d.name, power: 0 }); } });
    }
    if (P.motor) add({ id: E + 'motor', at: () => c.run ? P.throttle() : P.motor, r: 2.1, label: () => c.run ? 'Motor' : 'Starter cord', when: () => this.free && round.sim.engineOk, use: () => this.grab(c.run ? { id: 'motor', kind: 'motor', label: 'Motor' } : { id: 'cord', kind: 'cord', label: 'Starter cord', out: 0, v: 0 }) });
  }
  get free() { return !this.g && this.on; }
  get lee() { return this.R.sim.s.awa > 0 ? 0 : 1; } // the working winch: 0 port, 1 starboard

  // where everything is on this boat, in the boat's own coordinates
  places() {
    const m = this.m, b = this.R.b, H = b.loa / 2, q = m.q, D = V;
    if (!q) { const foot = m.cabTop(0.7), z = -0.7; this.P = { main: D(0, 0.62, 2.98), mainLead: D(0, 0.3, 3.05), jib: [-1, 1].map(s => D(s * 0.86, 1.0, 1.62)), jibLead: [-1, 1].map(s => D(s * 0.86, 0.96, 1.62)), mainUp: D(0.05, foot + 1.25, z + 0.1), jibUp: D(-0.05, foot + 0.78, z + 0.1), mast: D(0, foot + 2.5, z + 0.08), kicker: D(0, foot + 0.3, z + 0.22), backstay: m.split ? m.split.clone() : null, bow: D(0, 1.12, -3.86), motor: D(-0.72, 1.16, H + 0.12), throttle: () => { m.ob.updateWorldMatrix(true, false); return m.body.worldToLocal(m.ob.localToWorld(D(0, 0.195, -0.41))); }, boom: { z: -0.62, y: m.boomY, E: m.E } }; return; }
    const wz = -(q.c0 + (q.c1 - q.c0) * 0.42), wy = q.sheer(q.c0) + 0.42, foot = m.r.foot, z = -m.r.mx; this.P = { main: D(0, m.sheetY + 0.3, m.sheetZ), mainLead: D(0, m.sheetY, m.sheetZ), jib: [-1, 1].map(s => D(s * (q.CW + 0.09), wy, wz)), jibLead: [-1, 1].map(s => D(s * (q.CW + 0.09), wy - 0.04, wz)), mainUp: D(0.08, foot + 1.35, z + 0.14), jibUp: D(-0.08, foot + 0.85, z + 0.14), mast: D(0, foot + 2.6, z + 0.12), bow: D(0, q.sheer(H) + 0.12, -H * 0.96), motor: null, throttle: null, boom: { z: z + 0.12, y: m.boomY, E: m.E } };
  }
  cleat(d) { const l = this.R.crew.line(d.id), sim = this.R.sim, bp = l?.bp || this.R.crew.cand[d.id]?.bp || sim.cl[d.from[0]], b = this.R.b, k = this.R.crew.defs.indexOf(d); return V(bp[1] * 0.97, b.freeStern + (bp[0] / b.loa + 0.5) * (b.freeBow - b.freeStern) + 0.1, -bp[0] + (d.rule === 'aft' ? 0.16 : d.rule === 'fwd' ? -0.16 : 0) + k * 0.001); }

  // ---- taking hold and letting go
  grab(g) {
    this.pov.release('tiller');     if (!this.on || this.g) return; const c = this.R.sim.ctl; this.g = { ...g, t: 0, w: 0, down: true, hand: this.handFor(g) }; this.phase = 0; if (g.rope) { this.W.take(g.id); this.W.held = g.id; } if (g.kind === 'motor') this.g.lever = c.lever;
    this.pov.claim('hands', { walk: false, look: (dx, dy) => this.move(dx, dy) }); this.count(this.g); this.side = this.g.hand;
  }
  // Two hands for the heavy ropes. A sheet makes do with one when the other holds a beer or the tiller, and then pulls at half strength
  count(g) { const steer = this.tillerHand; g.one = !TWO.has(g.kind) && (!!steer || this.busy || g.kind === 'motor' || g.kind === 'cord'); this.needs = g.one && !steer ? 1 : 2; }
  get tillerHand() { return this.pov.place === 'helm' && !this.R.b.wheel ? this.game.company.helmSide > 0 ? 'L' : 'R' : null; }
  // what the party has in your hands leaves one for the rope
  get busy() { const h = this.game.revel?.holding; return !!(h && (h.L || h.R)); }
  handFor(g) { const st = this.tillerHand; if (st) return st === 'L' ? 'R' : 'L'; const h = this.game.revel?.holding, at = this.where(g), me = this.pov.me; if (h && !!h.L !== !!h.R) return h.L ? 'R' : 'L'; if (!at || !me) return 'R'; const p = me.g.worldToLocal(this.m.body.localToWorld(at.clone())); return p.x < 0 ? 'L' : 'R'; }
  where(g) { const P = this.P; return g.kind === 'main' ? P.main : g.kind === 'jib' ? P.jib[this.lee] : g.kind === 'motor' ? P.throttle() : g.kind === 'cord' ? P.motor : null; }
  up() { const g = this.g; if (!g || g.stuck) return; if (g.t < 0.22) { g.stuck = true; return; } g.down = false; this.again(); }
  // the end of a hold: throw what is in the hand, or just open it
  again() { const g = this.g; if (!g) return; if (g.kind === 'throw') this.launch(); else if (g.kind === 'anchor') this.heave(); else this.release(); }
  // a tap on the glass has no key that comes up again: it takes hold, and the next one lets go, throws or drops
  tapped(had) { const g = this.g; if (!g) return; if (had) this.again(); else { g.down = false; g.stuck = true; } }
  release() { const g = this.g; if (!g) return; this.g = null; this.needs = 0; if (g.rope) { this.W.drop(g.id); this.W.held = null; } this.game.input.handSwing = 0; this.pov.release?.('hands'); this.tail.hide(); this.coil.visible = this.hook.visible = false; this.el.hidden = true; }
  slip(on) { this.rmb = on; const g = this.g; if (!g && this.pov) { if (on && this.pov.place === 'helm' && !this.pov.owner) this.pov.claim('tiller', { look: dx => this.steer(dx) }); else if (!on) this.pov.release('tiller'); } if (g?.rope) this.W.slip(g.id, on); }
  fling() { const g = this.g; if (!g) return; if (g.rope) { const v = g.id === 'mainUp' && this.R.sim.s.main > 0.5; this.W.fling(g.id); const run = this.W.run[g.id]; this.g = { ...g, rope: false }; this.release(); this.W.run[g.id] = run; this.W.held = null; if (v) this.say('heap', 40); } else if (g.kind === 'motor') { this.W.kill(); this.release(); } else this.release(); }

  // the mouse is the arm. Returns true when the movement was used up
  move(dx, dy) {
    const g = this.g; if (!g || this.game.paused) return false; const c = this.R.sim.ctl; if (this.touch) dy *= g.kind === 'motor' ? 1.4 : 2.5; // a thumb has less room than a mouse
    if (g.rope) { if (dy > 0 && !this.rmb) this.pull(dy * PULL); else this.phase += Math.min(0, dy * PULL * 0.4); return this.touch || Math.abs(dy) > Math.abs(dx) * 0.6; }
    if (g.kind === 'motor') { g.lever = clamp(g.lever - dy * 0.0032, -1, 1); const v = Math.abs(g.lever) < 0.09 ? 0 : g.lever; c.lever = v; this.game.input.moved = true; g.swing = clamp((g.swing || 0) + dx * 0.006, -1, 1); this.game.input.handSwing = Math.abs(g.swing) < 0.08 ? 0 : g.swing; return true; }
    if (g.kind === 'cord') { g.out = clamp(g.out + dy * PULL * 1.4, 0, 0.75); g.v = Math.max(g.v, dy > 0 ? dy * PULL * 1.4 * 60 : 0); return true; }
    return false; // a throw is aimed with the eyes
  }
  pull(m) { const g = this.g; if (!g?.rope) return; const one = g.one ? 0.5 : 1; this.W.pull(g.id, m * one); this.flow = Math.min(1, this.flow + m * 2); g.want = (g.want || 0) + m; }

  heave() { if (this.W.anchorOver()) { const p = this.m.body.localToWorld(this.P.bow.clone()); this.splash = { t: 0.5, x: p.x, z: p.z, r: 0.9 }; } this.release(); }
  launch() {
    const g = this.g, crew = this.R.crew, d = this.pov.dir, r = this.W.throwLine(g.id, d.x, d.z, clamp(g.power, 0.12, 1)); this.release(); if (r === 'ok') return; if (r === 'fast-moving' || r === 'busy') return this.game.input.tell('line', { id: g.id, result: r }); const q = this.W.shore; if (!q) return;
    this.shot = { t: 0, from: this.cleat(crew.def(g.id)).add(V(0, 0.9, 0)), to: q.land }; this.W.shore = null; this.splash = { t: 0.95, x: q.land[0], z: q.land[1], r: 0.5 };
  }
  say(k, cool = 25) { const t = this.game.round.time; if ((this.cool[k] ?? -99) + cool > t && this.cool[k] <= t) return; this.cool[k] = t; const L = SAY[k].filter(l => this.game.coach.post(l[0]) !== this.pov.id); this.game.coach.cue(L.length ? L : SAY[k]); }
  // for the thrown line in fx.js
  hand(id) { return this.pov?.on && this.R?.crew.job?.own && this.pov.me ? this.pov.me.hand('R', V()) : null; }

  // ---- every frame, after the people have moved and before the eyes look
  update(dt, t, ev) {
    const R = this.R; if (!R || !(dt > 0)) return; const sim = R.sim, s = sim.s, W = this.W, g = this.g, pov = this.pov, S = this.game.sound;
    if (g && (!this.on || g.id !== 'cord' && g.rope && !this.still(g))) this.release();
    const helm = pov?.on && pov.place === 'helm'; W.relieve(!!(pov?.on && !helm && !this.game.pilot && this.game.mode === 'play' && !(sim.lines.length && sim.sog < 0.3))); if (helm) { this.tiller(dt); this.stick(); }
    for (const e of ev) this.hear(e, S); if (pov?.on) this.head(dt); else this.was = null;
    if (this.splash && (this.splash.t -= dt) < 0) { const q = this.splash; this.splash = null; this.game.water.splash?.(q.x, q.z, q.r, 0.5); S.puff(520, 0.7, 0.5, 0.45, 'lowpass'); }
    this.m.low = g?.kind === 'motor' || g?.kind === 'cord'; this.arc(dt); this.flow = Math.max(0, this.flow - dt * 1.6); const h = this.g; if (!h) { this.needs = helm ? this.R.b.wheel ? 2 : 1 : 0; if (helm) this.side = this.tillerHand || 'L'; return; } h.t += dt; h.w = Math.min(1, h.w + dt * 5);
    if (h.rope) this.rope(h, dt, t, S); else this[h.kind](h, dt, t, S); if (this.g) this.panel(h);
  }
  // a hand round a rope or a handle: at, and the way the rope runs through it, both in the boat's coordinates
  fist(side, at, axis, grip, w, thick = false) { this.pov.hand(side, { at, grip, w }); if (axis) this.fists.push({ side, at, axis, grip, w, thick }); }
  // after pov.js has put the arms there: turn each wrist so that the rope runs through the fist, close the fingers on it, and move the arm to make up for it
  fit() {
    const me = this.pov?.me, L = this.fists; if (!L.length) return; this.fists = []; if (!me || !this.on) return; const Q = new THREE.Quaternion(), P = new THREE.Quaternion(), R = new THREE.Quaternion(), body = this.m.body; body.getWorldQuaternion(Q);
    for (const f of L) {
      const h = me.j['ha' + f.side], ax = f.axis.clone().applyQuaternion(Q), aim = f.at.clone(), G = gripOf(me.body, f.side, f.thick ? BAR : ROPE); if (me.body.holds) me.body.holds[f.side] = { fingers: G.fingers, w: clamp(f.grip, 0, 1) * f.w };
      for (let i = 0; i < 3; i++) {
        h.parent.updateWorldMatrix(true, false); h.parent.getWorldQuaternion(P); R.copy(P).multiply(h.quaternion); const z = V(0, 0, -1).applyQuaternion(R), a = z.dot(ax) < 0 ? ax.clone().negate() : ax, turn = new THREE.Quaternion().setFromUnitVectors(z, a), ang = 2 * Math.acos(clamp(Math.abs(turn.w), 0, 1)), lim = new THREE.Quaternion().slerp(turn, f.w * Math.min(1, 1.25 / (ang || 1)));
        h.quaternion.copy(P.clone().invert().multiply(lim.multiply(R))); h.updateWorldMatrix(false, true); if (i < 2) { aim.add(f.at).sub(body.worldToLocal(h.localToWorld(G.p.clone()))); const keep = h.quaternion.clone(); me.reach(f.side, aim, f.w); h.quaternion.copy(keep); } } }
    me.body.settle(0);
  }
  // A step towards what you work on, the body turned to it, and in the first moment the eyes go to the hands. After that they are your own again
  lean(g, p, dt, foot = p) { // foot: where the rope is made fast, which stays put while the hands move with you
    const pov = this.pov, me = pov.me; if (pov.place === 'helm' || !me) return; const dx = foot.x - me.pos.x, dz = foot.z - me.pos.z, d = Math.hypot(dx, dz) || 1;
    if (pov.place !== 'sit') { me.wantFace = Math.atan2(-dx, -dz); const up = g.id === 'mainUp' || g.id === 'jibUp', a = up ? 0.6 : g.id === 'main' || g.id === 'jib' ? 0.55 : g.rope ? 0.95 : 0.42, k = d < a ? d - a : Math.max(0, d - (g.rope && !up ? 1.2 : a)), v = Math.min(Math.abs(k), dt * 0.9) * Math.sign(k); if (Math.abs(k) > 0.02) { const x = me.pos.x + dx / d * v, z = me.pos.z + dz / d * v, y = pov.ground(-me.pos.z, me.pos.x), h = pov.ground(-z, x); if (!pov.solid(-z, x) && Math.abs(h - y) < 0.36) { me.pos.x = x; me.pos.z = z; me.pos.y += (h - me.pos.y) * Math.min(1, dt * 8); } } }
    const own = pov.owner; if (own?.name === 'hands') own.pose = !g.rope && pov.place !== 'sit' && p.y < me.pos.y + 0.95 ? 'stoop' : null; if (g.t > 0.9) return; const q = this.m.body.localToWorld(p.clone()).sub(pov.eye), e = pov.dir, wrap = a => Math.atan2(Math.sin(a), Math.cos(a)), k = 1 - Math.exp(-dt * 6); pov.turnTo = null; pov.yaw = wrap(pov.yaw + wrap(Math.atan2(-q.x, -q.z) - Math.atan2(-e.x, -e.z)) * k); pov.pitch = clamp(pov.pitch + (Math.atan2(q.y, Math.hypot(q.x, q.z)) - Math.asin(clamp(e.y, -1, 1))) * k, -1.4, 1.4);
  }
  still(g) { return g.kind === 'line' ? !!this.R.crew.line(g.id) : g.kind === 'chain' ? !!this.R.sim.anchor : true; }

  // Hand over hand. Each hand travels the length of an arm with the rope, lets go and comes back for more, half a stroke after the other
  rope(g, dt, t, S) {
    const W = this.W, P = this.P, id = g.id; this.load = W.load(id) / ARM; this.count(g); const run = W.run[id], v = this.get(g), d = g.last == null ? 0 : (v - g.last) * this.len(g); g.last = v;
    // the hands follow the rope that really came in, and a little of the strain when none does
    this.phase += (d > 0 ? d : run ? d * 0.8 : 0) / STROKE + (W.bank[id] > 0.02 && d < 1e-4 ? Math.sin(t * 9) * dt * 0.15 : 0); g.pullT = (g.pullT || 0) - dt; if (d > 1e-4 && Math.floor(this.phase * 2) !== g.beat) { g.beat = Math.floor(this.phase * 2); this.tick(g, S); }
    const [lead, dir, root = lead] = this.line(g), shake = clamp(this.load - 0.7, 0, 1) * 0.008, at = k => { const f = ((this.phase + k) % 1 + 1) % 1, pulling = f < 0.62, a = pulling ? ease(f / 0.62) : 1 - ease((f - 0.62) / 0.38), p = lead.clone().addScaledVector(dir, 0.16 + a * STROKE); if (!pulling) p.add(V(0.03, 0.045, 0).multiplyScalar(Math.sin((f - 0.62) / 0.38 * Math.PI))); p.x += Math.sin(t * 71 + k) * shake; p.y += Math.sin(t * 83 + k * 3) * shake; return [p, pulling ? 1 : 0.4]; };
    const both = !g.one, A = at(0), Z = at(0.5), O = g.hand, U = O === 'L' ? 'R' : 'L'; this.fist(O, A[0], dir, A[1], g.w); if (both) this.fist(U, Z[0], dir, Z[1], g.w); this.lean(g, lead.clone().addScaledVector(dir, 0.2 + STROKE / 2), dt, root);
    const far = both && Z[0].distanceTo(lead) > A[0].distanceTo(lead) ? Z[0] : A[0], end = far.clone().add(V(0.05, -0.5, 0.12)); this.tail.path((u, p) => { if (u < 0.6) p.lerpVectors(root, far, u / 0.6); else { const k = (u - 0.6) / 0.4; p.lerpVectors(far, end, k); p.x += Math.sin(k * 7 + t) * 0.03 * k; p.z += k * k * 0.08; } });
    this.tail.mesh.material.color.set(g.kind === 'chain' ? '#7d858a' : g.kind === 'main' ? '#d9c23a' : g.kind === 'jib' ? '#3a4d8f' : g.kind === 'mainUp' ? '#c8372d' : g.kind === 'jibUp' ? '#3355a8' : g.kind === 'kicker' ? '#d8722a' : '#f3f1e8');
    if (run && (g.hiss = (g.hiss || 0) - dt) <= 0) { g.hiss = 0.12; S.puff(g.kind === 'chain' ? 2600 : 1700, 1.2, 0.16, 0.1 + Math.min(0.2, this.load * 0.15)); }
  }
  get(g) { return g.kind === 'line' ? -(this.R.crew.line(g.id)?.rest || 0) : g.kind === 'chain' ? -(this.R.sim.anchor?.out || 0) : this.W.get(g.id); }
  len(g) { const k = this.R.b.loa / 8; return { main: 8, jib: 4.6, mainUp: 8.8, jibUp: 7.4, kicker: 1.4, backstay: 1.2 }[g.kind] * k || 1; }
  // where the rope comes from and which way it is pulled: towards the chest, or down the mast
  line(g) {
    const P = this.P, me = this.pov.me;
    if (g.kind === 'mainUp' || g.kind === 'jibUp') { const x = g.kind === 'mainUp' ? 0.03 : -0.03, y = this.m.body.worldToLocal(me.j.chest.getWorldPosition(V())).y + 0.46; return [V(P.mast.x + x, y, P.mast.z + 0.02), V(0, -1, 0.12).normalize()]; }
    const from = (g.kind === 'main' ? P.mainLead : g.kind === 'jib' ? P.jibLead[this.lee] : g.kind === 'chain' ? P.bow : P[g.kind]?.isVector3 ? P[g.kind] : this.cleat(this.R.crew.def(g.id))).clone(), c = this.m.body.worldToLocal(g.one ? me.j['sh' + g.hand].getWorldPosition(V()) : me.j.chest.localToWorld(V(0, 0.02, 0))), f = V(from.x - c.x, 0, from.z - c.z), n = f.length() || 1, to = c.addScaledVector(f, Math.min(g.one ? 0.14 : 0.24, n * 0.5) / n);
    const d = to.sub(from), l = d.length(); d.normalize(); return [from.clone().addScaledVector(d, Math.max(0, l - 0.16 - STROKE)), d, from];
  }
  tick(g, S) { const v = 0.05 + 0.08 * clamp(this.load, 0, 1); if (g.kind !== 'chain' && g.kind !== 'jib' && S.mix.shot('sails/pull', v * 2, { gap: .11 })) return; if (g.kind === 'chain') { S.puff(2700, 3, 0.07, 0.16); S.tone(900, 700, 0.05, 0.03, 'square'); } else if (g.kind === 'jib') for (let i = 0; i < 3; i++) S.puff(2300, 7, 0.03, 0.13, 'bandpass', i * 0.05); else S.puff(800, 1.4, 0.13, v, 'bandpass', 0, 0.03); if (this.load > 0.6) S.tone(190, 130, 0.22, 0.035, 'sawtooth', 0, 0.06); }

  motor(g, dt, t) { if (!this.R.sim.ctl.run) return this.release(); const p = this.P.throttle(), k = this.R.sim.s.rpm / 4000; this.count(g); p.x += Math.sin(t * 170) * 0.0025 * (0.4 + k); p.y += 0.02 + Math.sin(t * 143) * 0.002; this.load = Math.abs(this.R.sim.ctl.lever); this.fist(g.hand, p, V(-Math.sin(this.m.ob.rotation.y), 0.18, -Math.cos(this.m.ob.rotation.y)).normalize(), 0.95, g.w, true); this.lean(g, p, dt); }
  cord(g, dt, t, S) {
    const from = this.P.motor.clone().add(V(0, 0, -0.06)), d = this.m.body.worldToLocal(this.pov.me.j.chest.localToWorld(V(0, 0, -0.1))).sub(from).normalize(); if (g.out < 0.05 && !g.v) g.v = 0;
    if (g.out > 0.5 && !g.done) { g.done = true; const q = this.W.cord(g.v); if (q === 'weak' && !S.mix.shot('boat/weak', .25)) { S.puff(300, 1.5, 0.12, 0.14); S.tone(90, 60, 0.15, 0.08, 'triangle'); } if (q === 'on') return this.release(); } if (g.done || !g.down) { g.out -= dt * 2.2; if (g.out <= 0.04) { g.out = 0; g.v = 0; g.done = false; } }
    this.count(g); this.load = g.out; const p = from.clone().addScaledVector(d, 0.05 + g.out * 0.75); this.fist(g.hand, p, V(1, 0, 0), 1, g.w, true); this.lean(g, from, dt); this.tail.path((u, q) => q.lerpVectors(from, p, u)); this.tail.mesh.material.color.set('#22262a');
  }
  throw(g, dt, t) { // swinging the coil while the button is down
    g.power = Math.min(1, g.power + dt / 1.3); const me = this.pov.me, sw = Math.sin(g.t * (4 + g.power * 3)), at = (x, y, z) => this.m.body.worldToLocal(me.j.chest.localToWorld(V(x, y, z))); const r = at(0.3, 0.02 + sw * 0.1, 0.02 + g.power * 0.12 - sw * 0.24), l = at(-0.2, -0.1, -0.36); this.needs = 2; this.load = g.power; this.fist('R', r, null, 0.9, g.w); this.fist('L', l, null, 0.8, g.w);
    this.coil.visible = true; this.coil.position.copy(r).y -= 0.17; this.coil.rotation.set(sw * 0.5, this.pov.yaw || 0, 0); const to = this.cleat(this.R.crew.def(g.id)); this.tail.path((u, p) => { if (u < 0.5) p.lerpVectors(r, l, u * 2); else p.lerpVectors(l, to, u * 2 - 1); p.y -= Math.sin((u * 2 % 1) * Math.PI) * 0.12; }); this.tail.mesh.material.color.set('#f3f1e8');
  }
  anchor(g, dt) { const k = ease(clamp(g.t / 0.7, 0, 1)), a = this.P.bow, me = this.pov.me, c = this.m.body.worldToLocal(me.j.chest.localToWorld(V(0, -0.12, -0.42))), p = a.clone().lerp(c, k * 0.8); this.needs = 2; this.load = 0.5; for (const [s, x] of [['L', -0.1], ['R', 0.1]]) this.fist(s, p.clone().add(V(x * 0.35, s === 'L' ? 0 : -0.16, 0)), V(0, 1, 0), 0.9, g.w, true); this.lean(g, a, dt); this.hook.visible = true; this.hook.position.copy(p); this.tail.path((u, q) => q.lerpVectors(p, a, u)); this.tail.mesh.material.color.set('#7d858a'); }

  // At the helm the rudder talks back: a hard-pressed boat pulls the tiller out of straight, and the mouse with the right button pushes it
  tiller(dt) { const sim = this.R.sim, s = sim.s, c = sim.ctl, I = this.game.input, f = this.W.helmLoad, busy = I.on('KeyA', 'KeyD', 'ArrowLeft', 'ArrowRight') || I.held.helm || this.rmb && !this.g; this.helmPull = clamp(f / 260, 0, 1.4); if (!busy && f > 60 && s.stw > 0.8) { const lee = Math.atan2(s.leeway + s.r * this.R.b.rudX, s.stw) / this.R.b.rudderMax; c.wheel += clamp(lee - c.wheel, -1, 1) * clamp((f - 60) / 900, 0, 0.3) * dt; } }
  // fingers round the loop at the end of the tiller extension; the boat has already put the hand there
  stick() { const loop = this.m.ext?.userData.loop, side = this.tillerHand, me = this.pov.me; if (!loop || !side || !me || me.moving || me.via > 0 || this.pov.arms[side].w > 0.3) return; loop.updateWorldMatrix(true, false); const a = this.m.body.worldToLocal(loop.localToWorld(V(0, 0.115, 0))), b = this.m.body.worldToLocal(loop.localToWorld(V(0.1, 0.115, 0))); this.fists.push({ side, at: a, axis: b.sub(a).normalize(), grip: 1, w: 1 }); }
  // the tiller goes where the hand goes, so the bow goes the other way; a wheel turns like a wheel
  steer(dx) { if (!this.on || this.pov.place !== 'helm' || !this.rmb || this.g) return false; const c = this.R.sim.ctl, k = this.R.b.wheel ? 1 : -1; this.game.input.mid = false; this.game.input.moved = true; c.wheel = clamp(c.wheel + k * dx * 0.0035 / (1 + (this.helmPull || 0)), -1, 1); return true; }

  // the boom and your head share the same air
  head(dt) {
    const s = this.R.sim.s, b = this.P.boom, w = this.was; this.was = s.boom; if (w == null || s.main < 0.03 || this.pov.place === 'away') return; const p = this.m.body.worldToLocal(this.pov.eye.clone()), v = boomHit([p.x, p.y + 0.06, p.z], w, s.boom, dt, b); if (v < 0.7) return;
    const k = clamp(v / 7, 0.12, 1); this.R.sim.events.push({ t: 'bonk', v: k }); this.release(); if (this.game.sound.mix.shot('boat/bonk', .2 + k * .5)) return this.say('bonk', 20); this.game.sound.tone(330, 180, 0.35, 0.5 * k + 0.1, 'triangle'); this.game.sound.puff(700, 2, 0.1, 0.5); this.say('bonk', 20);
  }
  arc(dt) {
    const q = this.shot; if (!q) return this.cast.hide(); q.t += dt; if (q.t > 2.6) { this.shot = null; return this.cast.hide(); } const to = this.m.body.worldToLocal(V(q.to[0], 0, q.to[1])), k = clamp(q.t / 0.95, 0, 1), back = clamp((q.t - 1.5) / 1.1, 0, 1), len = k * (1 - back); this.cast.path((u, p) => { const w = u * len; p.lerpVectors(q.from, to, w); p.y += 5 * w * (1 - w) * (1 - ease(k)) + (k < 1 ? 0.6 * w * (1 - w) : 0); });
  }
  hear(e, S) {
    if (e.t === 'cough' && S.mix.shot('boat/cough', .4)) return this.say('cough', 6);
    if (e.t === 'burn' && S.mix.shot('sails/rope_burn', .25)) return this.say('burn', 30);
    if (e.t === 'whizz') { for (let i = 0; i < 5; i++) S.puff(1500 + i * 180, 1.4, 0.16, 0.2, 'bandpass', i * 0.09); } else if (e.t === 'cough') { for (let i = 0; i < 4; i++) S.tone(70 - i * 6, 45, 0.09, 0.32, 'sawtooth', i * 0.09); S.puff(400, 0.8, 0.5, 0.2, 'lowpass'); this.say('cough', 6); } else if (e.t === 'started') { for (let i = 0; i < 7; i++) S.tone(60 + i * 7, 50, 0.07, 0.3, 'sawtooth', i * 0.06); this.say('started', 60); } else if (e.t === 'stopped') S.tone(80, 30, 0.5, 0.25, 'sawtooth');
    else if (e.t === 'hoisted') { S.tone(240, 170, 0.18, 0.16, 'triangle'); S.puff(900, 2, 0.12, 0.3); this.say('hoisted', 120); } else if (e.t === 'burn') { S.puff(3200, 1, 0.35, 0.3); this.say('burn', 30); } else if (e.t === 'missed' && e.own) this.say('missed', 8);
  }

  // one line at the bottom while you hold something: what it is, how hard it pulls, and the first few times how to let go
  panel(g) {
    const e = this.el, k = clamp(this.load, 0, 1), n = this.told[g.kind] || 0; if (!g.told) { g.told = true; this.told[g.kind] = n + 1; } e.hidden = false; const put = (q, v) => { if (q.textContent !== v) q.textContent = v; }; put(e.children[0], g.label); e.children[1].firstChild.style.transform = `scaleX(${k.toFixed(2)})`; e.classList.toggle('hot', this.load > 1);
    const tip = this.touch ? (g.rope ? this.load > 1.25 ? 'Too much for two hands. Let it slip, or turn her into the wind' : 'Drag down to pull. Tap to let go' : { throw: 'Look at the cleat and tap to throw', anchor: 'Tap to drop it', motor: 'Drag: throttle and steering. Tap to let go', cord: 'Drag down, fast' }[g.kind]) : g.rope ? this.load > 1.25 ? 'Too much for two hands. Let it slip, or turn her into the wind' : 'Mouse towards you pulls. Right button lets it slip. X lets go' : { throw: 'Look at the cleat. Let go to throw', anchor: 'Let go to drop it', motor: 'Mouse forward and back: throttle. Sideways: steer. X stops it', cord: 'Rip it towards you, fast' }[g.kind]; put(e.children[2], this.told[g.kind] < 4 || this.load > 1.25 ? tip : '');
  }
}
