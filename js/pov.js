// First person: you are one of the people on board. You see through their eyes, their body is yours, and you walk, sit and hold on while the boat moves under you.
// Everything that wants your eyes, hands or body goes through here, so there is one camera and one body. The sea, the crew and the boat do not know about it.
//
//   on, enter(id?), exit()        whose eyes: an id from company.people ('tony' to begin with). Cams.mode 'eyes' is the switch, key I
//   me, id                        the Person you are
//   place                         'helm' | 'sit' | 'stand' | 'walk' | 'away' (off the boat)
//   yaw, pitch                    where you look, radians: yaw to the left of the bow (of north, z = -1, while away), pitch up
//   eye, dir                      world position of the eye and unit vector of the view, as last drawn; speed: m/s over the deck
//   move                          { f, s, up, run }: what the keys or the stick ask for, also while something else has the body
//   things.add({ id, at(), r, label, when(), use(pov), world })   something to look at and press E (Enter at the helm) or click. at(): boat coordinates, or the world's
//                                 with world: true; r: reach in metres from the eye; label: text or a function; things.remove(id)
//   hand('L' | 'R', { at, grip, w, pole, pri })   every frame: your hand goes to at (Vector3 or function, boat coordinates; the world's while away). False if it is taken by a higher pri
//   claim(name, { walk, look, pose, eye, update(dt) }), release(name)   take the body over. walk: true keeps walking; look: false, or a function (dx, dy) that returns true
//                                 when it used the mouse; eye: true if update() writes pov.eye itself. The last one to claim has it
//   mods.push((rig, dt, pov))     add to rig.pos (metres: right, up, back, along the view), yaw, pitch, roll, fov
//   listen(name, fn)              'enter' 'exit' 'step' 'stumble' 'grab' 'sit' 'stand' 'overboard' 'frame'. A function that returns true has dealt with it.
//                                 'frame' comes once a frame, after everybody has moved and before hands and camera
//   balance, shock, drunk, stagger   0 .. 1, 0 .. 1, 0 .. 1 (set by whoever pours) and { x, y } in m/s to the right and forward
//
// Coordinates on board are the ones of model.body: x starboard, y up, z aft. deck.js style (x forward, y starboard) only appears where company's Deck is asked.
import * as THREE from 'three';
import { BODY } from './bodies.js';
import { refine } from './human.js';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), clamp = (v, a, b) => Math.min(b, Math.max(a, v)), wrap = a => Math.atan2(Math.sin(a), Math.cos(a)), ease = (dt, k) => 1 - Math.exp(-dt * k), sg = v => v < 0 ? -1 : 1;
const HALF = Math.PI / 2, UP = V(0, 1, 0), G = 9.81;
const WALK = 1.25, RUN = 2.2, LOW = 0.6, STEP_UP = 0.56, STEP_DOWN = 1.1, REACH = 0.72;

export class Pov {
  constructor(canvas, cams, root) {
    this.canvas = canvas; this.cams = cams; this.on = false; this.id = this.want = 'tony'; this.me = null; this.place = 'helm'; this.yaw = 0; this.pitch = -0.08; this.eye = V(); this.dir = V(0, 0, -1); this.speed = 0;
    this.move = { f: 0, s: 0, up: 0, run: false }; this.keys = new Set(); this.pad = [0, 0]; this.mods = []; this.claims = []; this.ears = {}; this.list = []; this.balance = 1; this.shock = 0; this.drunk = 0; this.stagger = { x: 0, y: 0 };
    this.things = { add: t => { this.things.remove(t.id); this.list.push(t); return t; }, remove: id => { this.list = this.list.filter(q => q.id !== id); }, get: id => this.list.find(q => q.id === id) };
    this.q = new THREE.Quaternion(); this.local = V(); this.vel = V(); this.off = V(); this.offV = V(); this.lean = V(); this.arms = { L: { w: 0, at: V() }, R: { w: 0, at: V() } }; this.rig = { pos: V(), yaw: 0, pitch: 0, roll: 0, fov: 0 };
    this.hud(root); this.mouse(); this.things.add({ id: 'helm', at: () => this.helmAt(), r: 1.7, label: () => this.model.stand ? 'Take the wheel' : 'Take the tiller', when: () => this.place !== 'helm' && this.place !== 'away', use: () => this.takeHelm() });
  }

  // ---- events
  listen(k, f) { (this.ears[k] ||= []).push(f); return () => { this.ears[k] = this.ears[k].filter(q => q !== f); }; }
  emit(k, o = {}) { let done = false; for (const f of this.ears[k] || []) done = f(o, this) === true || done; return done; }
  claim(name, o) { this.release(name); this.claims.push({ name, walk: false, look: true, ...o }); }
  release(name) { this.claims = this.claims.filter(c => c.name !== name); }
  get owner() { return this.claims[this.claims.length - 1] || null; }

  // ---- in and out
  round(game) { // a new round: new people, the same eyes
    this.leave(); this.game = game; this.R = game.round; this.C = game.company; this.D = this.C.D; this.model = game.model; this.claims = []; this.last = null; this.keys.clear(); this.yaw = 0; this.pitch = -0.08; this.drunk = 0; this.stagger.x = this.stagger.y = 0;
  }
  enter(id = this.want) { this.want = id; if (this.on && this.id !== id) this.leave(); this.cams.set('eyes'); }
  exit() { if (this.cams.mode === 'eyes') this.cams.set('chase'); }
  // Cams.mode decides; called every frame
  sync(play) {
    const done = !!this.R?.done; if (done && !this.done) this.unlock(); this.done = done; // the result has buttons
    const v = play && this.cams.mode === 'eyes' && !!this.C; if (v === this.on) return; if (!v) return this.leave();
    this.on = true; const id = this.id = this.C.people[this.want] ? this.want : 'tony', me = this.me = this.C.people[id]; this.place = me.free ? 'away' : this.C.helmsman === id ? 'helm' : 'stand'; this.world = me.free; this.C.player = { id, free: this.place !== 'helm', step: dt => this.step(dt) }; const lies = me.pose === 'recline'; if (this.place === 'stand') this.up(); if (lies) { this.C.player.free = true; this.sit([...this.C.bed.slice(0, 4), 'bask', 0]); } /* the captain was having a rest */
    if (this.place === 'helm') { this.C.plan(0); this.C.apply(true); } /* whoever stood in the way has already moved over */ this.yaw = this.place === 'helm' ? 0 : me.face; this.pitch = -0.08; this.cut = true; this.behead(me, true); this.ui.hidden = false; document.documentElement.classList.add('eyes'); this.emit('enter');
  }
  leave() {
    if (!this.on) return; this.emit('exit'); const me = this.me; this.on = false; this.behead(me, false); me.drive = null; if (this.C.player) { this.C.player = null; this.C.key[this.id] = null; this.C.scan = 0; } if (!me.path.length && !me.spot && !me.free) me.spot = [me.pos.x, me.pos.y, me.pos.z, -me.face, 'stand', 0];
    this.claims = []; this.ui.hidden = true; document.documentElement.classList.remove('eyes', 'glance'); this.unlock(); this.keys.clear();
  }
  unlock() { if (document.pointerLockElement === this.canvas) { this.freed = true; document.exitPointerLock(); } }
  // Your own head must not be in the way, but it still casts a shadow and shows in the water: only the picture for your eyes leaves it out
  behead(p, v) {
    const b = p.body; if (!b.near) return; const hide = [...b.near.children.filter(o => o !== b.body), ...p.j.head.children.filter(o => o.isObject3D && !p.j[o.name])]; const worn = b.near.children.filter(o => o !== b.body && o.geometry?.attributes.edge); // swimwear and whatever else is cut from the body stays
    // seen from so near, the limbs need a finer skin than the others get
    const skins = [b.body, ...worn]; if (v) { b.rough ||= skins.map(o => o.geometry); if (!b.fine) { b.fine = b.rough.map(refine); b.split = 0; } skins.forEach((o, i) => { o.geometry = b.fine[i]; }); b._f = ''; } else if (b.rough) { skins.forEach((o, i) => { o.geometry = b.rough[i]; }); b._f = ''; }
    if (v && !b.split) { // head and jaw to the end of the index, so the rest can be drawn without them
      const g = b.body.geometry, ix = g.index.array, si = g.attributes.skinIndex.array, sw = g.attributes.skinWeight.array, H = new Set(['head', 'jaw'].map(n => BODY.bones.indexOf(n))), on = i => { let w = 0, t = 0; for (let k = 0; k < 4; k++) { t += sw[i * 4 + k]; if (H.has(si[i * 4 + k])) w += sw[i * 4 + k]; } return w > t * 0.3; }, a = [], c = []; for (let i = 0; i < ix.length; i += 3) (on(ix[i]) || on(ix[i + 1]) || on(ix[i + 2]) ? c : a).push(ix[i], ix[i + 1], ix[i + 2]); ix.set(a); ix.set(c, a.length); g.index.needsUpdate = true; b.split = a.length;
    }
    const cut = (o, n) => { o.onBeforeRender = v ? (r, s, cam) => { if (cam === this.cams.cam) o.geometry.setDrawRange(0, n); } : () => {}; o.onAfterRender = v ? () => o.geometry.setDrawRange(0, Infinity) : () => {}; o.geometry.setDrawRange(0, Infinity); };
    cut(b.body, b.split); for (const h of hide) if (!worn.includes(h)) h.traverse(o => { if (o.isMesh) cut(o, 0); });
  }

  // ---- what the player does
  key(e, down) { // true: ours, nobody else should have it
    const k = e.code; if (!this.on) return false; if (!down) return this.keys.delete(k); const helm = this.place === 'helm';
    if (k === 'Tab') { document.documentElement.classList.toggle('glance'); return true; } if (k === 'Enter' || k === 'KeyE' && !helm) { if (!e.repeat) this.use(); return true; } if (helm) return false;
    if (/^(Key[WASDXQ]|Space|Arrow\w+)$/.test(k)) { this.keys.add(k); return true; } if (/^Shift/.test(k)) this.keys.add(k); return false;
  }
  axes(dt) {
    const K = this.keys, h = k => K.has(k) ? 1 : 0, m = this.move; m.f = clamp(h('KeyW') - h('KeyS') - this.pad[1], -1, 1); m.s = clamp(h('KeyD') - h('KeyA') + this.pad[0], -1, 1); m.up = h('Space') - h('KeyX'); m.run = K.has('ShiftLeft') || K.has('ShiftRight') || !!this.padRun; const l = Math.hypot(m.f, m.s); if (l > 1) { m.f /= l; m.s /= l; }
    const y = h('ArrowLeft') - h('ArrowRight'), p = h('ArrowUp') - h('ArrowDown'); if (y || p) { this.turnTo = null; this.yaw = wrap(this.yaw + y * dt * 1.9); this.tip(p * dt * 1.2); }
  }
  tip(v) { const lim = this.place === 'away' ? 1.535 : 1.4; this.pitch = clamp(this.pitch + v, -lim, lim); }
  look(dx, dy, k = 0.0022) { const L = this.owner?.look; if (L === false || typeof L === 'function' && L(dx, dy) === true) return; this.turnTo = null; k *= this.sens ?? 1; this.yaw = wrap(this.yaw - dx * k); this.tip((this.upside ? dy : -dy) * k); }
  use() { if (this.game.paused) return; const t = this.target; if (!t) return; if (t.use) t.use(this); this.scanT = 0; }
  mouse() {
    const el = this.canvas, locked = () => document.pointerLockElement === el; let tap = null;
    document.addEventListener('mousemove', e => { if (this.on && locked() && !this.game.paused) this.look(e.movementX, e.movementY); });
    el.addEventListener('pointerdown', e => { if (!this.on || this.game.paused) return; if (e.pointerType === 'mouse') { if (e.button) return; if (locked()) this.use(); else try { el.requestPointerLock()?.catch?.(() => {}); } catch { /* then by dragging */ } } else tap = [e.clientX, e.clientY, performance.now()]; });
    // Escape frees the mouse before the page hears of it, so take that as the wish to pause
    document.addEventListener('pointerlockchange', () => { const was = this.locked; this.locked = locked(); if (was && !this.locked && !this.freed && this.on && !this.game.paused) this.game.pause(true); this.freed = false; });
    el.addEventListener('pointerup', e => { if (tap && this.on && performance.now() - tap[2] < 260 && Math.hypot(e.clientX - tap[0], e.clientY - tap[1]) < 12) { const H = this.game.hands, had = !!H?.g; if (!had) this.use(); H?.tapped(had); } tap = null; });
  }

  // ---- the deck underfoot, x forward and y starboard
  ground(x, y) {
    const D = this.D, a = Math.abs(y), pi = !this.model.q; if (pi && x < -3.55 && a < D.CW) return 0.52; if (x > D.c0 && x < D.c1 && a < D.CW) { if (pi ? a > D.CW - 0.3 && x > -2.7 : a > D.benchIn) return pi ? D.bench + 0.01 : this.model.spot.sideS[1]; return D.sole; } return D.surf(x, y);
  }
  // where a body has no room: over the side, in the mast, in the wheel
  solid(x, y) { const D = this.D, H = D.H; if (x > H - 0.45 || x < -H + 0.2 || Math.abs(y) > Math.max(0.12, D.edge(x) - 0.17)) return true; if (Math.hypot(x - this.R.b.mastX, y) < 0.2) return true; for (const w of this.model.wheels || []) if (Math.abs(x + w.z) < 0.2 && Math.abs(y - w.px) < w.R * 0.75) return true; return false; }
  boom() { const m = this.model, a = m.boom.rotation.y, p = m.boom.position; return { x: p.x, z: p.z, dx: Math.sin(a), dz: Math.cos(a), L: m.E, y: m.boomY }; }
  underBoom(p) { const b = this.boom(), u = clamp((p.x - b.x) * b.dx + (p.z - b.z) * b.dz, 0, b.L); return { d: Math.hypot(p.x - b.x - b.dx * u, p.z - b.z - b.dz * u), nx: p.x - b.x - b.dx * u, nz: p.z - b.z - b.dz * u, y: b.y }; }
  // something to hold on to: guard wires, shrouds, mast, boom, the edge of the cabin
  hold(p) {
    const D = this.D, m = this.model, x = -p.z, s = sg(p.x), sh = V(p.x, p.y + 1.35 * this.me.K * (this.low > 0.5 ? 0.6 : 1), p.z), out = [], add = (a, b, c, k = 0) => { const q = V(a, b, c), d = q.distanceTo(sh); if (d < REACH) out.push([d + k, q]); };
    const ahead = 0.3 * Math.cos(this.yaw), cx = clamp(x + ahead, -D.H * 0.82, D.H * 0.68); for (const t of [s, -s]) add(t * D.edge(cx), D.dk(cx) + 0.55, -cx, 0.05); const mx = this.R.b.mastX; add(0, sh.y, -mx, -0.1); const b = this.boom(), u = clamp((p.x - b.x) * b.dx + (p.z - b.z) * b.dz, 0.2, b.L - 0.1); add(b.x + b.dx * u, b.y, b.z + b.dz * u, 0.25);
    if (x > D.c0 && x < D.c1) for (const t of [s, -s]) add(t * (D.CW + 0.03), D.dk(x) + 0.02, p.z - ahead, 0.1);
    if (!m.q) for (const t of [s, -s]) { const y0 = D.dk(-0.45), k = clamp((sh.y - y0) / 4.7, 0, 1), e = D.edge(-0.45); add(t * (e + (0.72 - e) * k), sh.y, 0.45 + (-0.08 - 0.45) * k, -0.1); } if (x < D.r0 + 0.1 && x > D.r0 - 0.9) add(clamp(p.x, -0.6, 0.6), D.top(D.r0 + 0.15), -D.r0 - 0.12, 0.1);
    out.sort((a, c) => a[0] - c[0]); return out[0]?.[1] || null;
  }

  // ---- sitting, standing and the helm
  helmAt() { const m = this.model; if (m.tillerTip && m.rudder) { m.rudder.updateWorldMatrix(true, false); return m.body.worldToLocal(m.rudder.localToWorld(m.tillerTip.clone())); } const w = m.wheels?.[0], s = m.spot[this.C.helmSide > 0 ? 'helmS' : 'helmP']; return w ? V(w.px, w.y, w.z) : V(s[0] * 0.5, s[1] + 0.35, s[2]); }
  takeHelm() { if (this.place === 'helm') return; const me = this.me; me.drive = null; this.place = 'helm'; this.C.player.free = false; this.C.key[this.id] = null; this.C.scan = 0; this.turnTo = 0; this.vel.set(0, 0, 0); this.keys.clear(); this.emit('sit', { helm: true }); }
  // the seat you are looking at, or nothing
  seat() {
    if (this.pitch > -0.3 || this.place === 'away') return null; const D = this.D, B = this.model.body, own = this.me.pos, rail = X => { const mx = this.R.b.mastX, k = Math.abs(X - (mx - 1.15)) < 0.22 || Math.abs(X - (mx - 0.35)) < 0.25 ? X + 0.35 : X, s = sg(own.x); return [s * (D.edge(k) - 0.13), D.dk(k), -k, s * HALF, 'rail', null]; }, a = B.worldToLocal(this.eye.clone()), d = this.dir.clone().applyQuaternion(this._bq.copy(this.q).invert()), p = V(); let hit = false; for (let t = 0.3; t < 2.3 && !hit; t += 0.04) { p.copy(a).addScaledVector(d, t); hit = p.y <= this.ground(-p.z, p.x); }
    if (d.x * sg(own.x) > 0.3 && -own.z > D.c1 + 0.25 && -own.z < D.H * 0.6 && D.edge(-own.z) - Math.abs(own.x) < 0.6 && (!hit || Math.abs(p.x) > D.edge(clamp(-p.z, -D.H, D.H - 0.05)) - 0.3)) return rail(-own.z); if (!hit) return null; // looking over the side
    const x = -p.z, y = p.x, s = sg(y), e = D.edge(clamp(x, -D.H + 0.05, D.H - 0.05)); if (Math.abs(y) > e + 0.05 || x > D.H * 0.78) return null;
    if (x > D.c0 + 0.2 && x < D.c1 - 0.1) { if (Math.abs(y) < D.benchIn) return null; const q = this.model.spot.sideS; return [s * Math.abs(q[0]), q[1], -clamp(x, D.c0 + 0.55, D.c1 - 0.4), -s * (HALF - 0.15), 'sit', q[1] - D.bench]; }
    if (x < D.c1) return null; if (e - Math.abs(y) < 0.34 && x < D.H * 0.62) return rail(Math.max(x, D.c1 + 0.25));
    if (x > D.r1 && Math.abs(this.R.sim.s.roll) < 0.25) { const bed = this.bed(); if (bed) return bed; }
    if (Math.hypot(x - this.R.b.mastX, y) < 0.35) return null; const Y = clamp(y, -e + 0.3, e - 0.3); return [Y, this.ground(x, Y), -x, -this.me.face, 'kneesUp', 0];
  }
  // room to lie down on the foredeck, head towards the bow, on port, where the cushion is, or else on the other side. Whoever sits there makes room (company.js)
  bed() {
    const D = this.D, H = D.H, x = D.r1 + Math.min(0.95, (H - D.r1) * 0.42), bag = this.model.jibBag?.visible; for (const e of bag ? [-1] : [-1, 1]) { const y = e * Math.min(0.33, D.edge(x) - 0.42); if (Object.values(this.C.people).some(p => p !== this.me && !p.free && /supine|flat|recline/.test(p.pose) && Math.hypot(p.pos.x - y, p.pos.z + x) < 0.55)) continue; return [y, this.C.surfAround([y, 0, -x]) + 0.015, -x, Math.PI - e * 0.06, 'bask', 0]; } return null;
  }
  sit(sp) { const me = this.me; me.drive = null; me.hurry = false; me.walk([], sp); me.pose = sp[4]; this.place = 'sit'; this.settling = true; this.vel.set(0, 0, 0); this.turnTo = -sp[3]; this.C.scan = 0; this.emit('sit', { spot: sp }); }
  // on your feet again, at the nearest place that carries them
  up() {
    const me = this.me, D = this.D, p = me.pos; let x = -p.z, y = p.x; if (x > D.c0 && x < D.c1) y = sg(y) * Math.min(Math.abs(y), Math.max(0.1, D.benchIn - 0.04)); else y = sg(y) * Math.min(Math.abs(y), Math.max(0, D.edge(x) - 0.42)); for (let i = 0; i < 24 && this.solid(x, y); i++) { x += (0 - x) * 0.06; y *= 0.92; }
    this.C.player.free = true; me.pose = 'stand'; me.hurry = false; me.gaze = null; me.walk([], [y, this.ground(x, y), -x, -me.face, 'stand', 0]); this.place = 'stand'; this.settling = true; this.off.set(0, 0, 0); this.offV.set(0, 0, 0); this.emit('stand');
  }

  // what the boat did this frame
  events(ev) { if (!this.on) return; for (const e of ev) { const k = e.t || e.type, v = e.v || 0; if (k === 'hull' || k === 'slam' || k === 'knockdown' || k === 'gybe') { const a = k === 'knockdown' ? 1 : k === 'gybe' ? v * 0.4 : v; this.shock = Math.max(this.shock, clamp(a, 0, 1)); const r = Math.random() * 6.28, f = k === 'hull' ? 1.6 * a : 0.7 * a; this.offV.x += Math.sin(r) * f; this.offV.z += (k === 'gybe' ? 0 : -Math.abs(Math.cos(r))) * f; } else if (k === 'bonk') { const b = this.boom(); this.shock = 1; this.trip(b.dz * sg(this.off.x || 1), -b.dx, 1.2 + v); } } }
  // the pull felt on deck, in its own plane: heel and pitch, and every lurch of the point you stand on
  feel(dt) {
    const B = this.model.body; B.updateWorldMatrix(true, false); B.getWorldQuaternion(this.q); const l = this.last, now = V(); if (!l || this.world) { this.last = { m: B.matrixWorld.clone(), v: null, a: V() }; this.lean.set(0, 0, 0); return now; }
    const v = V().copy(this.me.pos).applyMatrix4(B.matrixWorld).sub(now.copy(this.me.pos).applyMatrix4(l.m)).divideScalar(dt); if (l.v) l.a.lerp(now.copy(v).sub(l.v).divideScalar(dt).clampLength(0, 8), ease(dt, 7)); l.v = v; l.m.copy(B.matrixWorld);
    const f = V(0, -G, 0).sub(l.a).applyQuaternion(this._bq.copy(this.q).invert()), y = Math.max(4, -f.y); return V(f.x / y, 0, f.z / y);
  }
  _bq = new THREE.Quaternion();
  trip(x, z, v) { const l = Math.hypot(x, z) || 1; this.slip = { x: x / l * v, z: z / l * v, v, t: 0.45 }; this.off.multiplyScalar(0.3); this.offV.multiplyScalar(0.3); this.tripT = 0.8; this.emit('stumble', { v }); }

  // Called by company.update after it has decided what the others do and before anybody moves
  step(dt) {
    const me = this.me, c = this.owner; this.axes(dt); this.shock *= Math.exp(-dt * 2.2); const pull = this.feel(dt); this.tilt = pull;
    if (me.free !== this.world) { const h = this.R.sim.s.h; this.world = me.free; this.yaw = wrap(this.yaw + (me.free ? -h : h)); this.last = null; this.cut = true; this.keys.clear(); if (me.free) { me.drive = null; this.place = 'away'; this.C.player.free = true; } else this.up(); }
    if (this.turnTo != null) { const d = wrap(this.turnTo - this.yaw); this.yaw = wrap(this.yaw + d * ease(dt, 3.2)); if (Math.abs(d) < 0.02) this.turnTo = null; }
    c?.update?.(dt, this); if (c?.pose) me.pose = c.pose; if (this.world) { me.drive = null; this.speed = 0; return; }
    const look = this._look ||= V(), cp = Math.cos(this.pitch); look.set(-Math.sin(this.yaw) * cp, Math.sin(this.pitch), -Math.cos(this.yaw) * cp); me.gaze = [me.pos.x + look.x * 6, me.pos.y + me.hipY + me.dim.eye[1] + look.y * 6, me.pos.z + look.z * 6];
    if (this.place === 'helm') { me.drive = null; this.speed = 0; this.steady(dt, pull, 40); return; }
    if (c && !c.walk) { me.drive = null; this.speed = 0; this.steady(dt, pull, 30); return; }
    const m = this.move; if (me.moving) { me.drive = null; this.speed = me.pace; return; } if (this.settling) { this.settling = false; if (this.place !== 'sit') me.spot = null; }
    if (this.place === 'sit') { me.drive = null; this.speed = 0; const d = wrap(this.yaw - me.face); if (Math.abs(d) > 2.5) this.yaw = wrap(me.face + sg(d) * 2.5); this.steady(dt, pull, 60); if (Math.hypot(m.f, m.s) > 0.3) this.up(); return; }
    this.walk(dt, pull);
  }
  // sway like a reed: the steady heel is leaned into, every change of it has to be caught
  steady(dt, pull, k) { const A = 1 + this.drunk * 1.2; this.lean.lerp(pull, ease(dt, 2.6)); for (const q of ['x', 'z']) { this.offV[q] += ((pull[q] - this.lean[q]) * G * A - this.off[q] * k - this.offV[q] * Math.sqrt(k) * 1.2) * dt; this.off[q] += this.offV[q] * dt; } const o = Math.hypot(this.off.x, this.off.z); if (o > 0.35) this.off.multiplyScalar(0.35 / o); this.balance = clamp(1 - o / 0.16, 0, 1); return o; }
  walk(dt, pull) {
    const me = this.me, p = me.pos, m = this.move, D = this.D, asked = this.keys.has('Space'); this.tripT = Math.max(0, (this.tripT || 0) - dt); this.autoT = Math.max(0, (this.autoT || 0) - dt);
    // hold on: when asked, or by reflex when you are about to go
    const steep = Math.hypot(pull.x, pull.z); if (!asked && (this.balance < 0.5 || steep > 0.4 || this.shock > 0.45)) this.autoT = 0.9; const grip = (asked || this.autoT > 0) && !(this.slip?.v > 2 && !asked) ? this.hold(p) : null; if (grip && !this.held) this.emit('grab', { at: grip }); this.held = grip;
    const crouch = this.keys.has('KeyX') || asked && (!grip || this.low > 0.5 && grip.y < p.y + 0.95), ub = this.underBoom(p), duck = ub.d < (this.ducked ? 0.27 : 0.21) && p.y + 1.72 * me.K > ub.y - 0.06 && p.y < ub.y - 0.85; this.ducked = duck; const bent = crouch || steep > (this.bent ? 0.4 : 0.5); this.bent = bent; this.low = bent ? 1 : 0; // on a wall of a deck nobody stands tall
    const o = this.steady(dt, pull, grip ? 95 : crouch ? 60 : 24);
    if (o > 0.15 && !this.tripT) this.trip(this.off.x, this.off.z, 0.8 + 2.2 * Math.min(0.4, o)); if (this.slip && (this.slip.t -= dt) < 0) this.slip = null;
    // what you want, along the view, and what the deck makes of it
    const top = (crouch ? LOW : m.run && !grip ? RUN : WALK) * (grip ? 0.55 : 1) * (duck ? 0.7 : 1) * (1 - 0.25 * this.drunk), s = Math.sin(this.yaw), c = Math.cos(this.yaw), f = m.f * top * (m.f < 0 ? 0.7 : 1), r = m.s * top * 0.85, sx = this.stagger.x, sy = this.stagger.y; this.vel.x += (r * c - f * s - this.vel.x) * ease(dt, 9); this.vel.z += (-r * s - f * c - this.vel.z) * ease(dt, 9);
    let vx = this.vel.x + sx * c - sy * s, vz = this.vel.z - sx * s - sy * c; if (steep > 0.45 && !grip) { this.slide = Math.min(1.8, (this.slide || 0) + (steep - 0.4) * G * dt); vx += pull.x / steep * this.slide; vz += pull.z / steep * this.slide; } else this.slide = Math.max(0, (this.slide || 0) - dt * 3); if (this.slip) { const k = grip ? 0.3 : 1; vx += this.slip.x * k; vz += this.slip.z * k; }
    for (const id in this.C.people) { const q = this.C.people[id]; if (q === me || q.free) continue; const dx = p.x - q.pos.x, dz = p.z - q.pos.z, d = Math.hypot(dx, dz); if (d < 0.38 && Math.abs(p.y - q.pos.y) < 0.8) { vx += dx / (d || 1) * (0.38 - d) * 5; vz += dz / (d || 1) * (0.38 - d) * 5; } } if (p.y >= ub.y - 0.85 && ub.d < 0.32 && ub.d > 1e-3) { vx += ub.nx / ub.d * (0.32 - ub.d) * 9; vz += ub.nz / ub.d * (0.32 - ub.d) * 9; }
    const y0 = this.ground(-p.z, p.x), high = Math.abs(y0 - p.y), slow = high > 0.1 ? 0.4 : 1, dx = vx * dt * slow, dz = vz * dt * slow, ok = (x, z) => { if (this.solid(-z, x)) return false; const h = this.ground(-z, x) - y0; return h < STEP_UP && h > -STEP_DOWN; }; let mx = 0, mz = 0; if (ok(p.x + dx, p.z + dz)) { mx = dx; mz = dz; } else if (ok(p.x + dx, p.z)) mx = dx; else if (ok(p.x, p.z + dz)) mz = dz;
    // knocked against the wires hard enough: over you go
    const side = sg(p.x), out = vx * side; if (this.solid(-p.z, p.x + side * Math.max(0.05, Math.abs(dx))) && Math.abs(p.x) > D.edge(-p.z) - 0.36 && !grip && !crouch && (this.slip || this.slide > 0.8) && out > 1.15) { const w = V(side * out * 1.1, 0, vz).applyQuaternion(this.q), v = [w.x, w.z]; this.slip = null; this.slide = 0; if (!this.emit('overboard', { v })) this.game.party.overboard(this.id, v); return; }
    p.x += mx; p.z += mz; p.y += (this.ground(-p.z, p.x) - p.y) * ease(dt, 8); const gone = Math.hypot(mx, mz), v = this.speed = gone / dt, going = v > 0.12; this.place = going ? 'walk' : 'stand';
    // the feet: along the way you go, never more than a half turn from where you look
    const back = m.f < -0.1; let face = me.face; if (going) { const a = Math.atan2(-mx, -mz) + (back ? Math.PI : 0); face = this.yaw + clamp(wrap(a - this.yaw), -0.8, 0.8); this.turning = false; } else { const d = wrap(this.yaw - me.face); if (Math.abs(d) > 0.85) this.turning = true; if (Math.abs(d) < 0.12) this.turning = false; if (this.turning) face = this.yaw; }
    me.pose = duck && !crouch ? 'stoop' : bent ? 'crouch' : grip && steep > 0.25 ? 'brace' : 'stand'; me.drive = { step: gone * (back ? -1 : 1), v, face, duck: bent ? 1 : duck ? 0.6 : 0 };
    const half = Math.floor(me.cyc * 2); if (going && half !== this.half) this.emit('step', { foot: half ? 'R' : 'L', v, surface: p.y > D.dk(-p.z) + 0.12 ? 'roof' : -p.z > D.c0 && -p.z < D.c1 && Math.abs(p.x) < D.CW ? 'cockpit' : 'deck' }); this.half = half;
    if (grip) { const s2 = (grip.x - p.x) * c - (grip.z - p.z) * s; this.gripSide = s2 > 0.08 ? 'R' : s2 < -0.08 ? 'L' : this.gripSide || 'R'; this.hand(this.gripSide, { at: grip, grip: 0.9, pri: 0 }); }
  }

  // ---- after everybody has moved: hands, then eyes
  hand(side, o) { const a = this.arms[side], pri = o.pri ?? 1; if (a.want && a.want.pri > pri) return false; a.want = { ...o, pri }; return true; }
  busy(side) { return !!this.arms[side].want || this.arms[side].w > 0.3; }
  after(dt) {
    if (!this.on) return; const me = this.me; this.emit('frame', { dt }); let any = false;
    for (const s of 'LR') { const a = this.arms[s], w = a.want; a.want = null; if (w) { const at = typeof w.at === 'function' ? w.at() : w.at; if (at) { if (a.w < 0.05) a.at.copy(at); else a.at.lerp(at, ease(dt, 22)); a.pole = w.pole || null; a.to = w.w ?? 1; } me.gripTo[s] = w.grip ?? 0.7; } else { a.to = 0; if (a.had) me.gripTo[s] = null; } a.had = !!w; a.w += (a.to - a.w) * ease(dt, 11); if (a.w > 0.02) { me.reach(s, a.at, a.w, a.pole); any = true; } else a.w = 0; } if (any) me.body.settle(0);
    this.prompt(dt);
  }
  // Called by Cams in 'eyes'. The head rides on the body, but eyes and neck take out most of the shaking, as they really do
  view(cam, dt, reduced) {
    const me = this.me, rig = this.rig, B = this.model.body, d = me.dim, cp = Math.cos(this.pitch); me.g.updateWorldMatrix(true, true); if (!this.owner?.eye) { // in the parent's coordinates, so that the filter does not lag behind the boat
      const P = me.g.parent, h = P.worldToLocal(me.j.head.localToWorld(V(0, d.eye[1] - d.head[1], d.eye[2] - d.head[2]))); h.x -= Math.sin(this.yaw) * 0.045 * cp; h.z -= Math.cos(this.yaw) * 0.045 * cp; if (this.cut) this.local.copy(h); else { const far = h.distanceTo(this.local) > 0.6 ? 30 : 13; this.local.x += (h.x - this.local.x) * ease(dt, far); this.local.z += (h.z - this.local.z) * ease(dt, far); this.local.y += (h.y - this.local.y) * ease(dt, far * 0.85); } this.eye.copy(this.local); if (!this.world && !reduced) { this.eye.x += this.off.x * 0.45; this.eye.z += this.off.z * 0.45; } P.localToWorld(this.eye);
    }
    rig.pos.set(0, 0, 0); rig.yaw = rig.pitch = rig.roll = 0; rig.fov = cam.aspect < 1 ? 82 + 8 * clamp((0.8 - cam.aspect) / 0.3, 0, 1) : 68 - 6 * clamp((cam.aspect - 1.8) / 0.3, 0, 1); /* a phone upright sees a narrow slice, one on its side a very wide one */ const Q = this._vq ||= new THREE.Quaternion(), T = this._tq ||= new THREE.Quaternion();
    if (!this.world) { B.getWorldQuaternion(this.q); T.copy(this._lag ||= this.q.clone()); if (this.cut) T.copy(this.q); else T.slerp(this.q, ease(dt, 9)); this._lag.copy(T); const h = this._bq.setFromAxisAngle(UP, -this.R.sim.s.h), t = h.clone().invert().multiply(T), keep = reduced ? 0 : this.place === 'sit' || this.place === 'helm' ? 0.42 : 0.3; Q.copy(h).multiply(new THREE.Quaternion().slerp(t, keep)); // the horizon stays nearly level, the boat tilts around you
      if (!reduced) { const c = Math.cos(this.yaw), s = Math.sin(this.yaw), ox = this.off.x, oz = this.off.z, g = me.gait * Math.min(1, this.speed); rig.roll += -(ox * c - oz * s) * 0.3 + 0.006 * g * Math.sin(me.cyc * 2 * Math.PI); rig.pitch += (ox * s + oz * c) * 0.2 - 0.004 * g * Math.cos(me.cyc * 4 * Math.PI); if (this.shock > 0.02) { const t2 = this.R.sim.time; rig.pitch += Math.sin(t2 * 47) * 0.012 * this.shock; rig.roll += Math.sin(t2 * 39) * 0.012 * this.shock; } } } else Q.identity();
    for (const f of this.mods) f(rig, dt, this); const e = this._e ||= new THREE.Euler(0, 0, 0, 'YXZ'); e.set(this.pitch + rig.pitch, this.yaw + rig.yaw, rig.roll); cam.quaternion.copy(Q).multiply(T.setFromEuler(e)); if (rig.pos.lengthSq()) this.eye.add(rig.pos.applyQuaternion(Q.multiply(T.setFromAxisAngle(UP, this.yaw)))); cam.position.copy(this.eye); this.dir.set(0, 0, -1).applyQuaternion(cam.quaternion); this.cut = false;
    if (Math.abs(cam.fov - rig.fov) > 0.01) { cam.fov = rig.fov; cam.updateProjectionMatrix(); }
  }

  // ---- what is written on the glass: a dot, and what your hand could do
  hud(root) {
    const u = this.ui = document.createElement('div'); u.id = 'pov'; u.hidden = true; u.innerHTML = '<i id="pov-dot"></i><p id="pov-tip" role="status" hidden><kbd></kbd><span></span></p><div id="pov-pad" aria-hidden="true"><i></i></div>'; root.append(u); this.dot = u.children[0]; this.tipEl = u.children[1]; const pad = u.children[2], nub = pad.firstChild; let id = null;
    const set = e => { const r = pad.getBoundingClientRect(), R = r.width / 2; let x = (e.clientX - r.left - R) / R, y = (e.clientY - r.top - R) / R; const l = Math.hypot(x, y); if (l > 1) { x /= l; y /= l; } this.padRun = l > 1.45; /* pushed past the rim */ pad.classList.toggle('run', this.padRun); this.pad = [x, y]; nub.style.transform = `translate(${x * 34}px,${y * 34}px)`; }, end = e => { if (e.pointerId !== id) return; id = null; this.pad = [0, 0]; this.padRun = false; pad.classList.remove('run'); nub.style.transform = ''; };
    pad.addEventListener('pointerdown', e => { e.preventDefault(); id = e.pointerId; try { pad.setPointerCapture(id); } catch { /* gone already */ } set(e); }); pad.addEventListener('pointermove', e => { if (e.pointerId === id) set(e); }); for (const t of ['pointerup', 'pointercancel', 'lostpointercapture']) pad.addEventListener(t, end);
  }
  prompt(dt) {
    this.scanT = (this.scanT || 0) - dt; if (this.scanT > 0) return; this.scanT = 0.08; const B = this.model.body, p = V(); let best = null, score = 1e9;
    if (!me_busy(this)) for (const t of this.list) { if (t.when && !t.when(this)) continue; const a = t.at(this); if (!a) continue; p.copy(a); if (!t.world) B.localToWorld(p); p.sub(this.eye); const d = p.length(); if (d > (t.r || 1.5)) continue; const ang = Math.acos(clamp(p.dot(this.dir) / (d || 1), -1, 1)); if (ang < 0.1 + Math.atan2(0.2, d) && ang < score) { score = ang; best = t; } }
    if (!best && !me_busy(this)) { if (this.place === 'sit' || this.place === 'helm') { if (!this.model.stand || this.place === 'sit' || this.pitch < -0.3) best = { quiet: true, label: this.place === 'helm' ? 'Leave the helm' : 'Stand up', use: () => this.up() }; } else { const s = this.seat(); if (s) best = { label: { rail: 'Sit with your feet over the side', bask: /rain|storm|night|dusk|dawn|overcast/.test(this.R.day) ? 'Lie down' : 'Lie down in the sun' }[s[4]] || 'Sit down', use: () => this.sit(s) }; } }
    this.target = best; const l = best ? typeof best.label === 'function' ? best.label(this) : best.label : '', k = this.place === 'helm' ? 'Enter' : 'E'; this.dot.className = best && !best.quiet ? 'on' : ''; if (l !== this._l || k !== this._k) { this._l = l; this._k = k; this.tipEl.hidden = !l; this.tipEl.children[0].textContent = k; this.tipEl.children[1].textContent = l; } this.tipEl.classList.toggle('quiet', !!best?.quiet); this.ui.classList.toggle('feet', this.place !== 'helm');
  }
}
const me_busy = P => P.me.moving || P.place === 'away' && !P.list.some(t => t.world) || !!P.owner && !P.owner.walk && P.owner.things !== true;
