// Over the side in first person: jumping and diving, falling in, swimming among the waves, holding your breath, being left behind and climbing back up the ladder.
// It takes the body over from pov.js for as long as you are off your feet, moves the eye itself in the water and hangs the body underneath.
//
//   jump(style?)      run to the rail and go in: 'leap', 'dive', 'bomb', 'back'; without a style the keys held at the rail decide
//   phase             null on board, or 'walk' 'wind' 'air' 'sea' 'climb'
//   wet, under        in the water; metres the eye is below the surface (negative above)
//   breath            1 .. 0;   pos, vel   the eye in world metres and its speed through the water
//   fetch             true while the crew turns round to pick you up;   call()   shout for them
//   board()           up the ladder, when you are close enough
import * as THREE from 'three';
import { bedAt } from './deep.js';
import { DEV } from './device.js';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), clamp = (v, a, b) => Math.min(b, Math.max(a, v)), wrap = a => Math.atan2(Math.sin(a), Math.cos(a)), ease = (dt, k) => 1 - Math.exp(-dt * k), S = (a, b, v) => { v = clamp((v - a) / (b - a), 0, 1); return v * v * (3 - 2 * v); }, rnd = (a, b) => a + Math.random() * (b - a);
const FLOAT = 0.13, HOLD = 48, SPEED = 1.05, FAST = 1.75, KEYS = { leap: 'You jump', dive: 'You dive', bomb: 'Bomb!', back: 'Backflip!' };
const LINES = {
  cheer: [['Nace', 'That is a ten from me!'], ['Vida', 'How is it? Is it cold?'], ['Bine', 'Leave some sea for the rest of us!'], ['Iris', 'My drink is full of salt water now.']],
  gone: [['Vida', 'Man overboard! Keep pointing, turn her round!'], ['Bine', 'We lost one! Engine on, go back!'], ['Nace', 'Hold on, we are coming! Do not go anywhere!']],
  here: [['Iris', 'Engine is off. The ladder is at the stern!'], ['Nace', 'Taxi! Up the ladder at the back.']],
  back: [['Vida', 'You missed a round. Drink up.'], ['Bine', 'Look what the sea spat out.'], ['Iris', 'You are dripping on my towel.']],
  jelly: [['Nace', 'That was a jellyfish. They only want a hug.']],
};

export class Swimmer {
  constructor(game) { this.G = game; this.pov = game.pov; this.phase = null; this.pos = V(); this.vel = V(); this.o = {}; this.reset(); this.pov.listen('overboard', e => this.fall(e.v)); this.pov.listen('frame', e => this.after(e.dt)); this.pov.listen('exit', () => this.quit()); this.pov.mods.push((r, dt) => this.head(r, dt)); this.pov.listen('enter', () => { if (this.pov.me.free) this.adopt(); }); }
  reset() { this.phase = null; this.breath = 1; this.under = -9; this.tilt = this.roll = this.flip = 0; this.lie = this.dunk = this.sting = 0; this.fetch = this.fetched = false; this.lost = 0; this.hang = V(0, 0.7, 0); this.exhale = 2; this.t = 0; this.wade = 0; this.stroke = 0; }
  round() { this.reset(); const P = this.pov; P.things.add({ id: 'ladder', world: true, at: () => this.ladderAt(0.35), r: 1.9, label: () => this.G.round.sim.sog > 1.3 ? 'The boat is too fast to climb aboard' : 'Climb aboard', when: () => this.phase === 'sea', use: () => this.board() }); }
  get wet() { return this.phase === 'sea'; }
  get sim() { return this.G.round.sim; }
  get party() { return this.G.party; }
  say(L) { this.party.say(L.filter(l => { const p = Object.entries(this.G.company.people).find(([, q]) => q.o.name === l[0]); return p && p[0] !== this.pov.id && !this.party.sw[p[0]]; })); }
  level(x, z) { return this.party.level(x, z); }
  ladderAt(y = 0) { const s = this.party.step, p = this.sim.toWorld(-this.G.company.D.H - 0.15, s.y); return V(p[0], this.level(p[0], p[1]) + y, p[1]); }

  // ---- off the boat
  jump(style = null) {
    const P = this.pov, G = this.G, me = P.me; if (!P.on || this.phase || me.free) { if (this.wet) this.call(); return; } const D = G.company.D, spot = this.rail(); if (!spot) { this.party.say(this.party.lines?.shallow); return; }
    if (P.place === 'helm' || P.place === 'sit') P.up(); this.reset(); this.style = style; this.phase = 'walk'; this.side = spot.side; G.party.sw[P.id] = this.w = { ph: 'walk', t: 0, side: spot.side, mine: true, far: 0, x: 1e9 }; this.claim(true); me.gaze = null; me.hurry = true; me.walk(D.route([me.pos.x, me.pos.y, me.pos.z], spot.sp), spot.sp); P.turnTo = -spot.sp[3]; G.ui.toast?.('At the rail: W dives, S flips backwards, X bombs');
  }
  // the nearest place at the rail with deep, open water below it, on the side you look at if you look at one
  rail() {
    const P = this.pov, D = this.G.company.D, sim = this.sim, p = P.me.pos, lx = -Math.sin(P.yaw), out = []; for (const side of [1, -1]) for (let k = -0.3; k < 0.45; k += 0.12) { const x = D.H * k, e = D.edge(x); let ok = true; for (const o of [1.2, 2.4, 3.6]) { const q = sim.toWorld(x, side * (e + o)); if (!this.party.open(q[0], q[1], 0.6)) { ok = false; break; } } if (ok) out.push([Math.hypot(-p.z - x, (p.x - side * e) * 0.8) - side * lx * 1.6, { side, x, sp: [side * (e - 0.12), D.dk(x), -x, side * Math.PI / 2, 'stand', 0] }]); } return out.sort((a, b) => a[0] - b[0])[0]?.[1];
  }
  claim(eye) { this.pov.claim('swim', { walk: false, look: true, eye: eye && this.phase !== 'walk' && this.phase !== 'wind', things: this.phase === 'sea', update: dt => this.update(dt) }); }
  fall(v) { if (this.phase === 'sea' || this.phase === 'air') return true; const P = this.pov; if (P.me.free) return false; this.reset(); this.phase = 'wind'; this.G.party.sw[P.id] = this.w = { ph: 'walk', t: 0, side: Math.sign(P.me.pos.x) || 1, mine: true, far: 0, x: 1e9 }; this.fell = true; this.launch('leap', v); this.say(LINES.gone); return true; }
  adopt() { const P = this.pov, w = this.party.sw[P.id]; if (!w || w.ph === 'climb') return; this.reset(); w.mine = true; this.w = w; this.phase = 'sea'; this.eyeOf(P.me, this.pos); this.vel.set(0, 0, 0); P.eye.copy(this.pos); this.claim(true); }
  // looking through other eyes again: the body swims on by itself
  quit() { const w = this.w; if (this.phase && w) { if (this.phase === 'walk' || this.phase === 'wind') delete this.party.sw[this.pov.id]; else if (this.phase !== 'climb') Object.assign(w, { mine: false, ph: 'in', act: 'idle', home: true, at: 0, t: 0, sp: 0, lie: this.lie, v: [0, 0, 0], stay: 0 }); } if (this.pov.me) this.pov.me.spin = 0; this.phase = null; this.fetch = false; this.w = null; }

  launch(style, v = null) {
    const P = this.pov, me = P.me, G = this.G; me.hurry = false; const yaw = P.yaw; me.face = me.wantFace = this.fell ? me.face : -this.w.side * Math.PI / 2; this.style = style; this.party.launch(P.id, style === 'back' ? 'back' : style, v); this.w.mine = true; const u = this.w.v; this.phase = 'air'; this.t = 0; this.face0 = me.face; this.vel.set(u[0], u[1], u[2]); if (!v) { const d = [-Math.sin(me.face), -Math.cos(me.face)], k = { dive: 0.7, bomb: 0.3, back: 0.1, leap: 0.4 }[style]; this.vel.x += d[0] * k; this.vel.z += d[1] * k; if (style === 'back') this.vel.y += 0.7; }
    const drop = me.pos.y - this.level(me.pos.x, me.pos.z); this.T = (this.vel.y + Math.sqrt(this.vel.y ** 2 + 19.62 * Math.max(0.2, drop - 0.2))) / 9.81; P.turnTo = null; this.gap = null; this.claim(true); G.sound.whoosh?.(this.T); this.fell = false; this.fast = this.sim.sog > 1.6;
  }
  eyeOf(me, out) { const d = me.dim; me.g.updateWorldMatrix(true, true); return me.j.head.localToWorld(out.set(0, d.eye[1] - d.head[1], d.eye[2] - d.head[2] - 0.05)); }

  // ---- every frame, before the people move
  update(dt) {
    const P = this.pov, me = P.me, w = this.party.sw[P.id]; this.t += dt; if (!w && this.phase) { this.landed(); return; } this.w = w;
    if (this.phase === 'walk') { if (P.move.up < 0) this.held = 'bomb'; else if (P.move.f > 0.3) this.held = 'dive'; else if (P.move.f < -0.3) this.held = 'back'; else this.held = null; if (!me.moving) { this.phase = 'wind'; this.t = 0; me.pose = 'crouch'; } else if (this.t > 15) this.cancel(); return; }
    if (this.phase === 'wind') { me.pose = 'crouch'; const m = P.move; if (m.up < 0) this.held = 'bomb'; else if (m.f > 0.3) this.held = 'dive'; else if (m.f < -0.3) this.held = 'back'; if (this.t > 0.38) { const s = this.style || this.held || (P.pitch < -0.75 ? 'dive' : 'leap'); this.G.ui.toast?.(KEYS[s]); this.launch(s); } return; }
    if (this.phase === 'air') return this.fly(dt, me);
    if (this.phase === 'sea') { this.swim(dt, me); this.rescue(dt); return; }
    if (this.phase === 'climb') { const st = this.party.step, z = this.G.company.D.H + 0.06, y = me.pos.y + 0.42, k = Math.sin(this.t * 5.5) * 0.14; if (this.t < 2) for (const [q, e] of [['L', -1], ['R', 1]]) P.hand(q, { at: V(st.y + e * 0.15, Math.min(st.low + 0.09, y + e * k), z), grip: 0.95 }); this.under = this.pov.eye.y - this.level(P.eye.x, P.eye.z) > 0 ? -1 : 0; }
  }
  cancel() { const P = this.pov; delete this.party.sw[P.id]; this.phase = null; this.w = null; P.release('swim'); }

  fly(dt, me) {
    const P = this.pov, p = me.pos, v = this.vel, u = clamp(this.t / this.T, 0, 1), st = this.style, f = this.face0; v.y -= 9.81 * dt; p.addScaledVector(v, dt);
    me.pose = st === 'dive' ? u > 0.12 ? 'dive' : 'leap' : st === 'bomb' ? u > 0.15 ? 'bomb' : 'leap' : st === 'back' ? u > 0.1 && u < 0.78 ? 'bomb' : 'leap' : 'leap'; me.spin = st === 'dive' ? -2.65 * S(0.08, 0.95, u) : st === 'back' ? 2 * Math.PI * S(0.08, 0.92, u) : st === 'bomb' ? 0.25 * u : 0; me.face = me.wantFace = f;
    this.flip = me.spin; const c = Math.cos(me.spin), s = Math.sin(me.spin), h = 0.71 * me.K, fx = -Math.sin(f), fz = -Math.cos(f); this.pos.set(p.x + fx * (0.12 * c - h * s), p.y + h * c + 0.12 * s, p.z + fz * (0.12 * c - h * s)); this.gap ||= P.eye.clone().sub(this.pos); this.gap.multiplyScalar(Math.exp(-dt * 9)); P.eye.copy(this.pos).add(this.gap);
    const lv = this.level(this.pos.x, this.pos.z), low = st === 'dive' ? this.pos.y - 0.5 : p.y - 0.15; this.under = lv - this.pos.y; if (low < lv && this.t > 0.15) this.plunge(me);
  }
  plunge(me) {
    const v = this.vel, st = this.style, k = { dive: 0.6, bomb: 1.5, back: 1.1, leap: 0.95 }[st] || 1, G = this.G; this.party.hit(me.pos.x, me.pos.z, k, [v.x, v.y, v.z]); this.party.lift(0.12); this.phase = 'sea'; this.t = 0; this.into = st; if (st === 'dive') this.pov.pitch = clamp(this.pov.pitch + this.flip * 0.42, -1.3, 0.2); else if (st === 'bomb') v.y *= 0.62; this.flip = 0; me.spin = st === 'dive' ? -1.2 : 0; this.lie = st === 'dive' ? 1 : 0; this.eyeOf(me, this.hang).sub(me.pos);
    v.x *= 0.7; v.z *= 0.7; this.claim(true); this.burst = 0.7; this.big = 0.8 + k * 0.7; G.deep.fizz = clamp(0.45 + 0.55 * k, 0, 1.15); G.sound.plunge?.(k); if (this.fast) this.say(LINES.gone); else if (Math.random() < 0.8) setTimeout(() => { if (this.wet) this.say(LINES.cheer); }, 2600); this.hinted ||= (setTimeout(() => { if (this.wet) G.ui.toast?.(DEV.phone ? 'Left thumb swims, look down to dive. The ladder is at the stern' : 'W to swim, look down to dive, Space up, X down. The ladder is at the stern'); }, 2200), true);
  }

  swim(dt, me) {
    const P = this.pov, G = this.G, R = G.round, sim = this.sim, p = this.pos, v = this.vel, m = P.move, env = R.env, t = env.t, sea = G.water.waves, o = sea ? sea.sample(p.x, p.z, t, this.o) : Object.assign(this.o, { h: 0, vx: 0, vy: 0, vz: 0, sx: 0, sz: 0, fold: 0 }), deep = o.h - p.y, D = Math.max(0, deep), yaw = P.yaw, cp = Math.cos(P.pitch), sp = Math.sin(P.pitch), fx = -Math.sin(yaw), fz = -Math.cos(yaw); this.under = deep;
    // the water itself: waves carry you round in circles that shrink with depth, and the current carries all of it
    const kz = sea ? (2 * Math.PI / Math.max(1.2, sea.tp)) ** 2 / 9.81 : 1, fade = Math.exp(-kz * D), st = env.streamAt(p.x, p.z), out = this.breath <= 0, diving = !out && (m.up < 0 || m.f > 0 && P.pitch < -0.42 || D > 0.35 && m.f > 0 && P.pitch < 0.1), below = D > 0.3;
    // swimming: along the view under water, flat along the surface above it. Strokes come in pushes
    const top = (m.run ? FAST : SPEED) * (below ? 1.1 : 1), str = me.t * (m.run ? 0.95 : 0.62); this.stroke += ((Math.hypot(m.f, m.s) > 0.1 ? 1 : 0) - this.stroke) * ease(dt, 4); const cyc = str % 1, push = 0.72 + 0.75 * this.stroke * (S(0.32, 0.45, cyc) * S(0.75, 0.55, cyc) + S(0.84, 0.93, cyc) * S(1, 0.96, cyc)), fresh = this.t < 1.1 && !!this.into, free = below || diving || fresh, f = m.f * (m.f < 0 ? 0.5 : 1) * top * push, r = m.s * top * 0.6; let wx = fx * f * (free ? cp : 1) - fz * r, wy = free ? sp * f : 0, wz = fz * f * (free ? cp : 1) + fx * r; if (m.up) wy += m.up * (m.up > 0 ? 1.15 : 0.95); if (out) wy = 1.5; else if (diving && !below) wy = Math.min(wy, -0.9);
    const quick = Math.hypot(v.x, v.y, v.z), drag = fresh ? 0.7 + 0.4 * quick : 1.35 + 0.55 * quick; v.x += (wx - v.x) * ease(dt, drag); v.z += (wz - v.z) * ease(dt, drag); const lift = fresh ? 0 : below || diving ? clamp(0.6 - 0.1 * D, -0.25, 0.6) * (this.t < 3 ? 1.6 : 1) : 0; // full lungs float, but less and less the deeper you are
    if (free && (below || wy < 0 || fresh)) v.y += (wy + (m.up || Math.abs(wy) > 0.2 ? 0 : lift) - v.y) * ease(dt, drag); else { const rest = o.h + FLOAT + 0.025 * Math.sin(t * 2.1) - 0.05 * this.stroke; v.y += ((rest - p.y) * 17 - v.y * 5.2) * dt; }
    // a crest that breaks goes over your head
    this.dunk = Math.max(0, this.dunk - dt); this.cool = Math.max(0, (this.cool || 0) - dt); if (sea && !this.cool && D < 0.4 && sea.hsAt(p.x, p.z) > 0.65 && o.fold > sea.slope * sea.q * 1.5 && o.h > 0) { this.cool = rnd(4, 8); this.dunk = 1.3; v.y -= 1.6; v.x += sea.dir[0] * 1.9; v.z += sea.dir[1] * 1.9; this.breath = Math.max(0.12, this.breath - 0.12); this.air(40, 0.5, false, 1.4); G.deep.fizz = 0.8; G.sound.plunge?.(0.8); this.party.fx.spray(p.x, o.h, p.z, sea.dir[0], sea.dir[1], 40, 1.3); }
    p.x += (v.x + o.vx * fade + st[0]) * dt; p.z += (v.z + o.vz * fade + st[1]) * dt; p.y += (v.y + o.vy * fade) * dt; this.solid(p, v, o.h);
    // breath
    if (deep > 0.02) { const work = 1 + 0.6 * Math.min(1, quick) + (m.run ? 0.9 : 0); this.breath = Math.max(0, this.breath - dt / HOLD * work); this.exhale -= dt; if (this.exhale < 0) { this.exhale = rnd(2.4, 4.2); this.air(9, 0.05, true); G.sound.bubble?.(1); } this.held_ = (this.held_ || 0) + dt; } else { if (this.held_ > 1.2) { this.gasped = t; G.sound.gasp?.(clamp(1.1 - this.breath, 0.3, 1)); this.air(0); } this.held_ = 0; this.breath = Math.min(1, this.breath + dt / 5); } if (this.burst > 0) { this.burst -= dt; this.air(Math.round(700 * dt * this.burst * this.big), 0.55, false, 1.5); }
    G.deep.dim = clamp((0.3 - this.breath) / 0.3, 0, 1) * 0.85;
    // somebody soft was here first
    if (!this.sting && deep > 0.1 && G.deep.sting(p.x, p.y, p.z)) { this.sting = 9; v.multiplyScalar(-0.6); this.party.sfx.push({ t: 'woo', fem: !!me.o.fem }); this.say(LINES.jelly); } this.sting = Math.max(0, this.sting - dt);
    // the body: upright to tread water, stretched out to swim, along the view when under
    const go = this.stroke, lie = clamp(go * (m.f > -0.2 ? 1 : 0) + (below && this.t > 0.8 ? 0.35 : 0), 0, 1) * (this.wade > 0.5 ? 0 : 1); this.lie += (lie - this.lie) * ease(dt, 3); const flat = this.lie > 0.5; me.pose = this.t < 0.5 && this.into !== 'dive' ? me.pose : flat ? 'breast' : 'tread'; me.wantFace = me.face + clamp(wrap(yaw - me.face), -1.4, 1.4); const tip = flat ? free ? P.pitch : -0.05 : below ? P.pitch * 0.25 : 0; me.spin += (tip - me.spin) * ease(dt, 3.5);
    P.eye.copy(p); me.pos.copy(p).sub(this.hang); if (this.w) { this.w.far = Math.hypot(p.x - sim.s.x, p.z - sim.s.z); this.w.ph = 'in'; }
    this.tilt += ((this.dunk > 0 ? Math.sin(this.dunk * 7) * 0.35 : 0) - this.tilt) * ease(dt, 6); const across = o.sx * -fz + o.sz * fx; this.roll += ((below ? -m.s * 0.12 : -Math.atan(across) * 0.45) + (this.dunk > 0 ? Math.sin(this.dunk * 5) * 0.4 : 0) + 0.025 * go * Math.sin(str * 6.283) - this.roll) * ease(dt, 4);
  }
  air(n, spread = 0.1, mouth = false, big = 1) { if (n <= 0) return; const p = this.pos, P = this.pov, v = this.vel, c = Math.cos(P.pitch), x = -Math.sin(P.yaw) * c, z = -Math.cos(P.yaw) * c, y = Math.sin(P.pitch), k = mouth ? 0.16 : 0.5; this.G.deep.bubbles(p.x + x * k, p.y + y * k - (mouth ? 0.11 : 0.05), p.z + z * k, n, spread, mouth ? [x * 0.5 + v.x, 0.1 + v.y, z * 0.5 + v.z] : [v.x * 0.5, v.y * 0.45, v.z * 0.5], big); }

  // the bottom, the hull, quays and other boats
  solid(p, v, surf) {
    const G = this.G, H = G.round.H, sim = this.sim, D = G.company.D, b = G.round.b, bed = bedAt(H, p.x, p.z), stand = bed + 1.62 * this.pov.me.K; let min = bed + 0.4; const was = this.wade; this.wade = clamp((stand - (surf - 0.35)) * 3, 0, 1); if (this.wade > 0.5 && this.pov.move.up >= 0) min = Math.min(stand, surf + 1.2); if (p.y < min) { p.y += (min - p.y) * (min - p.y > 0.3 ? 0.12 : 1); if (v.y < 0) v.y = 0; } if (H.depth && H.depth(p.x, p.z) < 0.35 && this.last) { p.x = this.last.x; p.z = this.last.z; v.x *= 0.2; v.z *= 0.2; } else (this.last ||= V()).copy(p);
    const q = sim.toBody(p.x, p.z), L = D.H + 0.3, y = p.y - sim.s.heave, hull = -(b.canoe || 0.35); if (Math.abs(q[0]) < L) {
      const hw = D.edge(clamp(q[0], -D.H + 0.05, D.H - 0.05)) + 0.3; if (Math.abs(q[1]) < hw && y > hull - 0.32 && y < 1) { const side = hw - Math.abs(q[1]), down = y - (hull - 0.32), aft = Math.min(L - q[0], L + q[0]); if (down < side && down < 0.35) { p.y -= down; if (v.y > 0) v.y = 0; } else { const w = aft < side ? sim.toWorld(Math.sign(q[0]) * L, q[1]) : sim.toWorld(q[0], (Math.sign(q[1]) || 1) * hw), k = 0.35; const dx = (w[0] - p.x) * k, dz = (w[1] - p.z) * k; p.x += dx; p.z += dz; } this.bump(sim); }
      else if (y <= hull && y > -(b.draft || 1.9) - 0.15 && q[0] > -0.35 && q[0] < 0.95 && Math.abs(q[1]) < 0.3) { const w = sim.toWorld(q[0], (Math.sign(q[1]) || 1) * 0.3); p.x = w[0]; p.z = w[1]; }
    }
    if ((this.scan = (this.scan || 0) - 1) < 0) { this.scan = 20; this.near = H.obstacles.filter(o => o.pts && Math.hypot(o.cx - p.x, o.cz - p.z) < o.R + 4); } for (const o of this.near) { if (o.kind === 'raft' && p.y < surf - 1.1 || o.kind === 'boat' && p.y < surf - 1.3) continue; const P = o.pts; let inn = false, best = 1e9, bx = 0, bz = 0; for (let i = 0, j = P.length - 1; i < P.length; j = i++) { const [ax, az] = P[i], [cx, cz] = P[j]; if (az > p.z !== cz > p.z && p.x < (cx - ax) * (p.z - az) / (cz - az) + ax) inn = !inn; const ux = cx - ax, uz = cz - az, t = clamp(((p.x - ax) * ux + (p.z - az) * uz) / (ux * ux + uz * uz || 1), 0, 1), x = ax + ux * t, z = az + uz * t, d = Math.hypot(p.x - x, p.z - z); if (d < best) { best = d; bx = x; bz = z; } } if (!inn && best > 0.32) continue; const d = best || 1e-3, k = inn ? -(best + 0.32) / d : (0.32 - best) / d; p.x += (p.x - bx) * k; p.z += (p.z - bz) * k; }
  }
  bump(sim) { if (this.knock > 0 || sim.sog < 1.5) return; this.knock = 1; this.dunk = 1; this.G.sound.plunge?.(0.6); setTimeout(() => { this.knock = 0; }, 1500); }

  // ---- the crew comes back for you
  call() { this.party.sfx.push({ t: 'woo', fem: !!this.pov.me.o.fem }); this.lost = 99; }
  rescue(dt) { // sails down, engine on, round in a circle and stop beside you. Not in a demo, not at anchor or tied up
    const G = this.G, sim = this.sim, s = sim.s, c = sim.ctl, p = this.pos, dx = p.x - s.x, dz = p.z - s.z, d = Math.hypot(dx, dz), can = !G.pilot && !sim.lines.length && !sim.anchor; if (!can) { this.fetch = false; return; }
    if (!this.fetch) { this.lost = d > 13 && sim.sog > 0.7 || d > 18 ? this.lost + dt : Math.max(0, this.lost - dt); if (d < 13 && s.gear !== 0) c.lever = 0; if (this.lost > 2.5) { this.fetch = true; this.lost = 0; this.say(LINES.gone); } return; }
    c.mainUp = false; c.jibOut = false; const side = Math.sign(this.beam ||= sim.toBody(p.x, p.z)[1]) || 1, nx = dx / (d || 1), nz = dz / (d || 1), ax = p.x + nz * side * 4.2, az = p.z - nx * side * 4.2, err = wrap(Math.atan2(ax - s.x, -(az - s.z)) - s.h), hard = sim.near.some(o => o.kind !== 'raft');
    const blow = clamp((Math.hypot(...sim.env.windAt(s.x, s.z)) - 6) / 8, 0, 1); if (blow && !hard && d > 9.5) { const e2 = 1 - Math.exp(-dt * 1.2); s.r += (clamp(err * 0.7, -0.45, 0.45) - s.r) * e2 * blow; s.u += ((Math.abs(err) > 1.2 ? 0.9 : clamp(d * 0.14, 1.1, 3)) - s.u) * e2 * blow; s.v += -s.v * e2 * 0.5 * blow; } // no small boat gets her head through a gale on her own engine: the game leans on her, or you would never see them again
    if (d > 9.5) { c.wheel = clamp(err * 1.6, -1, 1); c.lever = hard ? 0.15 : Math.abs(err) > 1.2 ? 0.32 + 0.68 * blow : clamp((d - 8) * 0.03 + 0.14 + 0.35 * blow, 0.14, 0.55 + 0.45 * blow); } else { c.wheel = 0; c.lever = s.u > 0.5 ? -0.4 : 0; if (sim.sog < 0.6 + blow * 1.2) { c.lever = 0; this.fetch = false; this.beam = 0; this.fetched = true; this.say(LINES.here); } }
  }

  // ---- back up the ladder
  board() { const P = this.pov, me = P.me, p = this.pos; if (this.phase !== 'sea') return; if (this.sim.sog > 1.3) { this.party.say(this.party.lines?.fastJump); return; } if (p.distanceTo(this.ladderAt(0)) > 2.2) return; me.spin = 0; this.G.deep.dim = 0; this.w.mine = false; this.party.up(P.id, this.w); this.phase = 'climb'; this.t = 0; P.turnTo = wrap(-this.sim.s.h); this.claim(false); P.cut = false; this.sim.ctl.lever = 0; this.G.sound.gasp?.(0.5); }
  landed() { const P = this.pov; P.release('swim'); this.phase = null; this.w = null; this.under = -9; this.breath = 1; this.say(LINES.back); this.party.lift(0.05); }

  // where the head really is on the body, for hanging the body under the eye in the next frame
  after(dt) { if (this.phase !== 'sea') return; const me = this.pov.me, h = this.eyeOf(me, this._h ||= V()).sub(me.pos); const back = this.lie * 0.07; h.x -= Math.sin(this.pov.yaw) * back; h.z -= Math.cos(this.pov.yaw) * back; this.hang.lerp(h, this.t < 0.1 ? 1 : ease(dt, 14)); }
  head(rig, dt) {
    if (!this.phase) return; const calm = this.G.calm; if (Math.abs(this.pov.pitch) < 0.002) rig.pitch += 0.003; /* a dead level eye makes some renderers lose the depth of the long flat triangles below it */ if (this.phase === 'air') { const st = this.style; if (st === 'dive') rig.pitch += this.flip * 0.42; else if (st === 'back' && !calm) rig.pitch += this.flip; rig.fov += 9 * S(0, 0.5, this.t / this.T); } if (this.phase === 'sea') { if (this.into) rig.fov += 9 * Math.exp(-this.t * 3); rig.roll += this.roll * (calm ? 0.3 : 1); rig.pitch += this.tilt * (calm ? 0.2 : 1); if (this.under > 0) rig.fov -= 4; }
  }
}
