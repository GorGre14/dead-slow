// What people do when it goes wrong: thrown off by a knock, bailing, plugging holes with whatever is soft, jumping ship, sitting on the upturned hull, waving, and being fetched.
// wreck.js breaks the boat, party.js swims, rescue.js drives the boat that comes. This decides who does what, and what is said about it. Nobody drowns in this game.
//   call()            the radio call (Shift+H). Answers false when there is nothing to call about
//   cast              castaways of an exercise: ids of people who start in the water and are to be fetched
//   hud, heads        for the screen: what to show in the panel, and who is in the water where
//   focus             where the camera should look when there is no boat left to look at
import * as THREE from 'three';
import { Builder, std } from './kit.js';
import { RescueBoat } from './rescue.js';
import { WreckView, upturned, ring } from './wreck-view.js';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), clamp = (v, a, b) => Math.min(b, Math.max(a, v)), rnd = (a, b) => a + Math.random() * (b - a), pick = L => L[Math.floor(Math.random() * L.length)], S = (a, b, v) => { v = clamp((v - a) / (b - a), 0, 1); return v * v * (3 - 2 * v); }, wrap = a => Math.atan2(Math.sin(a), Math.cos(a));
const T = 'Toni', I = 'iris', D = 'vida', N = 'fair', B = 'dark', K = 'Koper Rescue'; // ids, only the captain has a name: coach.js
const SAY = {
  crash: [[T, 'That rock is not on my chart!'], [B, 'We have stopped. Why have we stopped?'], [N, 'I flew! Did anybody see me fly?'], [I, 'Toni! You said you know every rock!'], [T, 'Everybody still here? Count yourselves.']],
  thrown: [[T, 'People in the water! Turn her round, engine in neutral when you get there!'], [I, 'They went over! Keep pointing at them!'], [B, 'Two seconds ago he was holding my beer!']],
  hole: [[T, 'There is a hole in my boat. There is a HOLE in my BOAT!'], [N, 'Good news, we have a swimming pool.'], [D, 'Why are my feet wet?'], [B, 'I found the leak. It is all of it.']],
  bail: [[T, 'Buckets! Everybody bails!'], [N, 'I have never bailed this fast for anyone.'], [I, 'Less talking, more bucket!']],
  plug: [[N, 'I am sitting on the hole. Do not make me laugh.'], [B, 'Plugged it with my towel. My good towel!'], [T, 'Who gave up a cushion? You are a hero.']],
  mast: [[T, 'The mast! There goes the MAST!'], [B, 'So. We are a motorboat now.'], [T, 'That was six thousand euros going over the side.']], rip: [[T, 'There goes the sail. Listen to that. That is the sound of money.'], [N, 'It is not torn, it is ventilated.']],
  keel: [[T, 'We left the keel on the rock. That is bad. That is very bad.'], [B, 'Is a boat supposed to feel this light?']], drowned: [[T, 'The engine is drinking sea water.'], [N, 'Even the engine is drunk.']], pound: [[T, 'She is on the rocks! Hold on!'], [I, 'Get us OFF this!']],
  capsize: [[T, 'She is going over! Jump! JUMP!']], sinking: [[T, 'Abandon ship! Leave the vodka! LEAVE THE VODKA!'], [T, 'She is going! Everybody off. Captain last.']], sunk: [[T, 'Goodbye, my blue girl.'], [B, 'Well. The parking problem is solved.'], [N, 'Is the bar still open?'], [T, 'Two metres of rust and love. Gone.']],
  adrift: [[N, 'I spy with my little eye something beginning with W.'], [B, 'If anybody finds a flip-flop, left foot, forty-four.'], [D, 'My phone is in there. Forty photos of my lunch.'], [I, 'Hold on to each other. And to the crate. Mostly the crate.'], [T, 'Nobody panic. I have done this before. Twice.'], [N, 'The speaker still works! It is a miracle!']],
  perch: [[B, 'Best seat in the house.'], [N, 'Technically we are still on board.']], ring: [[T, 'Ring! Grab the ring!'], [I, 'Ring is in the water, hold on tight!']], back: [[N, 'I am back. What did I miss?'], [T, 'Towel for the hero. And hands off the wheel.'], [D, 'Never. Do. That. Again.']],
  joke: [[K, 'You have run out of ice. That is not an emergency, Blue Balls.'], [K, 'Channel sixteen is not for song requests.'], [K, 'Say again? No, we will not bring beer.']],
  call: [[T, 'Mayday, mayday, mayday! This is sailing boat Blue Balls!'], [K, 'Say again the name of your vessel?'], [T, 'BLUE. BALLS.'], [K, 'We are sorry to hear that. Boat is on its way.']], phone: [[T, 'Phone still works. Mayday, this is Toni, we are swimming.'], [K, 'Toni. Again?']],
  coming: [[I, 'Blue light! I can see a blue light!']], here: [[K, 'Good evening, sailors. One at a time, please.'], [K, 'Swim to the side, we pull you in. Bottles stay in the sea.']], help: [[K, 'Pump is coming across. Who parked this?']], tow: [[K, 'Towline is on. Do not steer, please. You have done enough.']], bye: [[K, 'You are afloat, more or less. Straight to the yard with her!']], home: [[K, 'All on board, everybody counted. Who wants tea?'], [T, 'Does anybody know a cheap boat?']],
  fetch: [['lana', 'You came! We have been singing for two hours!'], ['zala', 'Our boat is upside down. It was not like that before.'], ['neza', 'Is that music? They have MUSIC!']], got: [['lana', 'I love you all. Who are you?'], ['neza', 'Is there vodka on this rescue?'], ['zala', 'Best rescue ever. Is the captain single?'], [T, 'Welcome on board Blue Balls. Yes, really.'], [B, 'Five minutes ago we were sad. Look at us now!']],
};
function pail() { const G = new Builder(); G.bar('matte', '#d5302a', [0, -0.2, 0], [0, 0.04, 0], 0.1, 0.135, 16); G.bar('matte', '#8e1c18', [0, 0.036, 0], [0, 0.045, 0], 0.12, 0.12, 16); G.tube('metal', '#c9ced2', [[-0.13, 0.03, 0], [-0.1, 0.14, 0], [0.1, 0.14, 0], [0.13, 0.03, 0]], 0.006, 14, 5); return G.mesh(); }

export class Sos {
  constructor(R, company, model, scene, height) {
    Object.assign(this, { R, C: company, m: model, P: company.party, height }); const P = this.P; P.sos = R.sos = R.goal.sos = this; this.group = new THREE.Group(); scene.add(this.group); this.w = R.sim.wreck; this.view = new WreckView(R, model, this.group, height, () => P.flow); this.boat = null; this.called = false; this.said = {}; this.q = []; this.off = []; this.t = 0; this.pails = {}; this.hud = { on: false }; this.heads = []; this.lostT = 0; this.cast = []; this.home = this.safe = false; this.flares = []; this.slots = {};
    this.buoy = ring(); this.buoy.visible = false; this.cord = new THREE.Mesh(new THREE.CylinderGeometry(0.009, 0.009, 1, 5), std({ color: '#f6f7f5', roughness: 0.9 })); this.cord.visible = false; this.group.add(this.buoy, this.cord); const o = R.o.cast; if (o) this.castaways(o);
  }
  // ---- an exercise with somebody else's trouble in it: their boat is upside down, they sit on it or swim beside it
  castaways({ x, z, ids, h = 0.6 }) {
    const P = this.P, U = upturned(); this.raft = { g: U.group, x, z, h, slots: U.slots }; this.group.add(U.group); this.floatRaft(0.1); ids.forEach((id, i) => { const p = P.people[id]; if (!p) return; this.cast.push(id); p.loose(true); P.group.add(p.g); const a = i * 2.1, q = [x + Math.cos(a) * 2.8, z + Math.sin(a) * 2.8]; p.pos.set(q[0], this.height(...q) - 0.56 * p.K, q[1]); P.sw[id] = { ph: 'in', t: 0, at: 0, act: 'wave', sp: 0, v: [0, 0, 0], side: 1, stay: 1e9, cast: true, far: 99, slot: i < U.slots.length - 1 ? i : -1 }; if (i < U.slots.length - 1) P.sw[id].ph = 'perch'; });
  }
  floatRaft(dt) { const r = this.raft; if (!r) return; const w = this.P.wind; r.x += (this.P.flow[0] + w[0] * 0.012) * dt; r.z += (this.P.flow[1] + w[1] * 0.012) * dt; const S0 = Math.sin(r.h), C = Math.cos(r.h), f = this.height(r.x + S0 * 2.5, r.z - C * 2.5), a = this.height(r.x - S0 * 2.5, r.z + C * 2.5), p = this.height(r.x - C, r.z - S0), q = this.height(r.x + C, r.z + S0); r.g.position.set(r.x, (f + a) / 2 - 0.12, r.z); r.g.rotation.set(Math.atan2(f - a, 5) * 0.9, -r.h, -Math.atan2(p - q, 2) * 0.6, 'YXZ'); r.g.updateMatrixWorld(true); }

  // ---- talk
  line(k, wait = 0) { const L = SAY[k]; if (!L) return; let f = L.filter(l => !(this.said[k] || []).includes(l)); if (!f.length) f = L; const l = pick(f); (this.said[k] ||= []).push(l); this.q.push({ t: wait, l }); }
  radio(k) { if (this.R.done) return; this.line(k, 0.4); }
  once(k, every = 1e9, wait = 0) { const c = this.cool ||= {}; if (c[k] !== undefined && this.t - c[k] < every) return; c[k] = this.t; this.line(k, wait); }
  // where help is needed: the middle of those in the water when the boat is gone, else the boat
  where() { const P = this.P, L = this.w.lost ? P.swimmers : []; if (!L.length) return [this.R.sim.s.x, this.R.sim.s.z]; let x = 0, z = 0; for (const id of L) { x += P.people[id].pos.x; z += P.people[id].pos.z; } return [x / L.length, z / L.length]; }
  get focus() { if (!this.w.lost) return null; const b = this.boat, n = this.P.swimmers.length; if (b && b.ph !== 'launch' && b.ph !== 'coming' && Object.keys(b.seats).length > n) return [b.x, b.z]; return n ? this.where() : null; }
  get trouble() { const { w, R, P } = this, s = R.sim; return w.hurt || w.lost || s.shoal || s.parts.mast <= 0 || s.parts.engine <= 0 || s.parts.rudder <= 0 || !s.engineOk || P.swimmers.some(id => P.sw[id].sos || P.sw[id].far > 25) || this.cast.some(id => P.sw[id]); }
  get busy() { return this.w.hurt || this.w.lost || this.R.sim.shoal && this.R.sim.wreck.poundT > 0; }

  call(quiet = false) {
    if (this.called || this.R.done) return false; if (!this.trouble) { this.once('joke', 5); return false; } this.called = true; this.flare(); if (quiet) SAY.phone.forEach((l, i) => this.q.push({ t: i * 3.2, l })); else SAY.call.forEach((l, i) => this.q.push({ t: i * 2.9, l })); this.boat = new RescueBoat(this.R, this.group, { height: this.height, party: this.P, sos: this }); if (this.R.sc.id === 'rocks' && !this.w.lost) this.boat.wait = 42; return true;
  }
  flare() { const at = this.where(), y = this.height(...at) + 2, m = new THREE.Sprite(new THREE.SpriteMaterial({ map: this.boat?.blue.material.map || null, color: new THREE.Color(6, 0.7, 0.35), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending })); m.material.map = Sos.glow ||= (() => { const c = document.createElement('canvas'); c.width = c.height = 64; const x = c.getContext('2d'), g = x.createRadialGradient(32, 32, 1, 32, 32, 31); g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(0.18, 'rgba(255,255,255,.8)'); g.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = g; x.fillRect(0, 0, 64, 64); return new THREE.CanvasTexture(c); })(); m.position.set(at[0], y, at[1]); m.scale.setScalar(4); this.group.add(m); this.flares.push({ m, v: 26, t: 0 }); (this.out ||= []).push({ t: 'flare' }); }

  // ---- over the side
  throwOff(id, v, quiet = true) { const P = this.P; if (P.sw[id]?.mine || !this.w.lost && v && this.player?.(id, v)) return; /* the player swims for himself: swimmer.js */ if (P.sw[id] && !['walk', 'wind', 'climb'].includes(P.sw[id].ph)) return; delete P.sw[id]; P.overboard(id, v, quiet); if (P.sw[id]) P.sw[id].sos = true; }
  events(ev) {
    const { P, C } = this, sim = this.R.sim; for (const e of [...ev]) {
      if (e.t === 'crash') { C.shock = 1.6; C.scan = 0; const L = P.aboard.sort(() => Math.random() - 0.5).slice(0, e.n); for (const id of L) { const l = Math.hypot(...e.dir) || 1, k = clamp(l, 2.2, 5); this.throwOff(id, [e.dir[0] / l * k + rnd(-1.2, 1.2), e.dir[1] / l * k + rnd(-1.2, 1.2)]); } P.lift(-0.3); if (L.length) this.once('thrown', 6); else this.once('crash', 8); }
      else if (e.t === 'hole') { this.once('hole', 40); C.scan = 0; } else if (e.t === 'plug') this.once('plug', 12); else if (['mast', 'keel', 'drowned'].includes(e.t)) { this.once(e.t); if (e.t === 'mast') { C.duck = 1.6; C.shock = 0.9; } } else if (e.t === 'rip') this.once('rip', 20); else if (e.t === 'pound') { this.once('pound', 25); if (!this.w.lost && e.v > 0.8 && Math.random() < 0.25 && P.aboard.length > 2) P.fall(); }
      else if (e.t === 'capsize') { this.once('capsize'); const sd = Math.sign(sim.s.roll) || 1, a = sim.toWorld(0, 0), b = sim.toWorld(0, sd); for (const id in P.people) this.throwOff(id, [(b[0] - a[0]) * rnd(1.5, 4) + rnd(-1, 1), (b[1] - a[1]) * rnd(1.5, 4) + rnd(-1, 1)]); this.gone(); }
      else if (e.t === 'sinking') { this.once('sinking'); this.off = [...P.aboard, 'tony'].map((id, i, L) => ({ id, t: 0.5 + i * 0.42 + (id === 'tony' ? 0.6 : 0) })); this.gone(); } else if (e.t === 'sunk') this.once('sunk', 1e9, 1.5);
    }
    if (this.w.lost) for (const id in P.sw) if (P.sw[id].ph === 'climb' || P.sw[id].ph === 'walk' || P.sw[id].ph === 'wind') this.throwOff(id, null);
  }
  gone() { for (const o of this.P.boxes) o.visible = false; if (this.P.on) this.P.tune = 'blue'; } // the speaker floats. See wreck-view.js

  // ---- on board: who bails and who sits on the hole. put() as in company.js
  plan(put, W) {
    const { w, C, P } = this, D = C.D; this.bail = []; if (!w.hurt || w.lost) return; C.busy(); const L = C.hands.filter(id => !P.away(id) && (!W[id] || W[id].pose === 'brace')), open = w.holes.some(h => h.plug < 1), take = () => L.shift(); if (L.length > 1 && open) { const id = take(), h = w.holes.filter(q => q.plug < 1).sort((a, b) => b.a - a.a)[0], x = clamp(h.x, -D.H * 0.75, D.H * 0.7), i = w.holes.indexOf(h); delete W[id]; put(id, 'plug' + i, C.spotFor('plug' + i, () => D.at(x, h.side * Math.max(0.1, D.edge(x) - 0.42), h.side * 1.57, 'crouch')), { pose: 'fend', hurry: true }); this.plugger = id; } else this.plugger = null;
    const n = Math.min(L.length, w.in > 6 || this.R.sim.water > 500 ? 4 : 2), X = D.c0 + (D.c1 - D.c0) * 0.62, G = D.c1 - 0.45, spots = [[X, 1], [G, -1], [X - 0.75, -1], [G + 0.02, 1]]; for (let i = 0; i < n; i++) { const id = take(), [x, s] = spots[i]; delete W[id]; put(id, 'bail' + i, C.spotFor('bail' + i, () => D.at(x, s * Math.min(0.34, D.CW - 0.25), s * 1.45, 'bail')), { pose: 'bail', hurry: true }); this.bail.push(id); } if (n) this.once('bail', 45, 1);
  }

  // ---- in the water. steer() answers where a swimmer wants to go, or null when party.js knows best
  steer(id, w, b, far) {
    const { P, boat, raft } = this, p = P.people[id], sim = this.R.sim, W = this.w; if (w.mine) return null; /* the player is swimming this one */ w.look = null; const wave = o => { w.look = o || (boat?.g.visible ? [boat.x, boat.z] : null); return { act: (this.t * 0.22 + p.K * 31) % 1 < 0.55 ? 'wave' : 'idle' }; };
    if (this.r?.id === id && this.r.ph === 'haul' && !W.lost) { const q = sim.toWorld(-this.C.D.H - 0.42, P.step.y); return { to: q, sp: 2.1, pose: 'tread', haul: true }; }
    if (boat?.ph === 'pick' && (W.lost || far > 14)) { const d = Math.hypot(p.pos.x - boat.x, p.pos.z - boat.z), l = boat.local(p.pos.x, p.pos.z); if (Math.abs(l[0]) < 2.15 && Math.abs(l[1]) < 3.4 && !this.lifting) { w.ph = 'lift'; w.t = 0; w.from = p.pos.clone(); this.lifting = id; return { act: 'idle' }; } if (d < 70) return { to: boat.side(p.pos.x, p.pos.z), sp: 1.5 }; return wave(); }
    if (W.lost) {
      const s = sim.s; if (W.over && W.state === 'afloat') { if (this.lostT > 7 && w.slot === undefined) { const n = Object.values(P.sw).filter(q => q.slot >= 0).length; w.slot = n < 4 ? n : -1; } if (w.slot >= 0) { const q = this.perchAt(w); if (Math.hypot(q.x - p.pos.x, q.z - p.pos.z) < 2.1) { w.ph = 'perch'; w.t = 0; w.from = p.pos.clone(); this.once('perch', 60, 1); return { act: 'idle' }; } return { to: [q.x, q.z], sp: 1.2 }; } }
      const L = Object.keys(P.people), i = L.indexOf(id), a = i / L.length * 6.283 + 0.4, afl = W.state === 'afloat', c = this.pt ||= [s.x, s.z]; c[0] += P.flow[0] * 0.0; const r = afl ? 0 : 1.5 + L.length * 0.13, to = afl ? sim.toWorld((i % 5 - 2) * 1.25, (i % 2 ? 1 : -1) * (this.R.b.beam / 2 + 0.55)) : [c[0] + Math.cos(a) * r, c[1] + Math.sin(a) * r]; if (Math.hypot(to[0] - p.pos.x, to[1] - p.pos.z) > 1.1) return { to, sp: 1.1 }; w.sp *= 0.9; return wave();
    }
    if (w.cast) { if (far < 17 && sim.sog < 2.2) { w.home = true; return null; } w.home = false; if (raft && w.slot < 0) { const q = [raft.x + Math.cos(raft.h) * 1.9, raft.z + Math.sin(raft.h) * 1.9]; if (Math.hypot(q[0] - p.pos.x, q[1] - p.pos.z) > 1) return { to: q, sp: 1 }; } return wave([sim.s.x, sim.s.z]); }
    if (w.sos && far > 26 && sim.sog > 0.9) return wave([sim.s.x, sim.s.z]); return null;
  }
  perchAt(w) { if (w.cast && this.raft && !this.w.lost) { const q = this.raft.slots[w.slot]; return this.raft.g.localToWorld(V(...q)); } const b = this.R.b, k = b.loa / 8, x = [1.5, 0.5, -0.6, -1.7][w.slot] * k; return this.m.body.localToWorld(V((w.slot % 2 ? 1 : -1) * 0.24 * b.beam / 2.7, -b.canoe + 0.03, -x)); }
  // phases that are neither swimming nor on board. True while they last
  ride(id, w, dt, t) {
    const P = this.P, p = P.people[id], b = this.boat; if (!['perch', 'lift', 'saved', 'hop'].includes(w.ph)) return false; w.t += dt; const s = this.R.sim.s; w.far = Math.hypot(p.pos.x - s.x, p.pos.z - s.z);
    if (w.ph === 'perch') {
      const at = this.perchAt(w).add(V(0, 0.02, 0)), k = w.from ? S(0, 1.3, w.t) : 1; if (k < 1) { p.pos.lerpVectors(w.from, at, k); p.pos.y += 0.35 * Math.sin(Math.PI * k); p.pose = 'climb'; } else { p.pos.copy(at); const see = b?.g.visible || w.cast && w.far < 90; p.pose = see && (w.slot === 1 || w.slot === 2) ? 'sitDance' : 'kneesUp'; if (see && Math.random() < dt * 0.12) P.sfx.push({ t: 'woo', fem: !!p.o.fem }); }
      const L = b?.g.visible ? [b.x, b.z] : w.cast ? [s.x, s.z] : null; p.wantFace = L ? Math.atan2(-(L[0] - p.pos.x), -(L[1] - p.pos.z)) : w.slot % 2 ? -1.6 - (this.raft?.h || s.h) : 1.6 - (this.raft?.h || s.h); p.spin = 0; p.gaze = null;
      const own = w.cast && !this.w.lost, go = own ? w.far < 15 && this.R.sim.sog < 1.7 && this.t > (this.jumpT || 0) : b?.ph === 'pick' && b.next === id && Math.hypot(b.x - p.pos.x, b.z - p.pos.z) < 14 && !this.lifting; if (go || !own && this.w.state !== 'afloat') { this.jumpT = this.t + 1.6; if (own) { w.home = true; this.once('fetch', 7); } w.ph = 'in'; w.t = 2; w.at = 0; w.slot = -1; w.from = null; const f = L || [s.x, s.z], d = Math.hypot(f[0] - p.pos.x, f[1] - p.pos.z) || 1; w.v = [0, 0, 0]; p.pos.x += (f[0] - p.pos.x) / d * 1.5; p.pos.z += (f[1] - p.pos.z) / d * 1.5; P.hit(p.pos.x, p.pos.z, 0.7); } return true;
    }
    if (w.ph === 'lift') { if (!b) { w.ph = 'in'; return false; } const k = S(0, 1.5, w.t), to = b.seatAt(id); p.pose = k < 0.75 ? 'climb' : 'crouch'; p.spin = 0; p.pos.lerpVectors(w.from, to, S(0.25, 1, k)); p.pos.y = w.from.y + (to.y - w.from.y) * S(0, 0.6, k) + 0.45 * Math.sin(Math.PI * k); p.wantFace = Math.atan2(-(b.x - p.pos.x), -(b.z - p.pos.z)); P.drip(p); if (k >= 1) { b.sit(id, p); w.ph = 'saved'; this.lifting = null; p.wet = 6; P.sfx.push({ t: 'laugh', fem: !!p.o.fem }); } return true; }
    if (w.ph === 'saved') { p.pose = Math.sin(t * 0.3 + p.K * 60) > 0.8 ? 'sitClap' : 'kneesUp'; p.gaze = null; return true; }
    // hop: back over the rail
    const to = this.m.body.localToWorld(V(...w.to)), k = S(0, 0.9, w.t); p.pos.lerpVectors(w.from, to, k); p.pos.y += 0.7 * Math.sin(Math.PI * k); p.pose = 'leap'; if (k >= 1) { this.m.body.add(p.g); p.loose(false); p.place([w.to[0], w.to[1], w.to[2], 0, 'crouch', 0]); p.snap = false; delete P.sw[id]; this.C.key[id] = null; this.C.scan = 0; this.once('back', 15); } return true;
  }
  hop(id) { const P = this.P, p = P.people[id], w = P.sw[id], b = this.boat, D = this.C.D; if (!w) return; delete b.seats[id]; const q = p.g.getWorldPosition(V()); p.j.chest.getObjectByName('foil')?.removeFromParent(); p.off_ = false; p.loose(true); P.group.add(p.g); p.pos.copy(q); w.ph = 'hop'; w.t = 0; w.from = q.clone(); const x = D.r0 + 0.1, y = -(b.sd || 1) * -0.55; w.to = [y, D.dk(x), -x + 0.3]; }
  // out of the sea and onto the deck without the way between (free mode)
  aboard(id) { const P = this.P, p = P.people[id], D = this.C.D, x = D.r0 + 0.1; if (!P.sw[id] || !p) return; if (this.r?.id === id) { this.r = null; this.buoy.visible = this.cord.visible = false; } this.m.body.add(p.g); p.loose(false); p.place([0.55, D.dk(x), -x + 0.3, 0, 'crouch', 0]); p.snap = false; p.spin = 0; delete P.sw[id]; this.C.key[id] = null; this.C.scan = 0; }

  // the life ring, for whoever went in without meaning to
  throwRing(dt) {
    const { P, buoy: g, cord: l } = this, sim = this.R.sim, H = this.C.D.H; let r = this.r; const end = () => { this.r = null; g.visible = l.visible = false; }; if (r && (!P.sw[r.id] || !['in', 'under'].includes(P.sw[r.id].ph) || this.w.lost)) { end(); r = null; }
    if (!r) { if (this.w.lost || !P.aboard.length || sim.sog > 2.4 || (this.ringT = (this.ringT || 0) - dt) > 0) return; const id = P.swimmers.filter(q => (P.sw[q].sos || P.sw[q].cast) && P.sw[q].ph === 'in' && P.sw[q].far < 17 && P.sw[q].far > H + 0.8).sort((a, b) => P.sw[a].far - P.sw[b].far)[0]; if (!id) return; r = this.r = { id, ph: 'fly', t: 0, a: V(...(q => [q[0], sim.s.heave + 1.7, q[1]])(sim.toWorld(-H * 0.8, 0.3))) }; g.visible = l.visible = true; this.once('ring', 14); }
    r.t += dt; const p = P.people[r.id].pos, st = sim.toWorld(-H * 0.92, 0.35), S0 = V(st[0], sim.s.heave + 1.1, st[1]); if (r.ph === 'fly') { const k = Math.min(1, r.t / 1.1); g.position.lerpVectors(r.a, V(p.x, this.height(p.x, p.z), p.z), k); g.position.y += 2.4 * Math.sin(Math.PI * k); g.rotation.set(r.t * 5, r.t * 3, 0); if (k >= 1) { r.ph = 'haul'; r.t = 0; P.hit(p.x, p.z, 0.35); } } else { const y = this.height(p.x, p.z); g.position.set(p.x, y + 0.03, p.z); g.rotation.set(0.12 * Math.sin(this.t * 2), 0, 0.1); if (r.t > 26 || P.sw[r.id].far > 26 || sim.sog > 2.8) { this.ringT = 4; end(); return; } }
    const d = g.position.clone().sub(S0); l.position.copy(S0).addScaledVector(d, 0.5); l.scale.set(1, d.length(), 1); l.quaternion.setFromUnitVectors(V(0, 1, 0), d.normalize());
  }

  // ---- every frame, before the people move
  update(dt, t, ev) {
    const { P, C, w } = this, sim = this.R.sim; this.t += dt; this.events(ev); this.view.events(ev); if (this.out) { ev.push(...this.out); this.out = null; } if (w.lost) this.lostT += dt; this.floatRaft(dt);
    for (const o of this.off) if ((o.t -= dt) <= 0) this.throwOff(o.id, null); this.off = this.off.filter(o => o.t > 0 && !P.sw[o.id]); this.throwRing(dt);
    // buckets
    let n = 0; for (const id of this.bail || []) { const p = P.people[id], on = p && p.pose === 'bail' && !p.moving && !p.free && p.via <= 0; if (!on) continue; n++; const c = (p.t * 0.72) % 1; if (c > 0.7 && !(p.bc > 0.7)) { const q = p.hand('R', V()), f = -(p.face - sim.s.h), dx = Math.sin(f), dz = -Math.cos(f); P.fx.spray(q.x + dx * 0.2, q.y + 0.1, q.z + dz * 0.2, dx, dz, 22, 0.85); P.sfx.push({ t: 'bucket', id, d: P.dist }); } p.bc = c; } for (const id in P.people) { const on = (this.bail || []).includes(id) && P.people[id].pose === 'bail' && !P.people[id].free; if (on && !this.pails[id]) { const b = this.pails[id] = pail(); b.position.set(0, -0.12, 0); P.people[id].j.haR.add(b); } if (this.pails[id]) this.pails[id].visible = on; }
    const pl = this.plugger && P.people[this.plugger]; if (pl && !pl.moving && !pl.free && pl.pose === 'fend' && !w.lost) { this.plugT = (this.plugT || 0) + dt; if (this.plugT > 7) { this.plugT = 0; w.plug(); C.scan = 0; } } else this.plugT = 0;
    if (this.called) this.boat.update(dt, t, P.wind); w.pump = n * 3.4 + (this.boat?.pumping || 0); if (w.lost && !this.called && this.lostT > 16) this.call(true); if (w.lost && this.lostT > 9 && P.swimmers.length) this.once('adrift', 11);
    this.view.update(dt, t, P.wind); if (this.view.slap) { const [sd] = this.view.slap; this.view.slap = null; for (const k of [3, 5, 7.5]) { const q = sim.toWorld(-k * 0.45, sd * k); P.hit(q[0], q[1], 0.7); } }
    for (const f of this.flares) { f.t += dt; f.v += (f.t < 1.7 ? -9 : 0) * dt; if (f.t > 2.2) f.v += (-1.6 - f.v) * dt; const m = f.m; m.position.y += f.v * dt; m.position.x += P.wind[0] * 0.25 * dt; m.position.z += P.wind[1] * 0.25 * dt; m.scale.setScalar((f.t < 2 ? 3 : 9 + 2 * Math.sin(t * 23)) * clamp((26 - f.t) / 5, 0, 1)); if (Math.random() < 0.5) P.fx.smoke(m.position.x, m.position.y, m.position.z, 0, 0.2, 0, 2.2); if (f.t > 26) { m.removeFromParent(); f.gone = true; } } this.flares = this.flares.filter(f => !f.gone);
    if (this.cast.length) { const got = this.cast.filter(id => !P.sw[id]).length; if (got > (this.got || 0)) { this.got = got; P.coach && (P.coach.mixed = true); P.lift(0.22); this.once('got', 3); } }
    const all = Object.keys(P.people); if (w.lost && !this.R.lost && (this.home || all.every(id => P.sw[id]?.ph === 'saved') && this.boat?.ph === 'leaving' && this.boat.t > 6)) this.lose();
    this.screen(dt);
  }
  lose() { const R = this.R, over = this.w.over; R.lost = { title: over ? 'Bottom up, everybody safe' : 'She is on the bottom', say: pick([[T, 'The boat is gone, but we are all here. And somebody saved a bottle.'], [N, 'Same time next week? With another boat?'], [T, 'A boat is only money. A lot of money. Nobody talk to me.']]) }; R.done = true; }
  // what is due to be said now, as main.js wants it
  speak(dt) { for (const q of this.q) q.t -= dt; const i = this.q.findIndex(q => q.t <= 0); if (i < 0 || (this.mute = (this.mute || 0) - dt) > 0) return null; const [{ l }] = this.q.splice(i, 1); this.mute = 2.4; if (this.q.length > 5) this.q.length = 5; return { who: l[0], text: l[1], tone: this.w.hurt || this.w.lost ? 'warn' : 'calm' }; }
  screen(dt) {
    const { P, w, boat: b, hud: h } = this, sim = this.R.sim, s = sim.s; const wet = P.swimmers.filter(id => ['in', 'under', 'perch', 'air', 'lift'].includes(P.sw[id].ph)), eta = b && Math.ceil(b.eta), need = this.trouble; h.on = !this.R.done && (w.hurt || w.lost || this.called && b.ph !== 'gone' || need && (sim.shoal || wet.some(id => P.sw[id].sos) || sim.parts.mast <= 0)); h.k = w.lost ? 1 : clamp(sim.water / w.full, 0, 1); const open = w.holes.filter(q => !q.plug).length, kg = Math.round(sim.water / 10) * 10, saved = Object.values(P.sw).filter(q => q.ph === 'saved').length;
    h.title = w.state === 'sunk' ? 'She is gone' : w.state === 'sinking' ? 'Abandon ship' : w.over ? 'Upside down' : w.hurt ? 'Taking on water' : sim.shoal ? 'Aground' : sim.parts.mast <= 0 ? 'No mast' : wet.length ? 'People in the water' : !this.boat ? 'All good' : ['launch', 'coming'].includes(this.boat.ph) ? 'Help is on the way' : 'Help is here'; const a = w.lost ? [`${wet.length} in the water`, saved && `${saved} picked up`] : [w.hurt && `${kg.toLocaleString('en')} l in the boat`, open ? `${open} ${open > 1 ? 'holes' : 'hole'} open` : w.holes.length && 'holes plugged', w.hurt && (w.pump > w.in ? 'bailing is winning' : w.in > 1 ? 'rising' : ''), wet.length && `${wet.length} in the water`]; h.text = a.filter(Boolean).join(', ');
    h.call = !this.called; h.help = !b ? '' : b.ph === 'launch' || b.ph === 'coming' ? `Rescue boat in ${Math.floor(eta / 60)}:${String(eta % 60).padStart(2, '0')}` : { pick: 'Rescue boat is picking people up', help: b.tow ? 'On the towline' : 'Pumping you out', hand: 'Everybody back on board', leaving: w.lost ? 'Heading home' : 'Rescue boat is off again' }[b.ph] || '';
    this.heads = wet.filter(id => w.lost || P.sw[id].sos || P.sw[id].cast || P.sw[id].far > 12).map(id => { const p = P.people[id]; return { id, name: p.o.name.replace('Captain ', ''), x: p.pos.x, y: p.pos.y + 1.0, z: p.pos.z, d: Math.hypot(p.pos.x - s.x, p.pos.z - s.z) }; });
  }
  // the 'rescue' and 'survive' goals (crew.js) ask here
  items(type) { const { P, w, R } = this, sim = R.sim, own = P.swimmers.filter(id => !P.sw[id].cast).length; if (type === 'rescue') { const n = this.cast.filter(id => !P.sw[id]).length; return [[`${n} of ${this.cast.length} girls on board`, n === this.cast.length], ['None of your own in the water', !own], ['Blue Balls still floating', !w.lost]]; } const all = Object.keys(P.people).length, ok = Object.keys(P.people).filter(id => !P.sw[id] || P.sw[id].ph === 'saved').length; return [['Call for help', this.called], [`Everybody accounted for, ${ok} of ${all}`, ok === all], ['Towed clear of the rocks', !w.lost && this.safe]]; }
  dispose() { this.view.dispose(); this.boat?.dispose(); this.group.removeFromParent(); for (const id in this.pails) this.pails[id].removeFromParent(); this.P.sos = null; }
}
