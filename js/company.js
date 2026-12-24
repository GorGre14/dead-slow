// The people on board and what they do: Toni steers, the others take lines, fend off, hoist, drop the anchor, hike out, and lie in the sun when there is nothing to do.
// No physics here: this only shows what crew.js and physics.js are doing. Body coordinates: x forward, y starboard; in three.js that is [y, height, -x].
import * as THREE from 'three';
import { Person, CASTS, castFor, dressed } from './people.js';
import { Human } from './human.js';
import { skin } from './pi702.js';
import { Builder, std, canvasTex } from './kit.js';
import { Party } from './party.js';
import { coolbox, bottleOf, cushion, cloth } from './drinks.js';
import { BANTER } from './banter.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z), clamp = (v, a, b) => Math.min(b, Math.max(a, v)), HALF = Math.PI / 2, sg = v => v < 0 ? -1 : 1;

// ---- where feet can go on this boat
class Deck {
  constructor(model, b) {
    this.b = b; const H = this.H = b.loa / 2, q = model.q; this.model = model;
    if (q) Object.assign(this, { edge: x => q.at(x, q.sheer(x)), dk: x => q.sheer(x) + 0.035, r0: q.r0, r1: q.r1, cw: x => x > q.r0 && x < q.r1 ? q.cw(x) : 0, CW: q.CW, coam: 0.17, sole: q.sole + 0.02, bench: q.sole + 0.02, c0: q.c0, c1: q.c1, top: x => q.sheer(x) + 0.03 + q.cab(x), benchIn: q.CW * 0.5 });
    else Object.assign(this, { edge: x => skin(b, x, 1), dk: x => model.deckY(x) + 0.004, r0: -1.28, r1: 1.85, cw: x => x > -1.28 && x < 1.85 ? 0.86 * Math.pow(1 - Math.pow((x + 1.28) / 3.13, 2.6) * 0.92, 0.75) : 0, CW: 0.66, coam: 0.02, sole: 0.25, bench: 0.21, c0: -3.52, c1: -1.28, top: x => model.cabTop(x) + 0.01, benchIn: 0.36 });
    const N = this.nodes = [], L = this.links = [], add = (x, y, z, o = {}) => N.push({ x, y, z, ...o, i: N.length }) - 1, link = (a, b) => { L.push([a, b]); };
    const cm = (this.c0 + this.c1) / 2, xs = [(this.c0 - H) / 2, cm, this.c1 + 0.15, (this.r0 + this.r1) / 2, this.r1 + 0.05, H * 0.72], low = model.boomY - this.sole < 2;
    this.lane = [-1, 1].map(s => xs.map(x => add(x, s * this.side(x), this.dk(x)))); for (const l of this.lane) for (let i = 1; i < l.length; i++) link(l[i - 1], l[i]);
    const C = add(cm + (q ? 0.35 : 0.05), 0, this.sole, { duck: low }), F = add((this.r1 + H * 0.72) / 2, 0, this.dk(this.r1 + 0.5) + 0.03), B = add(H * 0.8, 0, this.dk(H * 0.8) + 0.02); this.C = C; for (const l of this.lane) { link(l[1], C); link(l[4], F); link(l[5], F); link(l[5], B); } link(F, B); this.F = F;
    this.nb = N.map(() => []); for (const [a, b] of L) { const d = Math.hypot(N[a].x - N[b].x, N[a].y - N[b].y, (N[a].z - N[b].z) * 2) + (N[a].duck || N[b].duck ? 0.6 : 0); this.nb[a].push([b, d]); this.nb[b].push([a, d]); }
  }
  side(x) { const out = this.edge(x) - 0.16, inn = x > this.c0 && x < this.c1 ? this.CW + this.coam : this.cw(x) * 0.96; return inn > 0.05 ? Math.min(out, Math.max((inn + out) / 2, inn + 0.1)) : out * 0.62; }
  surf(x, y) { const a = Math.abs(y); return x > this.c0 && x < this.c1 && a < this.CW ? this.sole : a < this.cw(x) * 0.86 ? this.roof(x, a) : this.dk(x); }
  // Blue Balls has a rounded coachroof, lower towards the sides
  roof(x, a) { if (this.model.q) return this.top(x); const d = this.model.deckY(x), c = Math.pow(a / this.cw(x), 1 / 0.62); return d - 0.004 + (this.model.cabTop(x) - d - 0.02) * Math.pow(1 - c * c, 0.3); }
  // a spot in three.js terms: [x, height, z, facing, pose, drop]
  at(x, y, face, pose, drop = 0, up = null) { return [y, up ?? this.surf(x, y), -x, face, pose, drop]; }
  route(from, to) { // both as [x, height, z]; returns points on the way
    const N = this.nodes, d2 = (p, n) => Math.hypot(-p[2] - n.x, p[0] - n.y, (p[1] - n.z) * 1.6), dist = N.map(() => 1e9), prev = N.map(() => -1), open = new Set(); if (Math.hypot(from[0] - to[0], from[2] - to[2]) < 0.75) return [];
    N.forEach((n, i) => { const d = d2(from, n); if (d < 1.9) { dist[i] = d * 1.25; open.add(i); } }); if (!open.size) { const i = N.reduce((a, n, k) => d2(from, n) < d2(from, N[a]) ? k : a, 0); dist[i] = 0; open.add(i); }
    while (open.size) { let k = -1; for (const i of open) if (k < 0 || dist[i] < dist[k]) k = i; open.delete(k); for (const [j, d] of this.nb[k]) if (dist[k] + d < dist[j]) { dist[j] = dist[k] + d; prev[j] = k; open.add(j); } }
    let e = -1, best = 1e9; N.forEach((n, i) => { const d = d2(to, n); const c = dist[i] + d * (d < 1.9 ? 1.25 : 3); if (c < best) { best = c; e = i; } }); const out = []; for (let i = e; i >= 0; i = prev[i]) out.unshift([N[i].y, N[i].z, -N[i].x, !!N[i].duck]);
    if (out.length > 1 && Math.hypot(out[0][0] - from[0], out[0][2] - from[2]) < 0.35) out.shift(); return out;
  }
}

// ---- things that lie about on a day out
function towelTex(a, b) { return canvasTex(64, 256, (c, w, h) => { c.fillStyle = b; c.fillRect(0, 0, w, h); c.fillStyle = a; for (let y = 0; y < h; y += 32) c.fillRect(0, y, w, 16); c.fillStyle = '#fff'; for (const y of [0, h - 5]) c.fillRect(0, y, w, 5); }); }
let TW = null; const towelMats = () => TW ||= [['#1c5f9e', '#f4f1e6'], ['#e06a4b', '#fbe9d6'], ['#2d8a7b', '#f2efe2']].map(c => std({ map: towelTex(...c), roughness: 0.97, side: THREE.DoubleSide }));
function towel(deck, sp, k) { // follows the deck under it
  const n = 12, m = 4, g = new THREE.PlaneGeometry(0.62, 1.72, m, n), p = g.attributes.position, c = Math.cos(-sp[3]), s = Math.sin(-sp[3]); for (let i = 0; i < p.count; i++) { const u = p.getX(i), v = p.getY(i) + 0.02, x = sp[0] + u * c - v * s * 1, z = sp[2] - u * s - v * c, e = Math.max(0.1, deck.edge(clamp(-z, -deck.H + 0.1, deck.H - 0.25)) - 0.03), X = clamp(x, -e, e); p.setXYZ(i, X, deck.surf(-z, X) + 0.014 + 0.004 * Math.sin(u * 19 + v * 7), z); }
  g.computeVertexNormals(); const t = new THREE.Mesh(g, towelMats()[k % 3]); t.receiveShadow = true; t.visible = false; return t;
}
function bag() { const B = new Builder(); B.box('matte', '#20639b', 0, 0.13, 0, 0.36, 0.26, 0.24); B.box('matte', '#f2f3f1', 0, 0.275, 0, 0.375, 0.035, 0.255); B.tube('matte', '#f2f3f1', [[-0.16, 0.24, 0], [-0.12, 0.4, 0], [0.12, 0.4, 0], [0.16, 0.24, 0]], 0.011, 14, 6); return B.mesh(); }
function cup(c) { const B = new Builder(); B.bar('gloss', c, [0, 0, 0], [0, 0.1, 0], 0.029, 0.036, 14); return B.mesh(); }

const SEATED = new Set(['sit', 'kneesUp', 'rail', 'supine', 'flat', 'prone', 'hike', 'lounge', 'drink', 'sheet', 'sitDance', 'sitClap', 'crouch', 'fend', 'mope', 'chin', 'railMope', 'railWave', 'recline', 'cling']);
// Four posts work the boat, named after those who usually fill them: iris at the bow, vida astern, fair and dark amidships. Guests have no post and sit where there is room. CASTS in people.js says who fills which.
const FACES = 7, MATES = ['iris', 'vida', 'fair', 'dark'];
export class Company {
  constructor(round, model, cast = 'party') {
    this.R = round; this.m = model; this.cast = round.sc.crew || (CASTS[cast] ? cast : 'party'); const b = round.b, D = this.D = new Deck(model, b), H = D.H; this.people = {}; this.key = {}; this.t = 0; this.scan = 0; this.quiet = 0; this.relaxT = 0; this.turn = 0; this.shock = 0; this.fend = null; this.sailT = {}; this.trimT = 0; this.last = {}; this.helmSide = 1; this.helmT = 0; this.warm = true; this.extra = new THREE.Group(); model.body.add(this.extra);
    const time = round.day || round.sc.time, blow = round.env.mean > 9.8; /* 19 knots: jackets on */ this.cool = blow || ['dusk', 'night', 'dawn', 'rain', 'storm'].includes(time); const who = { ...castFor(this.cast, this.cool, b.kit?.people), ...(round.o?.cast?.who || {}) }; /* those an exercise puts in the water are ours as soon as they are fetched */ this.hands = Object.keys(who).filter(id => id !== 'tony'); for (const id in who) { const p = this.people[id] = new Person(dressed(who[id], this.cool && !round.o?.cast?.who?.[id], time), Human); model.body.add(p.g); }
    this.quay = this.berthSide(); const sail = !!(round.sc.sail || round.sc.far || round.goal.g.type === 'anchor'), bg = bag(); bg.position.set(-(D.CW - 0.22) * 0.9, D.model.q ? D.sole : D.bench + 0.01, -(D.c1 - 0.3)); bg.visible = sail && !!model.q; this.extra.add(bg); const cx = D.r0 + 0.32; [['#c9502c', 0.18], ['#2f7f86', 0.3]].forEach(([c, y]) => { const u = cup(c); u.position.set(y, D.top(cx) + (model.q ? 0 : 0.03), -cx); u.visible = sail && !model.q; this.extra.add(u); });
    // the picnic: foam boxes with ice in the cockpit well, cola on the roof
    this.food = new THREE.Group(); this.food.visible = sail; this.extra.add(this.food); [0, 1].forEach(i => { const o = coolbox(i); o.position.set(model.q ? (i ? -1 : 1) * 0.02 : 0, D.sole, -(D.c1 - 0.22 - i * 0.37)); this.food.add(o); }); if (!model.q) [0, 1].forEach(i => { const o = bottleOf('cola'), x = D.r0 + 0.3 + i * 0.1; o.rotation.set(0.06 * i, 0, -Math.PI / 2); o.position.set(0.18, D.top(x) + 0.025, -x - 0.3); this.food.add(o); });
    { const x = D.r1 + Math.min(0.95, (H - D.r1) * 0.42), y = -Math.min(0.33, D.edge(x) - 0.32); this.bed = D.at(x, y, Math.PI + 0.06, 'recline'); this.bed[1] = this.surfAround(this.bed) + 0.015; this.nest = new THREE.Group(); const c = cushion(), X = x + 0.37; c.position.set(y + 0.03, this.bed[1] + 0.16, -X); c.scale.y = 1.4; c.rotation.x = 0.6; this.nest.add(c, cloth(D, x - 0.25, 0.05)); this.nest.visible = false; this.extra.add(this.nest); }
    this.sun = [this.D.at(D.r1 + (H - D.r1) * 0.42, 0.33, 0.06, 'supine'), this.D.at(D.r1 + (H - D.r1) * 0.42, -0.36, Math.PI - 0.1, 'flat')]; if (H > 5) { for (const s of this.sun) { s[2] = -(D.r1 + 0.95); s[0] *= 1.35; } } this.sun.forEach(s => { s[1] = this.surfAround(s) + 0.015; }); this.towels = this.sun.map((s, i) => { const t = towel(D, s, i + (b.loa > 10 ? 1 : 0)); this.extra.add(t); return t; });
    this.duck = 0; this.player = null; this.helmsman = 'tony'; /* player: { id, free, step } while somebody is played in first person, free unless at the helm (pov.js) */ this.party = new Party(this, round, model); this.party.lines = BANTER; this.sea = this.party.group; // sea: those who are off the boat, and everything in the air
    this.plan(0); for (const id in this.people) this.people[id].snap = true; this.apply(true); for (const id in this.people) this.people[id].update(1 / 30, 0); this.warm = false;
  }
  surfAround(s) { let y = 0; for (const d of [-0.6, 0, 0.6]) y = Math.max(y, this.D.surf(-s[2] + d, s[0])); return y; }
  // which side comes to lie against the quay: +1 starboard, -1 port
  berthSide() {
    const R = this.R, l = R.sim.lines.find(q => Math.abs(q.bp[1]) > 0.3); if (l) return sg(l.bp[1]); const g = R.goal.g; if (g.type === 'berth' && R.H.cleatsNear && R.crew.defs[0].rule !== 'quay') { const h = g.h * Math.PI / 180; let n = 0; for (const c of R.H.cleatsNear(g.x, g.z, R.b.loa * 0.75)) { const y = (c.x - g.x) * Math.cos(h) + (c.z - g.z) * Math.sin(h); if (Math.abs(y) > R.b.beam * 0.4 && Math.abs(y) < R.b.beam * 0.5 + 2.5) n += Math.sign(y); } if (n) return sg(n); } return -1;
  }
  who(id) { return { bow: 'iris', bspring: 'dark', mid: 'dark', stern: 'vida', sspring: 'fair', sternP: 'fair', sternS: 'vida', lazy: 'dark', buoy: 'iris' }[id] || 'dark'; }
  // no side deck beside the cockpit (a narrow stern): stand on the bench instead
  footing(sp) { const D = this.D, x = -sp[2], y = sp[0]; if (x > D.c0 && x < D.c1 && Math.abs(y) < D.CW + D.coam + 0.06 && this.m.q) { sp[0] = sg(y) * (D.CW - 0.2); sp[1] = this.m.spot.sideS[1]; } return sp; }
  // the place to stand for the cleat at body point bp, facing outboard
  byCleat(bp, pose) { const D = this.D, s = sg(bp[1]), end = bp[0] > D.H * 0.94, aft = bp[0] < -D.H * 0.8, x = end ? D.H * 0.8 : aft ? bp[0] + 0.32 : bp[0] - 0.3, lim = Math.max(0.12, D.edge(x) - 0.24); return this.footing(D.at(x, end ? 0.1 : s * Math.min(lim, Math.max(D.side(x), Math.abs(bp[1]) - 0.22)), end ? 0 : aft ? s * 2.3 : s * (bp[0] > D.H * 0.5 ? 1.0 : HALF), pose)); }
  hand(id) { const j = this.R.crew.job; if (!j || id && j.id !== id) return null; const p = this.people[this.job || this.who(j.id)]; return p ? p.hand('R', this._h ||= V()) : null; }
  // one of them cannot leave a camera alone: when it comes close, and leans into the picture
  selfie(p, dt) {
    const e = this.eye && this.m.body.worldToLocal(V(this.eye.x, this.eye.y, this.eye.z)), d = e ? e.distanceTo(p.pos) : 99, on = d > 0.9 && d < 5.5 && !p.free && !p.moving && !this.steep && ['sit', 'rail', 'stand', 'hip', 'kneesUp', 'drink', 'mast', 'railWave'].includes(p.pose);
    p.sf = clamp((p.sf || 0) + (on ? dt * 1.6 : -dt * 2), 0, 1); if (!p.sf || !e) return; if (on && p.sf === 1 && !(this.said > this.t)) { this.said = this.t + 90; this.party.say(BANTER.selfie); }
    p.gaze = [e.x, e.y, e.z]; p.smile = Math.max(p.smile, 0.95 * p.sf); const a = Math.atan2(-(e.x - p.pos.x), -(e.z - p.pos.z)), u = clamp(Math.sin(a - p.face), -1, 1), f = Math.cos(a - p.face); p.pitch -= 0.3 * p.sf * Math.max(0, f) * Math.cos(p.face); p.lean += 0.3 * p.sf * u * Math.cos(p.face);
  }
  // { post: id }, for coach.js
  get ids() { return Object.fromEntries(Object.entries(this.people).map(([k, p]) => [k, p.o.id])); }
  talk(post) { this.people[post]?.talk(2); }
  // near: the camera is close enough for faces and fingers. On a crowded boat only the closest few get them
  detail(near, cam = null) {
    const P = Object.values(this.people); if (!near || P.length <= FACES + 1 || !cam) { for (const p of P) p.body.detail?.(near); return; }
    if ((this.dn = (this.dn || 0) + 1) % 12 !== 1) return; const at = this.m.body.worldToLocal(V(cam.x, cam.y, cam.z)), D = P.map(p => [p.free ? 1e3 : p.pos.distanceTo(at) - (p.body._d ? 0.5 : 0), p]).sort((a, b) => a[0] - b[0]); D.forEach(([, p], i) => p.body.detail?.(i < FACES));
  }

  // Decide what everybody does. want[id] = { k: key, sp, pose, gaze, hurry }
  plan(dt) {
    const R = this.R, sim = R.sim, s = sim.s, c = sim.ctl, D = this.D, H = D.H, W = this.want = {}, crew = R.crew, up = Math.max(s.main, s.jib), sailing = up > 0.5 && s.gear === 0, roll = s.roll, a = sim.anchor;
    let put = (id, k, sp, o = {}) => { if (!W[id] && !this.party.away(id)) W[id] = { k, sp, pose: sp[4], ...o }; return W[id]; }; const free = list => list.find(id => !W[id] && !this.party.away(id)) ?? MATES.find(id => !W[id] && !this.party.away(id)), local = (x, z) => { const p = sim.toBody(x, z); return [p[1], 0.6, -p[0]]; };
    // Toni: on the windward side under sail, otherwise where he sees the quay
    const wind = Math.abs(roll) > 0.06 ? -sg(roll) : sg(s.awa || 1), wantSide = sailing ? wind : this.quay > 0 ? -1 : 1; if (wantSide !== this.helmSide && !this.steep) { this.helmT += dt; if (this.helmT > (sailing ? 1.6 : 4) || this.warm) { this.helmSide = wantSide; this.helmT = 0; } } else this.helmT = 0;
    const hs = this.m.spot[this.helmSide > 0 ? 'helmS' : 'helmP'], stand = this.m.stand, hk = stand && this.m.wheels.length < 2 ? 'helm' : 'helm' + this.helmSide, h = this.hspots ||= {}, hsp = h[hk] ||= stand ? [...hs.slice(0, 4), 'wheel', 0] : [hs[0], hs[1], hs[2], hs[3], this.helmSide > 0 ? 'tillerL' : 'tillerR', hs[1] - D.bench]; const tgt = R.goal.target || (R.goal.g.x != null ? R.goal.g : null);
    // whoever is played may have the helm, or leave it to a mate
    const pl = this.player, hm = this.helmsman = !pl || this.party.away('tony') && pl.free && pl.id !== 'tony' ? 'tony' : !pl.free ? pl.id : pl.id !== 'tony' ? 'tony' : this.helmsman !== 'tony' && !this.party.away(this.helmsman) ? this.helmsman : ['dark', 'fair', 'vida', 'iris'].find(q => !this.party.away(q)) || 'tony';
    // nobody sits down right in front of the player's eyes: they take the other bench
    if (pl && !pl.free && !stand) { const seat = put; put = (id, k, sp, o) => id !== hm && SEATED.has(sp[4]) && Math.hypot(sp[0] - hsp[0], sp[2] - hsp[2]) < 0.8 ? seat(id, k + 'm', this.spotFor('m' + k, () => [-sp[0], sp[1], sp[2], -sp[3], ...sp.slice(4)]), o) : seat(id, k, sp, o); }
    // the player lies on the foredeck: the others make room, unless there is work to do up there
    const bed = pl && pl.free && this.people[pl.id].spot; if (bed && bed[4] === 'bask') { const seat = put, off = (a, b, d) => Math.hypot(a[0] - b[0], a[2] - b[2]) > d, near = sim.near.length || sim.lines.length; put = (id, k, sp, o = {}) => { if (o.hurry || off(sp, bed, 0.75) || W[id]) return seat(id, k, sp, o);
      const Q = [], rails = () => { for (const e of [1, -1]) for (const q of [0.3, 0.06, 0.46]) Q.push(['ry' + e + q, () => this.rail(e, q, 'rail')]); }; if (!near) rails(); for (const e of [1, -1]) for (const q of [0.8, 0.25]) Q.push(['by' + e + q, () => this.bench(e, q, 'sit')]); if (near) rails(); for (const [n, f] of Q) { const to = this.spotFor(n, f); if (off(to, bed, 0.75) && Object.values(W).every(w => off(w.sp, to, 0.58)) && Object.entries(this.people).every(([q, p]) => q === id || off(p.pos.toArray(), to, 0.5))) return seat(id, n, to); } }; }
    put(hm, hk, hsp, { gaze: s.gear < 0 || s.u < -0.35 ? [this.helmSide * 0.6, 1.2, 12] : sailing && Math.sin(this.t * 0.35) > 0.55 ? [this.helmSide * -0.4, 7, -3] : tgt && !sailing && Math.hypot(tgt.x - s.x, tgt.z - s.z) < 60 ? local(tgt.x, tgt.z) : [0, 1.8, -14] });
    // nothing to steer: the captain lies down on the foredeck with wine and olives, until somebody touches the boat
    if (this.nap) { delete W.tony; put('tony', 'bed', this.bed); }
    // a hard knock: hold on
    if (this.shock > 0) for (const id of this.hands) { const p = this.people[id]; if (!W[id] && !p.moving && !this.party.away(id) && !['sit', 'kneesUp', 'rail', 'supine', 'flat', 'prone', 'hike', 'lounge', 'drink', 'sheet'].includes(p.pose)) W[id] = { k: this.key[id], sp: p.spot, pose: 'brace', keep: true }; } if (hm !== 'tony') put('tony', 'mate' + wind, this.spotFor('mate' + wind, () => this.bench(-wind, 0.55, 'sit')));
    // the line being passed
    const j = crew.job; this.job = null; if (j && !j.own) { // own: thrown by the player's own hand
      let id = this.who(j.id); if (W[id] && W[id].pose === 'brace') delete W[id]; if (this.party.away(id)) id = free(['dark', 'fair', 'vida', 'iris']) || 'tony'; if (id === 'tony' && hm === 'tony') delete W.tony; this.job = id; const sp = this.spotFor('line' + j.id, () => this.byCleat(j.c.bp, 'throwA')); put(id, 'line' + j.id, sp, { pose: j.d.rule === 'buoy' || j.d.rule === 'lazy' ? (j.t < j.T * 0.4 ? 'point' : 'crouch') : j.t < j.T * 0.42 ? 'throwA' : 'throwB', gaze: local(j.c.cleat.x, j.c.cleat.z), hurry: true }); }
    this.party.sos?.plan(put, W);
    // lines being hauled or eased
    for (const l of sim.lines) if (l.haul) { let id = this.who(l.id); if (W[id] || this.party.away(id)) id = free(['dark', 'fair', 'vida', 'iris']); if (id) put(id, 'line' + l.id, this.spotFor('line' + l.id, () => this.byCleat(l.bp, 'haul')), { pose: 'haul', gaze: local(l.shore[0], l.shore[1]), hurry: true }); }
    // anchor: one at the bow, looking down the chain, unless the player stands there
    const me = this.player?.free && this.people[this.player.id].pos; if (a && (a.mode === 'free' || a.haul) && !(me && -me.z > H * 0.5)) { const id = free(['dark', 'fair']); if (id) put(id, 'anchor', this.spotFor('anchor', () => D.at(H * 0.8, 0.08, 0, 'crouch')), { pose: a.haul ? 'haul' : 'crouch', gaze: [0, -1, -H - 3], hurry: true }); }
    // a fender under load: hands there
    if (this.fend) { const f = this.fend, id = f.id && !W[f.id] && !this.party.away(f.id) ? f.id : MATES.filter(q => !W[q] && !this.party.away(q)).sort((p, q) => this.far(p, f) - this.far(q, f))[0]; if (id) { f.id = id; put(id, 'fend' + f.k, f.sp, { pose: 'fend', gaze: [f.sp[0] * 2.2, 0.2, f.sp[2]], hurry: true }); } }
    // sails going up or down
    const own = R.hands?.held; if (this.sailT.main > 0 && own !== 'mainUp') { const id = free(['dark', 'fair']); if (id) put(id, 'mast', this.spotFor('mast', () => this.mastSpot()), { pose: 'halyard', gaze: [0, 8, -R.b.mastX], hurry: true }); }
    if (this.sailT.jib > 0 && own !== 'jibUp') { const id = free(['fair', 'iris']); if (id) put(id, 'jib', this.spotFor('jib', () => D.at(H * 0.6, -0.3, 0.3, 'haul')), { pose: 'haul', gaze: [0, 5, -H * 0.8], hurry: true }); }
    if (sailing && this.trimT > 0) { const id = free(['vida', 'fair']), side = -wind; if (id) put(id, 'winch' + side, this.spotFor('winch' + side, () => this.bench(side, 0.8, 'sheet')), { gaze: [side * 1.2, 5, -H * 0.4] }); }
    // hiking out, or a quiet hour, or stations for coming alongside
    const heel = Math.abs(roll); if (sailing && heel > 0.2) { this.row(put, wind, 'hike', pl && !pl.free && !stand); }
    else if (this.party.moping) this.party.moan(put, wind);
    else if (this.party.dancing) this.party.places(put, wind);
    else if (this.nap) this.row(put, wind, 'rail');
    else if (this.relaxT > 0 && !(sailing && this.turn % 3 !== 1)) this.relax(put, wind, sailing, a);
    else if (this.cruise > 9) { const w = this.quay; put('iris', 'cr-f', this.spotFor('cr-f', () => D.at(D.r1 + 0.5, 0.05, 0.1, 'kneesUp'))); put('dark', 'rail0.42' + w, this.spotFor('rail0.42' + w, () => this.rail(w, 0.42, 'rail'))); put('vida', 'bench' + w, this.spotFor('bench' + w, () => this.bench(w, 0.75, 'sit'))); put('fair', 'cr-m', this.spotFor('cr-m', () => { const mx = R.b.mastX; return D.at(mx - 0.42, -0.36, 0, 'stand', 0, D.top(mx - 0.42)); }), { pose: 'mast', gaze: [0, 1.6, -30] }); }
    else if (sailing) { this.row(put, wind, 'rail', pl && !pl.free && !stand); }
    else this.stations(put, tgt, local);
    const many = this.hands.length > 8; if (this.hands.length > MATES.length && !(many && this.party.dancing)) this.guests(put, wind, sailing); if (many) this.crowd(put, wind, up > 0.1);
    if (this.steep) this.cling();
    // the boom comes across: everybody on their feet goes down
    if (this.duck > 0) for (const id in W) if (id !== hm && !this.people[id].moving && !SEATED.has(W[id].pose)) W[id].pose = 'duck';
  }
  // knocked flat: whoever is not sitting out on the high side drops where they are and hangs on, facing uphill
  cling() {
    const D = this.D, up = -sg(this.R.sim.s.roll); for (const id of this.hands) { const p = this.people[id]; if (this.party.away(id) || id === this.helmsman || id === this.player?.id) continue; if (this.key[id] !== 'cling' + up) { if (!p.moving && (p.pose === 'hike' || p.pose === 'rail') && p.pos.x * up > 0) { this.want[id] = { k: this.key[id], sp: p.spot, pose: 'hike', keep: true }; continue; }
        const x = clamp(-p.pos.z, -D.H * 0.9, D.H * 0.78), e = Math.max(0.05, D.edge(x) - 0.5), y = clamp(p.pos.x, -e, e); const pit = x > D.c0 && x < D.c1 && Math.abs(y) < D.CW + D.coam, Y = pit ? clamp(y, 0.2 - D.CW, D.CW - 0.2) : y; p.path = []; p.spot = D.at(x, Y, up * HALF, 'cling', 0, pit && Math.abs(Y) > D.benchIn ? this.m.spot.sideS[1] : null); this.key[id] = 'cling' + up; }
      this.want[id] = { k: this.key[id], sp: p.spot, pose: 'cling', keep: true }; }
  }
  // their hands: on the rail or the coaming if it is within reach, else flat on the deck
  grab(dt) {
    const D = this.D, up = -sg(this.R.sim.s.roll); for (const id of this.hands) { const p = this.people[id], on = p.pose === 'cling' && !p.free && !p.moving; p.cw = clamp((p.cw || 0) + (on ? dt * 4 : -dt * 6), 0, 1); if (!on) continue; const sp = p.spot, k = Math.min(1, dt * 7); p.pos.x += (sp[0] - p.pos.x) * k; p.pos.y += (sp[1] - p.pos.y) * k; p.pos.z += (sp[2] - p.pos.z) * k;
      const x = -sp[2], a = sp[0] * up, pit = x > D.c0 && x < D.c1 && a < D.CW, low = pit && a < -D.benchIn, hold = low ? 0.04 - D.benchIn : [pit ? D.CW + 0.03 : 9, D.edge(x) - 0.04].find(q => q - a > 0.3 && q - a < 0.8), y = hold ?? a + 0.6; for (const [s, o] of [['L', -1], ['R', 1]]) { const z = p.pos.z + o * up * 0.2; p.reach(s, V(up * y, (low ? sp[1] : hold ? D.dk(-z) : D.surf(-z, up * y)) + 0.05, z), p.cw); } }
  }
  // the whole crew side by side on the high side, from the cockpit forward, feet over the water. Now and then one of them waves
  row(put, wind, pose, own = false) { // own: the player steers, so the row begins further forward, out of the way of their eyes
    const D = this.D, mx = this.R.b.mastX, xs = (this.xs ||= {})[own] ||= (() => { const L = [], end = D.H * 0.66; for (let x = own ? D.c1 + 1.4 : D.c1 - 0.14; x < end; x += 0.57) { for (const [m, r] of [[mx - 1.15, 0.24], [mx - 0.35, 0.27]]) if (Math.abs(x - m) < r) x = m + r; L.push(x); } return L; })();
    ['dark', 'fair', 'iris', 'vida', ...this.hands.filter(id => !MATES.includes(id))].filter(id => this.hands.includes(id)).forEach((id, i) => { if (i >= xs.length) return; const x = xs[i], wave = pose === 'rail' && Math.sin(this.t * 0.31 + i * 2.4) > 0.9; put(id, 'row' + i + wind + (own ? 'p' : ''), this.spotFor('row' + i + wind + own, () => [wind * (D.edge(x) - 0.13), D.dk(x), -x, wind * HALF, pose, null]), { pose: wave ? 'railWave' : pose, gaze: wave || i % 3 === 0 ? [wind * 20, 1, -x - 2] : i % 3 === 1 ? [0, 1.5, -20] : [wind * 2, 1.2, -x + 0.7] }); });
  }
  // those without a post take the best seat that is still free, and keep it while it is
  guests(put, wind, sailing) {
    const D = this.D, close = this.R.sim.near.length || this.R.sim.lines.length, hs = -this.helmSide, own = this.player && !this.player.free && !this.m.stand /* the player steers: keep the coachroof in front of them clear */, S = [['b1' + hs, () => this.bench(hs, 0.8, 'sit')], ['b2' + hs, () => this.bench(hs, 0.25, 'sit')], ...(this.nap ? [] : [['fo', () => D.at(D.r1 + (D.H - D.r1) * 0.24, 0.1 * wind, 0.3, 'kneesUp')]]), ...(close ? [] : [0.46, 0.62, 0.06, 0.3, 0.78].map(k => ['r' + k, () => this.rail(wind, k, 'rail')])), ...(this.nap ? [] : [['bo', () => D.at(D.r1 + (D.H - D.r1) * 0.6, -0.1 * wind, -0.4, 'kneesUp')]]), ...(sailing ? [] : [1, -1].filter(e => !own || e === hs).map(e => ['c' + e, () => D.at(D.r0 + 0.62, e * 0.32, e * 0.3, 'kneesUp')]))];
    const taken = [], full = sp => taken.some(q => Math.hypot(q[0] - sp[0], q[2] - sp[2]) < 0.58), spot = q => this.spotFor('g' + q[0] + wind, q[1]); for (const id in this.want) taken.push(this.want[id].sp); const seat = this.seats ||= {}, todo = this.hands.filter(id => !this.want[id] && !this.party.away(id));
    const take = (id, q) => { const sp = spot(q); if (full(sp)) return false; seat[id] = q[0]; taken.push(sp); put(id, 'g' + q[0] + wind, sp); return true; }; for (const id of todo) { const q = S.find(q => q[0] === seat[id]); if (!q || !take(id, q)) seat[id] = null; } for (const id of todo) if (!seat[id]) S.find(q => take(id, q));
  }
  // more people than the boat was built for: every bit of rail, bench, roof and foredeck, and dancing wherever there is room to stand
  crowd(put, wind, sails) {
    const D = this.D, c = this.crew20 ||= {}, dance = this.party.dancing, key = 'x' + (dance ? 'd' : 's') + (sails ? wind : 0), S = [], hs = this.helmSide, half = s => [-1.75, -2.35, -2.95].forEach((x, i) => { if (s === hs && i) return; S.push(['b' + s + i, () => { const sp = [...this.bench(s, 0.5, 'sit')]; sp[2] = -clamp(D.c1 + (x + 1.28) * (D.c1 - D.c0) / 2.24, D.c0 + 0.3, D.c1 - 0.42); return sp; }]); }), rails = (s, L) => L.forEach(k => S.push(['r' + s + k, () => this.rail(s, k, 'rail')]));
    if (dance) { const st = (n, x, y, f) => S.push([n, () => D.at(x, y, f, 'danceStep')]), m = D.r1 - D.r0, F = D.H - D.r1;
      st('a', D.r0 + m * 0.12, -Math.max(0.42, D.cw(D.r0 + 0.3) * 0.58), 0.4); st('b', D.r1 + F * 0.16, 0.5, 2.4); if (!sails) { st('c', D.r0 + m * 0.13, Math.max(0.42, D.cw(D.r0 + 0.3) * 0.58), -0.3); st('d', D.c1 - 0.45, 0.43, 3.4); st('e', D.c1 - 0.45, -0.43, 2.9); } st('f', D.r1 + F * 0.42, 0.42, 3.4); st('g', D.r1 + F * 0.66, 0.3, 2.6);
      for (const s of [wind, -wind]) for (const k of [0.3, 0.72]) S.push(['s' + s + k, () => this.beside(s, k, 'danceStep')]); }
    if (sails) { rails(wind, [0.02, 0.17, 0.32, 0.47, 0.62, 0.77, 0.92]); half(wind); half(-wind); S.push(['f1', () => D.at(D.r1 + (D.H - D.r1) * 0.2, wind * 0.4, 0.2, 'kneesUp')], ['f2', () => D.at(D.r1 + (D.H - D.r1) * 0.45, wind * 0.15, -0.2, 'kneesUp')], ['f3', () => D.at(D.r1 + (D.H - D.r1) * 0.68, 0, 0, 'kneesUp')]); rails(-wind, [0.1, 0.32, 0.55, 0.78, 0.95]); for (const e of [1, -1]) S.push(['c' + e, () => D.at(D.r0 + 0.45, e * 0.4, e * 0.3, 'kneesUp')], ['k' + e, () => D.at(D.r0 + 1.05, e * 0.42, e * 0.3, 'kneesUp')]); }
    else { half(-hs); half(hs); rails(1, [0.1, 0.32, 0.55, 0.78, 0.95]); rails(-1, [0.1, 0.32, 0.55, 0.78, 0.95]); for (const e of [1, -1]) S.push(['c' + e, () => D.at(D.r0 + 0.45, e * 0.4, e * 0.3, 'kneesUp')], ['k' + e, () => D.at(D.r0 + 1.05, e * 0.42, e * 0.3, 'kneesUp')]); S.push(['f1', () => D.at(D.r1 + (D.H - D.r1) * 0.2, 0.3, 0.2, 'kneesUp')], ['f3', () => D.at(D.r1 + (D.H - D.r1) * 0.66, 0, 0, 'kneesUp')]); }
    const close = !dance && !sails && (this.R.sim.near.length || this.R.sim.lines.length), taken = Object.values(this.want).map(w => w.sp), spot = q => this.spotFor(key + q[0] + hs, q[1]), full = sp => taken.some(q => Math.hypot(q[0] - sp[0], q[2] - sp[2]) < 0.44);
    const take = (id, q) => { if (close && q[0][0] === 'r' && q[0].startsWith('r' + this.quay)) return false; const sp = spot(q); if (full(sp)) return false; c[id] = key + q[0]; taken.push(sp); const sad = this.party.moping, P = sp[4]; put(id, key + q[0] + hs, sp, { pose: P === 'danceStep' ? (this.party.hell > 0 ? 'cheer' : this.party.dance[id]) : sad && P === 'rail' ? 'railMope' : sad && P === 'kneesUp' ? 'kneesUp' : P }); return true; }; // no legs between the hull and the quay
    const todo = this.hands.filter(id => !this.want[id] && !this.party.away(id)); for (const id of todo) { const q = S.find(q => key + q[0] === c[id]); if (!q || !take(id, q)) c[id] = null; } for (const id of todo) if (!c[id] && !S.some(q => take(id, q))) { const p = this.people[id]; if (!p.spot) put(id, 'last', this.spotFor('last', () => D.at(D.c1 - 1, 0, 0, 'crouch'))); }
  }
  far(id, f) { const p = this.people[id].pos; return Math.hypot(p.x - f.sp[0], p.z - f.sp[2]); }
  spotFor(k, make) { return (this.cache ||= {})[k] ||= make(); }
  mastSpot() { const D = this.D, mx = this.R.b.mastX, y = 0.36; return D.at(mx - 0.3, y, -0.9, 'halyard', 0, D.top(mx - 0.3)); }
  bench(side, k, pose) { const D = this.D, sp = this.m.spot[side > 0 ? 'sideS' : 'sideP'], n = (D.c1 - D.c0) * 0.5, lim = D.c1 - 0.42, x = Math.min(Math.min(-sp[2] + 0.18 * n, lim) + (k - 0.8) * n, lim); return [sp[0], sp[1], -x, -side * (HALF - 0.15), pose, sp[1] - D.bench]; }
  rail(side, k, pose) { // seated on the edge amidships, feet over the side; clear of the shrouds
    const D = this.D, mx = this.R.b.mastX, x = D.c1 + 0.25 + k * (D.H * 0.62 - D.c1), near = Math.abs(x - (mx - 1.15)) < 0.22 || Math.abs(x - (mx - 0.35)) < 0.25, X = near ? x + 0.35 : x; return [side * (D.edge(X) - 0.13), D.dk(X), -X, side * HALF, pose, null];
  }
  stations(put, tgt, local) { // coming alongside or leaving: line handlers by their cleats on the quay side, one with a fender eye amidships
    const R = this.R, D = this.D, H = D.H, cl = R.sim.cl, q = this.quay, rule = R.crew.defs[0].rule, look = tgt && Math.hypot(tgt.x - R.sim.s.x, tgt.z - R.sim.s.z) < 70 ? local(tgt.x, tgt.z) : [0, 1.6, -20], G = o => ({ gaze: look, ...o });
    if (rule === 'quay' || rule === 'lazy') { put('vida', 'st-sS', this.spotFor('st-sS', () => this.byCleat(cl.sternS, 'ready')), G({ pose: 'stand' })); put('fair', 'st-sP', this.spotFor('st-sP', () => this.byCleat(cl.sternP, 'ready')), G({ pose: 'stand' })); put('dark', 'st-bow', this.spotFor('st-bow', () => D.at(H * 0.74, 0.12, 0, 'stand')), G()); put('iris', 'st-mid' + q, this.spotFor('st-mid' + q, () => this.beside(q, 0.45, 'hip')), G()); }
    else if (rule === 'buoy') { put('iris', 'st-bow', this.spotFor('st-bow', () => D.at(H * 0.78, 0.1, 0, 'ready')), G()); put('dark', 'st-mast', this.spotFor('st-mast', () => this.mastSpot()), G({ pose: 'mast' })); put('fair', 'st-b1' + this.helmSide, this.spotFor('st-b1' + this.helmSide, () => this.bench(-this.helmSide, 0.8, 'sit')), G()); put('vida', 'st-b2' + this.helmSide, this.spotFor('st-b2' + this.helmSide, () => this.bench(-this.helmSide, 0.25, 'sit')), G()); }
    else { const k = q > 0 ? 'S' : 'P'; put('iris', 'st-bow' + q, this.spotFor('st-bow' + q, () => { const s = this.byCleat(cl['bow' + k], 'ready'); s[3] = q * 0.5; return s; }), G({ pose: 'stand' })); put('vida', 'st-stern' + q, this.spotFor('st-stern' + q, () => { const s = this.byCleat(cl['stern' + k], 'ready'); s[3] = q * 1.1; return s; }), G({ pose: 'stand' })); put('dark', 'st-mid' + q, this.spotFor('st-mid' + q, () => this.beside(q, 0.42, 'stand')), G()); put('fair', 'st-b' + q, this.spotFor('st-b' + q, () => this.bench(q, 0.85, 'sit')), G()); }
  }
  beside(side, k, pose) { const D = this.D, x = D.r0 + (D.r1 - D.r0) * k; return D.at(x, side * D.side(x), side * 0.9, pose); }
  relax(put, wind, sailing, a) { // places change every minute or so
    const D = this.D, H = D.H, n = this.turn % 3, bag = !sailing && !this.R.b.wheel && this.m.jibBag?.visible, sun = i => this.sun[bag && i === 0 ? 1 : i], one = (k, m) => this.spotFor(k, m);
    const foreSit = () => one('fore', () => D.at(D.r1 + 0.45, wind * 0.05, wind * 0.35, 'kneesUp')), mast = () => { const w = sailing ? wind : 1; return one('lean' + w, () => { const mx = this.R.b.mastX; return D.at(mx - 0.42, w * 0.36, w > 0 ? -0.35 : 0.0, 'stand', 0, D.top(mx - 0.42)); }); }, hs = -this.helmSide, bench = (k, p) => one('rb' + k + p + hs, () => this.bench(hs, k, p)), rail = k => one('rr' + k + wind, () => this.rail(wind, k, 'rail'));
    const P = [
      () => { put('iris', 'sun0', sun(0), { pose: 'supine' }); if (!bag) put('vida', 'sun1', sun(1), { pose: 'flat' }); else put('vida', 'rl1', rail(0.42)); put('dark', 'rl2', rail(0.12)); put('fair', 'bd', bench(0.8, 'drink'), { pose: 'drink' }); },
      () => { put('vida', 'fore', foreSit()); put('iris', 'rl1', rail(0.36)); put('fair', 'rl2', rail(0.06)); put('dark', 'mast', mast(), { pose: 'mast' }); },
      () => { put('fair', 'sun0', sun(0), { pose: 'supine' }); put('dark', 'bd', bench(0.8, 'drink'), { pose: 'drink' }); put('iris', 'bs', bench(0.35, 'sit')); put('vida', 'rl1', rail(0.3)); }][n]; P();
  }

  apply(now) { // carry the plan out: walk there, then take the pose
    for (const id in this.want) { const w = this.want[id], p = this.people[id]; p.gaze = w.gaze || null; p.hurry = !!w.hurry; if (w.keep) { p.pose = w.pose; continue; }
      if (now) { p.place([...w.sp.slice(0, 4), w.pose, w.sp[5] ?? (w.sp[5] === null ? null : 0)]); p.spot = w.sp; this.key[id] = w.k; } else if (this.key[id] !== w.k) { this.key[id] = w.k; const f = [p.pos.x, p.pos.y, p.pos.z]; p.walk(this.D.route(f, w.sp), w.sp); } p.pose = w.pose; }
  }
  update(dt, t, ev = []) {
    if (!(dt > 0)) return; const R = this.R, sim = R.sim, s = sim.s, c = sim.ctl; this.t += dt; this.duck = Math.max(0, this.duck - dt); this.party.events(ev);
    for (const e of ev) { const k = e.t || e.type; if (k === 'gybe') { this.duck = 1.3; this.scan = 0; if (e.v > 0.35) this.party.say(BANTER.duck); } else if (k === 'tack') { this.duck = 1; this.scan = 0; } else if (k === 'slam' && e.v > 0.6 || k === 'knockdown') { this.shock = 1.4; this.scan = 0; } if ((k === 'hull' || k === 'fender') && e.at) { const p = sim.toBody(e.at[0], e.at[1]), side = Math.abs(p[1]) > 0.35 ? sg(p[1]) : this.quay; if (k === 'hull' && e.v > 0.35) this.shock = 1.1; if (e.v > 0.1) { const D = this.D, x = clamp(p[0], -D.H * 0.8, D.H * 0.72); this.fend = { k: Math.round(x * 2) + 'x' + side, t: 2.6, sp: this.footing(D.at(x, side * Math.max(0.12, D.edge(x) - 0.3), side * HALF, 'fend')) }; } this.busy(); } else if (/letgo|fast|missed|anchor|aground|gear|part|dragging|knockdown/.test(k)) this.busy(); if (k === 'fast' || k === 'step') this.cheer = 0; }
    this.shock = Math.max(0, this.shock - dt); if (this.fend && (this.fend.t -= dt) < 0) this.fend = null; { const h = Math.abs(s.roll), was = this.steep; this.steep = h > (was ? 0.45 : 0.62); if (this.steep !== was) this.scan = 0; } for (const k of ['main', 'jib']) { const v = s[k], d = Math.abs(v - (this.last[k] ?? v)); this.last[k] = v; this.sailT[k] = d > 1e-5 && v > 0.01 && v < 0.99 ? 0.6 : (this.sailT[k] || 0) - dt; } { const d = Math.abs(c.sheet - (this.last.sheet ?? c.sheet)); this.last.sheet = c.sheet; this.trimT = d > 1e-3 ? 2.2 : this.trimT - dt; }
    // quiet: nothing hard near, no engine, nobody pulling on anything
    const calm = !sim.near.length && !R.crew.job && s.gear === 0 && Math.abs(c.lever) < 0.07 && (Math.max(s.main, s.jib) > 0.5 || sim.anchor && sim.anchor.set && sim.anchor.mode !== 'free' && !sim.anchor.haul || sim.lines.some(l => l.buoyRef)); this.quiet = calm ? this.quiet + dt : 0; this.cruise = !sim.near.length && !R.crew.job && !sim.lines.length && !(sim.anchor && !sim.anchor.set) && R.goal.g.type === 'course' && s.gear > 0 ? (this.cruise || 0) + dt : 0; if (!calm) this.relaxT = 0; else if (this.quiet > 11) { this.relaxT += dt; if (this.relaxT > 75) { this.relaxT = 0.01; this.turn++; } }
    { const P = this.party, up = Math.max(s.main, s.jib) > 0.1, nap = calm && !up && this.quiet > 13 && !P.blue && P.guest?.id !== 'tony' && !this.steep && Math.abs(s.roll) < 0.15; if (nap !== !!this.nap) { this.nap = nap; this.scan = 0; } const lie = this.people[this.player?.id || 'tony']; this.nest.visible = this.nap || !up && (lie.pose === 'recline' || lie.pose === 'bask' && lie.spot?.[0] < 0); }
    this.scan -= dt; if (this.scan <= 0) { this.scan = 0.15; this.plan(0.15); this.apply(false); }
    this.player?.step(dt); this.party.before(dt, t); const rz = -this.m.body.rotation.z, rx = -this.m.body.rotation.x; for (const id in this.people) { const p = this.people[id]; const sea = p.free || p.off_; const up = p.plumb = (p.plumb ?? 0.85) + ((p.pose === 'cling' ? 0.5 : 0.85) - (p.plumb ?? 0.85)) * Math.min(1, dt * 5); p.lean = sea ? 0 : rz * up; p.pitch = sea ? 0 : rx * up; p.stoop = !sea && Math.abs(rz) > 0.3; p.smile = R.done && (R.score().stars > 1) ? 0.8 : this.party.blue ? -0.75 : this.relaxT > 0 || this.party.on || sea ? 0.55 : 0; if (p.o.id === 'red') this.selfie(p, dt); p.update(dt, t); }
    const T = this.people[this.helmsman], seat = !T.moving && T.via <= 0 && !T.free && !T.off_ && !!this.key[this.helmsman]?.startsWith('helm'); if (seat) this.m.steerHand(T, this.helmSide > 0 ? 'L' : 'R'); else this.m.restExt?.();
    for (const id of this.hands) { const p = this.people[id]; if (p.pose === 'mast' && !p.moving && p.spot && !p.free) { const y = p.pos.y + 1.42 * p.K; p.reach(p.spot[0] > 0 ? 'L' : 'R', V(0, y, -R.b.mastX + 0.04), clamp((this.leanT = (this.leanT || 0) + dt) * 2, 0, 1)); } }
    this.work(t); this.party.after(dt, t); this.grab(dt); this.towels.forEach((q, i) => { q.visible = this.hands.some(id => this.people[id].spot === this.sun[i] && Math.hypot(this.people[id].pos.x - this.sun[i][0], this.people[id].pos.z - this.sun[i][2]) < 0.9); });
  }
  // hands on the gear: hand over hand down the halyard, round and round on the winch
  work(t) {
    const D = this.D, mx = this.R.b.mastX; for (const id of this.hands) { const p = this.people[id]; if (p.moving || p.free || p.via > 0) { p.hw = 0; continue; } const up = p.pose === 'halyard', gr = p.pose === 'sheet' && !this.m.q; p.hw = Math.min(1, (p.hw || 0) + (up || gr ? 0.05 : -1)); if (p.hw <= 0) { p.hw = 0; continue; }
      if (up) for (const [s, o] of [['L', 0], ['R', 0.5]]) { const c = (t * 0.95 + o) % 1, d = c < 0.62 ? c / 0.62 : 1 - (c - 0.62) / 0.38, k = d * d * (3 - 2 * d), y = p.pos.y + (1.98 - 0.86 * k) * p.K; p.gripTo[s] = c < 0.62 ? 1 : 0.35; p.reach(s, V(sg(p.pos.x) * 0.035, y, -mx + 0.085 + (c < 0.62 ? 0 : 0.05 * Math.sin((c - 0.62) / 0.38 * Math.PI))), p.hw); }
      else { const a = t * 7.5, s = sg(p.pos.x), x = -0.95, c = V(s * 0.42 + 0.13 * Math.cos(a), D.top(x) + 0.17, -x + 0.13 * Math.sin(a)); p.reach(s > 0 ? 'R' : 'L', c, p.hw); }
    }
  }
  busy() { this.quiet = 0; this.relaxT = 0; }
  dispose() { this.party.dispose(); const free = o => { if (o.isMesh && !o.isSkinnedMesh) o.geometry.dispose(); }; for (const k in this.people) { this.people[k].g.traverse(free); this.people[k].dispose(); } this.people = {}; this.extra.traverse(free); this.extra.removeFromParent(); for (const q of this.towels) q.geometry.dispose(); }
}
