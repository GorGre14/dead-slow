// You at the party, seen from inside your own head: a bottle and a cigarette in your own hands, toasts, dancing, and friends who look back at you and talk nonsense.
// The camera and the body are pov.js, the others are party.js, how drunk you are is drunk.js. This file only joins them.
//
//   drink()  smoke()  other()  dance()  cheers()  talk(id)    what the player can ask for
//   drunk                                                    the Drunk of this evening
//   party.js calls before(dt, t) ahead of the people, after(dt, t) behind them, and holds(id) for friends who are busy with you
import * as THREE from 'three';
import { held } from './party-fx.js';
import { DANCES } from './moves.js';
import { Drunk, STAGES } from './drunk.js';
import { TALK, SELF, OFFER, STAGE, EYES, NOEYES, WAKE, ALONE } from './nonsense.js';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v)), S = (a, b, v) => { v = clamp((v - a) / (b - a)); return v * v * (3 - 2 * v); }, rnd = (a, b) => a + Math.random() * (b - a), pick = L => L[Math.floor(Math.random() * L.length)], X = V(1, 0, 0), Y = V(0, 1, 0), wrap = a => Math.atan2(Math.sin(a), Math.cos(a));
// what is in the cool box, and how many swallows are in it
const BAR = [['beer', 'Laško', 6], ['havana', 'Havana cola', 5], ['can', 'Laško can', 7], ['rum', 'Havana Club', 9], ['wine', 'Glass of wine', 5], ['bottle', 'Wine bottle', 12], ['spritz', 'Spritz', 6], ['vodka', 'Vodka', 9], ['water', 'Water', 6]];
const POUR = { vodka: 'Take the vodka', havana: 'Take the Havana cola', rum: 'Take the Havana Club', beer: 'Take the Laško' }; // what a friend may hand you
const SWIG = 2.3, PUFF = 2.7, TOAST = 2.6, NEAR = 0.95 /* metres between friends who talk */, BEAT = 0.17 /* how far off the beat still counts */;

// a turn that points +y along up and +z as near as it can to the other way
const turned = (up, z) => { const y = up.clone().normalize(), c = z.clone().addScaledVector(y, -z.dot(y)).normalize(); return new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(V().crossVectors(y, c), y, c)); };
// Where a held thing is, for eyes at `eye` looking along `yaw`: m = 0 down in front of you, 1 at the lips. o: tilt 0 .. 1 how far a glass is tipped, low: 0 .. 1 looking down, x and y: metres to add at rest
// Returns the point, the way its +y goes, and its turn. For the left hand everything is mirrored
export function place(kind, side, eye, yaw, m, o = {}, u = { top: 0.1, r: 0.02 }) {
  const k = side === 'L' ? -1 : 1, q = new THREE.Quaternion().setFromAxisAngle(Y, yaw), at = (x, y, f) => V(x, y, -f).applyQuaternion(q).add(eye), way = (x, y, f) => V(x, y, -f).applyQuaternion(q).normalize(), low = o.low || 0, x = o.x || 0, y = o.y || 0;
  if (kind === 'cig') { const up = way(k * 0.25, 0.62, 0.75).lerp(way(k * 0.12, -0.12, 1), S(0.35, 1, m)).normalize(); return { at: at(k * 0.12 + x, -0.165 + y - low * 0.06, 0.33 - low * 0.04).lerp(at(k * 0.004, -0.074, 0.05).addScaledVector(up, 0.024), m), up, q: turned(up, way(-k * 0.55, 0.6, 0.25).lerp(way(-k * 0.75, 0.65, 0.1), m)) }; }
  const vape = kind === 'vape', tip = vape ? 0 : (o.tilt || 0) * m, a = vape ? m * 1.35 : tip, up = way(-k * 0.06 * (1 - m), Math.cos(a), -Math.sin(a)), rim = up.clone().multiplyScalar(u.top).add(way(0, Math.sin(a), Math.cos(a)).multiplyScalar(-u.r)), rest = vape ? at(k * 0.15 + x, -0.22 + y - low * 0.07, 0.38 - low * 0.05) : at(k * 0.2 + x, -0.25 + y - low * 0.1 - Math.max(0, u.grip?.y || 0) * 0.4, 0.44 + Math.max(0, u.grip?.y || 0) * 0.5 - low * 0.08);
  return { at: rest.lerp(at(0, -0.08, 0.05).sub(rim), m), up, q: turned(up, vape ? way(0, 0, -1) : way(k * 0.36, 0, 1)) }; // labels are on -z: towards your eyes, and clear of the thumb
}

export class Revel {
  constructor(game) {
    this.G = game; this.drunk = new Drunk({ calm: matchMedia('(prefers-reduced-motion: reduce)').matches }); this.kind = 0; this.items = {}; this.lines = [];
    game.pov.mods.push((rig, dt) => this.rig(rig, dt)); this.chip();
  }
  get pov() { return this.G.pov; }
  get party() { return this.G.party; }
  get on() { return !!this.pov.on && !!this.pov.me; }
  get id() { return this.on ? this.pov.id : null; }
  get drinkName() { return BAR[this.kind][1]; }
  get name() { return this.G.company.people[this.guest?.id]?.o.name || 'them'; }

  // a new round, a new evening
  begin(keep = false) {
    const g = this.G; if (!keep) { const calm = this.drunk.calm; this.drunk = new Drunk({ calm }); } for (const k in this.items) this.items[k].removeFromParent(); this.items = {}; for (const [k] of BAR) g.model.body.add(this.items[k] = held(k)); for (const k of ['cig', 'vape']) g.model.body.add(this.items[k] = held(k));
    this.left = BAR[this.kind][2]; this.hold = 0; this.swig = 0; this.want = 0; this.change = 0; this.cig = null; this.puff = 0; this.puffs = 0; this.side = { d: 'R', s: 'L' }; this.lip = 0; this.put = 0; this.breath = 0; this.light = 0; this.coming = 0; this.lying = 0; this.toast = 0; this.met = null; this.eye = V(); this.guest = null; this.lines.length = 0; this.lineT = 0; this.stare = {}; this.dancing = ''; this.groove = 0; this.offer = null; this.offerT = rnd(18, 30); this.told = new Set(); this.up = 1; this.low = 0; this.bob = 0;
    this.party.guest = this; for (const id in g.company.people) this.thing(id);
  }
  // look at a friend and press E
  thing(id) {
    const g = this.G; this.pov.things.add({ id: 'talk-' + id, r: 2.6, at: () => { const p = g.company.people[id]; return V(p.pos.x, p.pos.y + p.hipY + p.dim.eye[1], p.pos.z); }, label: () => this.offer?.id === id && this.offer.act !== 'cheers' ? this.offer.label : 'Talk to ' + (g.company.people[id]?.o.name || 'them'), when: () => id !== this.id && !!g.company.people[id] && !this.party.away(id, true) && !this.drunk.asleep, use: () => this.offer?.id === id ? this.take() : this.talk(id) });
  }

  // ---- what the player can ask for
  ready() { return this.on && !this.drunk.asleep; }
  drink() { if (!this.ready() || this.change > 0) return; if (this.swig > 0) { this.want = 1; return; } this.hold = 1; if (this.left <= 0) return this.other(0); this.swig = 1e-4; this.gulped = false; }
  // the first press lights one, the next ones draw on it; a vape needs no lighter and never runs out
  smoke(kind = this.cig || 'cig') {
    if (!this.ready()) return; if (this.cig && this.cig !== kind) { this.cig = null; this.then = kind; return; } if (!this.cig) { this.cig = kind; this.puffs = 9; this.puff = 0; if (kind === 'cig') { this.light = 1.5; this.sfx('lighter'); } return; } if (this.light <= 0 && !this.puff) { this.puff = 1e-4; this.drawn = false; }
  }
  vape() { this.smoke(this.cig === 'vape' ? 'cig' : 'vape'); }
  // what is in which hand, for hands.js
  get holding() { const o = { L: null, R: null }; if (!this.on) return o; if (this.hold && this.put < 0.5) o[this.side.d] = BAR[this.kind][0]; if (this.cig && this.lip < 0.5) o[this.side.s] = this.cig; return o; }
  other(step = 1) { if (!this.ready() || this.change > 0) return; if (this.swig > 0) this.swig = 0; this.next = (this.kind + step + BAR.length) % BAR.length; this.change = this.hold > 0 ? 1 : 0.5; this.hold = 1; }
  dance() {
    if (!this.ready()) return; const P = this.party, b = P.beat % 1, off = Math.min(b, 1 - b); if (!P.on) P.toggle(true); if (!this.dancing) { this.groove = 0; this.pov.claim?.('dance', { walk: false, look: true, pose: 'danceStep', update: () => this.restless() }); } else if (off < BEAT) { this.groove++; P.lift(0.02 + 0.006 * Math.min(8, this.groove)); if (this.groove % 4 === 0) { P.shout(2); this.G.ui.toast(`On the beat, ${this.groove} in a row`); } } else this.groove = 0;
    this.dancing = pick(DANCES.filter(d => d !== this.dancing)); this.danceT = 0;
  }
  still() { if (!this.dancing) return; this.dancing = ''; this.pov.release?.('dance'); }
  restless() { const m = this.pov.move, me = this.pov.me, o = this.pov.claims.find(c => c.name === 'dance'); if (o) o.pose = this.dancing; if (!me.spot) me.wantFace = this.pov.yaw; if (m && this.danceT > 0.4 && Math.hypot(m.f || 0, m.s || 0) > 0.3) this.still(); }
  // N: a friend comes over first, and then the glasses go up
  toastWith() { if (!this.ready() || this.toast > 0 || this.coming) return; const id = this.offer?.act === 'cheers' ? this.offer.id : this.nearest(5); this.offer = null; this.hold = 1; if (!id) return this.party.cheers(); this.visit(id, 11); this.met = id; this.coming = 4; }
  cheers() { // party.js raises everybody's glass; here one friend comes close and touches yours
    if (!this.ready()) return; this.hold = 1; this.swig = 0; this.toast = TOAST + 0.6; this.seen = 0; this.rung = false; this.met ||= this.nearest(3);
  }
  talk(id) {
    if (!this.ready() || !id) return; this.visit(id, 12); const p = this.G.company.people[id], sad = this.party.lads, L = [...(sad ? ALONE : []), ...(TALK[id] || []), ...TALK.any, ...(this.drunk.stage > 1 ? TALK.late : [])].filter(c => !this.told.has(c)); if (!L.length) { this.told.clear(); return this.talk(id); }
    const c = pick(L); this.told.add(c); this.lines = c.map(([w, s]) => [w === 'me' ? this.id : w === 'you' ? id : w, s, w === 'me']); this.lineT = 0; this.punch = id; p.gaze = null;
  }
  // what a friend has just offered
  take() { const o = this.offer; if (!o) return; this.offer = null; if (POUR[o.act]) { this.next = BAR.findIndex(b => b[0] === o.act); this.change = 0.6; this.hold = 1; this.want = 1; } else if (o.act === 'cig') { this.cig = null; this.smoke('cig'); } else if (o.act === 'dance') this.dance(); else this.talk(o.id); }

  // ---- friends
  // nobody else may send away a friend who is with you, unless there is work on deck
  holds(id) { const g = this.guest; return !!g && g.id === id && !this.G.round.crew.job && !(this.G.company.shock > 0); }
  nearest(lim) { let best = null, m = lim; for (const id in this.G.company.people) { if (id === this.id || this.party.away(id, true)) continue; const p = this.G.company.people[id], d = Math.hypot(p.pos.x - this.eye.x, p.pos.z - this.eye.z), k = d * (1.6 - this.facing(p)) + (this.apart(this.eye.x, this.eye.z, p.pos.x, p.pos.z) ? 1.5 : 0); if (d < lim && k < m) { m = k; best = id; } } return best; }
  head(p, out = V()) { return out.set(p.pos.x, p.pos.y + p.hipY + p.dim.eye[1], p.pos.z); }
  // 1 = you look straight at this person, 0 = at right angles or away
  facing(p) { return clamp(this.head(p).sub(this.eye).normalize().dot(this.dir)); }
  visit(id, T) {
    const C = this.G.company, p = C.people[id]; if (!p) return; if (this.guest && this.guest.id !== id) this.leave(); if (this.guest) { this.guest.T = Math.max(this.guest.T, T); return; } const me = this.pov.me, d = Math.hypot(p.pos.x - me.pos.x, p.pos.z - me.pos.z), seated = !!p.spot && /sit|rail|lounge|drink|kneesUp|tiller|wheel/.test(p.pose); this.guest = { id, T }; const wall = this.apart(me.pos.x, me.pos.z, p.pos.x, p.pos.z); if (!wall && !p.moving && (d < 1.35 && Math.abs(p.pos.y - me.pos.y) < 0.3 || seated && d < 2.2) || id === 'tony' && /tiller|wheel/.test(p.pose)) return;
    const sp = this.beside(me, me.pose === 'supine' ? { x: this.eye.x, y: me.pos.y, z: this.eye.z } : me.pos); if (!sp) return; this.guest.came = true; p.hurry = true; p.pose = 'stand'; p.walk(C.D.route([p.pos.x, p.pos.y, p.pos.z], sp), sp);
  }
  // the boom between two people, with the sail stowed on it, is like a wall
  apart(ax, az, bx, bz) { const b = this.pov.boom(), dx = b.dx * b.L, dz = b.dz * b.L, ex = bx - ax, ez = bz - az, k = ex * dz - ez * dx; if (Math.abs(k) < 1e-6) return false; const cx = b.x - ax, cz = b.z - az, u = (cx * dz - cz * dx) / k, v = (cx * ez - cz * ex) / k; return u > -0.15 && u < 1.15 && v > 0 && v < 1; }
  // somewhere to stand close to you: in front if there is deck there, at your own height, and on your side of the boom. At the helm on the inboard side, so that you still see where you steer
  beside(me, o) {
    const D = this.G.company.D, helm = this.pov.place === 'helm', inb = o.x > 0 ? -1 : 1, a0 = helm ? 0 : Math.atan2(this.dir.x, -this.dir.z), others = Object.values(this.G.company.people).filter(p => p !== me && p !== this.G.company.people[this.guest?.id]); let best = null, least = 1e9; for (let i = -9; i <= 9; i++) for (const r of helm ? [NEAR, 0.75, 1.2, 1.5] : [NEAR, 0.75, 1.2]) {
      const a = a0 + i * Math.PI / 9; if (helm && Math.abs(a) < 0.95) continue; const y = o.x + Math.sin(a) * r, x = -o.z + Math.cos(a) * r; if (this.pov.solid(x, y) || Math.abs(x) > D.H * 0.84) continue; const h = this.pov.ground(x, y), dh = Math.abs(h - o.y); if (dh > (helm ? 0.85 : 0.75) || others.some(p => Math.hypot(p.pos.x - y, -p.pos.z - x) < 0.42) || this.apart(o.x, o.z, y, -x)) continue; const c = (helm ? Math.abs(a - inb * 1.25) * 0.3 + Math.max(0, Math.abs(a) - 1.75) * 3 /* not behind your back */ : Math.abs(i) * 0.1) + dh * 2.2 + Math.abs(r - NEAR); if (c < least) { least = c; best = [y, h, -x, Math.atan2(o.x - y, -(o.z + x)), 'stand', 0]; } } return best;
  }
  leave() { const g = this.guest; this.guest = null; if (g?.came) { this.G.company.key[g.id] = null; this.G.company.scan = 0; } }

  // ---- ahead of the people: whose eyes are on you
  before(dt) {
    if (!this.on) { this.quit(); return; } const g = this.G, C = g.company, me = this.pov.me; this.see(); const gz = [this.eye.x, this.eye.y, this.eye.z];
    if (this.guest) { this.guest.T -= dt; const p = C.people[this.guest.id]; if (!p || this.guest.T <= 0 || !this.holds(this.guest.id) || this.party.away(this.guest.id, true)) this.leave(); else { p.gaze = gz; if (this.guest.came && !p.moving) { const low = me.pose === 'supine', o = low ? this.eye : me.pos; p.spot[3] = Math.atan2(o.x - p.pos.x, -(o.z - p.pos.z)); p.pose = low ? 'crouch' : this.dancing || this.party.dancing && !this.lines.length && this.toast <= 0 ? this.guest.d ||= pick(DANCES) : 'stand'; } } }
    for (const id in C.people) { const p = C.people[id]; if (p === me || this.party.away(id, true)) continue; const d = this.head(p).distanceTo(this.eye), f = this.facing(p); let s = this.stare[id] || 0; s = d < 4 && f > 0.975 ? Math.min(3, s + dt) : Math.max(0, s - dt * 0.7); this.stare[id] = s;
      if (s > 0.5 || this.toast > 0 && d < 4 || this.speaking === me && d < 3 || this.offer?.id === id) p.gaze = gz; if (s > 2.4 && p.laugh <= 0 && p.say <= 0) { this.stare[id] = -6; p.laugh = 1.4; this.party.sfx.push({ t: 'laugh', id, fem: !!p.o.fem }); } }
    if (this.coming > 0) { this.coming -= dt; const p = C.people[this.met]; if (this.coming <= 0 || !p || !p.moving && !(p.via > 0)) { this.coming = 0; this.party.cheers(); } }
    this.hospitality(dt); this.chatter(dt);
  }
  quit() { if (this.dancing) this.still(); if (this.guest) this.leave(); for (const k in this.items) this.items[k].visible = false; this.offer = null; this.lines.length = 0; if (this.strip) this.strip.hidden = true; if (this.G.pov.drunk) this.G.pov.drunk = this.drunk.level; }
  // now and then somebody comes over with something
  hospitality(dt) {
    if (this.offer) { if ((this.offer.T -= dt) < 0) { const o = this.offer; this.offer = null; if (this.guest?.id === o.id) this.say([[o.id, pick(OFFER.no)]]); } return; } if (!this.party.mellow || this.lines.length || this.toast > 0 || this.drunk.asleep || this.pov.place === 'away') return; if ((this.offerT -= dt) > 0) return; this.offerT = rnd(32, 65);
    const id = this.nearest(4.5); if (!id || this.G.company.job === id) return; const acts = ['cheers', pick(Object.keys(POUR)), 'talk', ...(this.cig ? [] : ['cig']), ...(this.dancing || !this.party.on || this.pov.place === 'helm' ? [] : ['dance'])], act = pick(acts); this.visit(id, 15); if (act === 'talk') return this.talk(id); this.offer = { id, act, T: 13, label: { ...POUR, cig: 'Take a cigarette', dance: 'Dance', cheers: '' }[act] }; this.say([[id, pick(OFFER[act])]]);
  }
  say(L) { this.lines = L.map(([w, s]) => [w, s, w === this.id]); this.lineT = 0; }
  chatter(dt) {
    if (!this.lines.length) { if (this.lineT > 0) this.lineT -= dt; else this.speaking = null; return; } if ((this.lineT -= dt) > 0 || this.guest?.came && this.G.company.people[this.guest.id]?.moving) return; const [id, s, mine] = this.lines.shift(), C = this.G.company, p = C.people[id]; if (!p) return; const text = mine ? this.drunk.slur(s) : s, T = 1.5 + text.length * 0.05; this.lineT = T; this.speaking = p; p.talk(T * 0.75); this.G.stage.say({ by: id, text }); this.G.ui.say({ who: mine ? 'You' : p.o.name, text, tone: 'calm' }); if (this.guest) this.guest.T = Math.max(this.guest.T, T + 3); const co = this.G.coach; if (co) { co.wait = Math.max(co.wait || 0, T + 1); co.quiet = 0; }
    if (!this.lines.length && this.punch) { this.party.laugh(3, this.id); this.party.lift(0.05); this.punch = null; }
  }

  // ---- your eyes, in the boat's own coordinates
  see() {
    const me = this.pov.me, B = this.G.model.body, h = me.j.head, d = me.dim; me.g.updateWorldMatrix(true, true); this.eye.copy(this.pov.place === 'away' ? this.pov.eye : h.localToWorld(V(0, d.eye[1] - d.head[1], d.eye[2] - d.head[2]))); B.worldToLocal(this.eye); const cp = Math.cos(this.pov.pitch); this.eye.x -= Math.sin(this.pov.yaw) * 0.045 * cp; this.eye.z -= Math.cos(this.pov.yaw) * 0.045 * cp; /* as pov.js does */ const q = this._q ||= new THREE.Quaternion(); this.dir = (this.dir || V()).copy(this.pov.dir).applyQuaternion(B.getWorldQuaternion(q).invert()).normalize();
  }
  sfx(t, what) { this.party.sfx.push({ t, id: this.id, what }); }

  // ---- behind the people: hands, bottle, smoke, and what the drink does
  after(dt, t) {
    if (!this.on) return; const D = this.drunk, P = this.party, pov = this.pov, me = pov.me; D.update(dt); pov.drunk = D.level; pov.eyes = D.eyes; pov.stagger = D.stagger; this.wake(D); this.see();
    if (me.wet > 8.5) D.shock(0.8); if (this.dancing) this.danceT += dt; this.toast = Math.max(0, this.toast - dt); const away = pov.place === 'away' || D.asleep, yaw = Math.atan2(-this.dir.x, -this.dir.z), pit = Math.asin(clamp(this.dir.y, -1, 1)), bounce = this.dancing ? 0.035 * Math.cos(P.beat * 2 * Math.PI) : 0, sway = this.dancing ? 0.05 * Math.sin(P.beat * Math.PI) : 0;
    this.up += ((away ? 0 : 1) - this.up) * Math.min(1, dt * 5); this.low += (clamp(-pit - 0.25, 0, 0.7) - this.low) * Math.min(1, dt * 8); this.share(dt); this.glass(dt, yaw, bounce, sway); this.fag(dt, yaw, bounce, sway); this.draw(dt);
  }
  // Who gets which hand. The boat comes first: hands.js says how many hands it needs and which. The drink likes the right hand, a cigarette the left, or the right when there is no drink
  share(dt) {
    const H = this.G.hands, grab = this.pov.held && this.pov.place !== 'helm', n = Math.max(grab ? 1 : 0, H?.needs ?? (this.pov.place === 'helm' ? 1 : 0)), busy = n === 1 ? (H?.needs ? H.side : grab ? this.pov.gripSide : this.G.company.helmSide > 0 ? 'L' : 'R') : '', free = busy === 'R' ? 'L' : 'R', drink = !!this.hold, both = drink && !!this.cig, other = c => c === 'L' ? 'R' : 'L';
    const d = drink || !this.cig ? free : other(free), s = !this.cig ? other(d) : both ? other(d) : free; // the hand each one should be in
    const step = (v, on) => clamp(v + (on ? 1 : -1) * dt * 3.2); this.put = step(this.put, n >= 2 || drink && d !== this.side.d); if (this.put >= 1 || !drink) this.side.d = d; // changing hands: down, and up on the other side
    const lips = n >= 2 || both && n === 1; if (this.cig === 'vape' && lips) { this.lip = step(this.lip, true); } else this.lip = step(this.lip, lips || !!this.cig && s !== this.side.s); if (this.lip >= 1 || !this.cig) this.side.s = s;
  }
  // The drink lives low in front of you, comes up to the mouth, or goes out to meet a friend's
  glass(dt, yaw, bounce, sway) {
    if (this.change > 0) { const c = this.change; this.change = Math.max(0, c - dt / 0.9); if (this.next != null && (c > 0.5 && this.change <= 0.5 || this.change <= 0)) { this.kind = this.next; this.next = null; this.left = BAR[this.kind][2]; this.sfx('open', this.kind); } if (this.change === 0 && this.want) { this.want = 0; this.drink(); } }
    const [kind, , full] = BAR[this.kind], o = this.items[kind], u = o.userData, side = this.side.d, k = side === 'L' ? -1 : 1; for (const [q] of BAR) if (q !== kind) this.items[q].visible = false; const hid = Math.max(this.put, this.change > 0 ? 1 - Math.abs(this.change - 0.5) * 2 : 0), w = this.w = clamp((this.w || 0) + (this.hold && this.up > 0.5 ? 1 : -1) * dt * 3), show = S(0, 1, w) * (1 - S(0, 1, hid)); o.visible = show > 0.03; u.level?.(this.left / full); if (u.liquid) u.liquid.scale.y = Math.max(0.002, 0.15 * this.left / full); if (this.put > 0.3) this.swig = 0;
    if (this.swig > 0) { const was = this.swig; this.swig += dt / SWIG; if (!this.gulped && this.swig > 0.42) { this.gulped = true; this.left--; this.drunk.drink(kind); this.sfx('gulp');
        if (kind !== 'water' && this.drunk.stage >= 3) this.sfx('roar');
        this.party.lift(0.012); if ((kind === 'vodka' || kind === 'rum') && this.drunk.stage < 3) this.burn = 1; } if (this.want && was < 0.62 && this.swig >= 0.62 && this.left > 0) { this.want = 0; this.swig = 0.3; this.gulped = false; } if (this.swig >= 1) { this.swig = 0; this.want = 0; if (this.left <= 0) { this.next = this.kind; this.change = 1; } } }
    const g = this.swig, m = g > 0 ? S(0, 0.3, g) * (1 - S(0.7, 1, g)) : 0, glass = kind === 'wine' || kind === 'spritz' || kind === 'havana', tilt = 0.35 + S(0.22, 0.42, g) * (glass ? 0.75 : 1.2 + 0.35 * (1 - this.left / full)); this.sip = m; if (!o.visible) return;
    const q = place(kind, side, this.eye, yaw, m, { tilt, low: this.low, x: sway, y: bounce - (1 - show) * 0.42 + (/Up|Fist/.test(this.dancing) ? 0.2 : 0) }, u); this.clink(q.at, k, yaw, dt); this.carry(side, o, q, show, dt, m > 0.1 ? [k * 0.42, -1, 0.05] : null);
  }
  // the toast: glasses meet halfway, and in this country you look the other one in the eyes
  clink(pos, k0, yaw, dt) {
    if (this.toast <= 0) return; const u = TOAST + 0.6 - this.toast, k = S(0, 0.7, u) * (1 - S(2.1, 2.9, u)), p = this.met && this.G.company.people[this.met], meet = V(k0 * 0.08, -0.06, -0.62).applyAxisAngle(Y, yaw).add(this.eye); let d = 9; if (p) { const h = this.head(p); d = h.distanceTo(this.eye); if (d < 1.7) { meet.copy(h).add(this.eye).multiplyScalar(0.5); meet.y -= 0.19; } if (u > 0.5 && u < 2.1) this.seen += this.facing(p) > 0.96 ? dt : 0; }
    pos.lerp(meet, k); this.reachT = k; if (!this.rung && u > 1.15) { this.rung = true; if (p && d < 1.7) this.sfx('clink'); } if (this.toast - dt <= 0) { this.reachT = 0; if (p && d < 2.2) { const ok = this.seen > 0.7; if (ok) this.party.lift(0.12); this.say([[this.met, pick(ok ? EYES : NOEYES)]]); } this.met = null; this.drink(); }
  }
  // where a friend's glass should be while you two touch glasses; party.js asks
  meet(id) { if (id !== this.met || !(this.reachT > 0)) return null; const p = this.G.company.people[id], h = this.head(p); if (h.distanceTo(this.eye) > 1.7) return null; const m = h.add(this.eye).multiplyScalar(0.5), d = V(p.pos.x - this.eye.x, 0, p.pos.z - this.eye.z).normalize(); m.y -= 0.19; return { at: m.addScaledVector(d, 0.075), k: this.reachT }; }
  // The cigarette: between two fingers, at the lips to draw on it, and left between the lips when both hands are needed
  fag(dt, yaw, bounce, sway) {
    const kind = this.cig || this.last || 'cig', o = this.items[kind], u = o.userData, vape = kind === 'vape', side = this.side.s, k = side === 'L' ? -1 : 1, w = this.cw = clamp((this.cw || 0) + (this.cig && this.up > 0.5 ? 1 : -1) * dt * 3); this.last = kind; this.items[vape ? 'cig' : 'vape'].visible = false; o.visible = w > 0.03; if (this.breath > 0) this.exhale(dt, yaw, vape); if (!o.visible) { this.puff = 0; if (this.then) { const n = this.then; this.then = null; this.last = null; this.smoke(n); } return; }
    if (this.light > 0) { this.light -= dt; if (this.light <= 0) { this.puff = 0.3; this.drawn = false; } } const parked = this.lip > 0.97;
    if (this.puff > 0) { this.puff += dt / PUFF; if (!this.drawn && this.puff > 0.62) { this.drawn = true; this.breath = vape ? 2.2 : 1.5; this.sfx('exhale', this.cig); if (!vape && --this.puffs <= 0) this.stub = 1; } if (this.puff >= 1) { this.puff = 0; if (this.stub) { this.stub = 0; this.cig = null; } } }
    const g = this.puff, m = Math.max(S(0, 1, this.lip), this.light > 0 ? S(1.5, 1.1, this.light) : 0, g > 0 ? S(0, 0.28, g) * (1 - S(0.6, 0.92, g)) : 0), drag = Math.max(g > 0 ? S(0.3, 0.42, g) * (1 - S(0.52, 0.6, g)) : 0, this.light > 0 ? 0.6 : 0), q = place(kind, side, this.eye, yaw, m, { low: this.low, x: sway, y: bounce - (1 - w) * 0.42 }, u);
    if (parked) { o.position.copy(q.at); o.quaternion.copy(q.q); if (o.parent !== this.G.model.body) this.G.model.body.add(o); } else this.carry(side, o, q, w, dt);
    if (vape) { u.ember.material.color.setRGB(0.05 + 0.1 * drag, 0.08 + 1.4 * drag, 0.12 + 2.6 * drag); if (this.fire) this.fire.visible = false; return; } u.ember.material.color.setRGB(0.9 + 3 * drag, 0.22 + 0.6 * drag, 0.03);
    const tip = this.world(q.at.clone().addScaledVector(q.up, u.top)), fx = this.party.fx; if ((this.wisp = (this.wisp || 0) - dt) < 0 && this.light <= 0) { this.wisp = 0.07; fx.smoke(tip.x, tip.y, tip.z, 0, 0.16, 0, 0.12); } if (this.light > 0.35 && this.light < 1.1) this.flame(tip); else if (this.fire) this.fire.visible = false;
  }
  // grips.js closes the fingers round it; it wants the place in the world
  carry(side, o, q, w, dt, pole) { const B = this.G.model.body, wq = B.getWorldQuaternion(new THREE.Quaternion()); this.pov.hand(side, { at: q.at, w: 0, pri: 2 }); this.pov.me.hold(side, o, B.localToWorld(q.at.clone()), wq.multiply(q.q), w, dt, pole); }
  flame(p) { const f = this.fire ||= new THREE.Mesh(new THREE.SphereGeometry(0.0032, 10, 8), new THREE.MeshBasicMaterial({ color: new THREE.Color(3, 1.5, 0.35), transparent: true, opacity: 0.85, depthWrite: false })); if (f.parent !== this.G.scene) this.G.scene.add(f); f.visible = true; f.position.copy(p); f.position.y += 0.004; f.scale.set(1, 2.6 + 0.5 * Math.sin(this.drunk.t * 41), 1); f.updateMatrixWorld(); }
  exhale(dt, yaw, vape) { this.breath -= dt; if (this.breath > (vape ? 2 : 1.35) || (this.ex = (this.ex || 0) - dt) > 0) return; this.ex = vape ? 0.018 : 0.03; const p = this.world(V(0, -0.09, -0.09).applyAxisAngle(Y, yaw).add(this.eye)), d = this.pov.dir, k = 1.5 * Math.min(1, this.breath + 0.15); this.party.fx.smoke(p.x, p.y, p.z, d.x * k, d.y * k - 0.08, d.z * k, vape ? 1.15 : 0.75); }
  world(v) { return this.G.model.body.localToWorld(v); }

  // ---- the drink talks
  wake(D) {
    const P = this.party, near = () => this.nearest(5); for (const e of D.events.splice(0)) {
      if (e.t === 'hic') { this.sfx('hic'); if (Math.random() < 0.4) P.laugh(1, this.id); } else if (e.t === 'stage') { this.label(); const id = near(), L = STAGE[e.stage]; if (e.up && L) this.say(e.stage % 2 || !id ? [[this.id, pick(L.me)]] : [[id, pick(L.you)]]); }
      else if (e.t === 'out') { this.still(); if (this.guest) this.leave(); this.offer = null; this.hold = 0; this.cig = null; this.lines.length = 0; this.fall(); this.sfx('thud'); P.laugh(4, this.id); } else if (e.t === 'awake') { const id = this.guest?.id || near(); this.lying = 5; if (id) { this.visit(id, 12); this.say([[id, pick(WAKE)], [this.id, pick(SELF.awake)]]); } } }
  }
  // The lights go out where you stand. If the boat is at rest your friends carry you to the foredeck, and you wake up under the sky with their faces above you
  fall() {
    const v = this.pov, s = this.G.round.sim.s, rest = Math.max(s.main, s.jib) < 0.1 && Math.abs(s.roll) < 0.2 && !v.world; if (v.place === 'away') return; if (v.place !== 'stand') v.up(); let done = false, watch = 0; this.lying = 0;
    v.claim('out', { walk: false, look: false, pose: 'crouch', update: dt => { const c = v.claims.find(q => q.name === 'out'), me = v.me; if (rest && !done && this.drunk.eyes.lids >= 1 && this.drunk.out < 4) { done = true; const sp = this.G.company.sun[0]; me.place([...sp.slice(0, 4), 'supine', 0]); v.cut = true; v.yaw = -sp[3]; v.pitch = 0.75; c.pose = 'supine'; c.look = true; watch = 1; } if (watch === 1 && !v.cut && me.pose === 'supine') { watch = 2; const id = this.nearest(9); if (id) this.visit(id, 14); } if (watch) this.nurse(dt); if (!this.drunk.asleep && (this.lying -= dt) <= 0) { v.release('out'); v.up(); } } });
  }
  // one of them kneels down next to your head, and that face is the first thing you see
  nurse(dt) {
    const v = this.pov, p = this.G.company.people[this.guest?.id]; if (!p || p.moving) return; if (!this.drunk.asleep && this.lying < 3) { if (this.lying < 1) v.pitch *= Math.exp(-dt * 4); return; } const h = this.head(p).sub(this.eye), k = 1 - Math.exp(-dt * 3), d = Math.atan2(-h.x, -h.z) - v.yaw; v.yaw += Math.atan2(Math.sin(d), Math.cos(d)) * k; v.pitch += (clamp(Math.atan2(h.y, Math.hypot(h.x, h.z)), 0.2, 1.1) - v.pitch) * k;
  }
  // what the evening does to the picture: sway, the tilt of a swallow, the dance, and lying on the deck
  rig(r, dt) {
    if (!this.on) return; const w = this.drunk.sway, c = this.drunk.calm ? 0.3 : 1, b = this.party.beat; let x = w.x, y = w.y; r.yaw += w.yaw; r.pitch += w.pitch; r.roll += w.roll; const m = this.sip || 0; r.pitch += 0.3 * m; if (this.burn > 0) { this.burn -= dt / 0.9; r.pitch -= 0.1 * Math.sin(Math.PI * clamp(this.burn)); r.roll += c * 0.02 * Math.sin(this.burn * 40) * clamp(this.burn); }
    this.dw = (this.dw || 0) + ((this.dancing ? 1 : 0) - (this.dw || 0)) * Math.min(1, dt * 4); if (this.dw > 0.01) { const k = c * this.dw; r.roll -= k * 0.035 * Math.sin(b * Math.PI); r.pitch -= k * 0.02 * Math.cos(b * 2 * Math.PI); }
    r.pos.x += x; r.pos.y += y;
  }

  // ---- a line at the bottom of the picture: what is in your hands and which key does what
  chip() { const e = this.strip = document.createElement('div'); e.id = 'revel'; e.hidden = true; e.addEventListener('click', q => { const b = q.target.closest('button'); if (b) { this.G.act(b.dataset.do); b.blur(); } }); (document.getElementById('ui') || document.body).append(e); }
  label() { this.said = ''; }
  draw() {
    const e = this.strip, hide = this.G.mode !== 'play' || this.G.paused || this.drunk.asleep; if (e.hidden !== hide) e.hidden = hide; if (hide) return; const o = this.offer, k = (c, s, a) => `<button type="button" data-do="${a}"><kbd>${c}</kbd>${s}</button>`, h = `<b>${STAGES[this.drunk.stage]}</b>` + k('Z', `${this.drinkName}, ${this.left} left`, 'drink') + k('Y', 'Another drink', 'other') + k('L', this.cig === 'vape' ? 'Vape' : this.cig ? 'Smoke' : 'Light one', 'smoke') + k('Shift L', this.cig === 'vape' ? 'Cigarette' : 'Vape', 'vape') + k('O', this.dancing ? 'Next move' : 'Dance', 'dance') + k('N', o?.act === 'cheers' ? 'Toast with ' + this.G.company.people[o.id].o.name : 'Toast', 'cheers'); if (h !== this.said) { this.said = h; e.innerHTML = h; }
  }
}
