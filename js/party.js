// The fun on board: music and dancing, drinks and cigarettes, toasts, laughter, and everything that happens once somebody jumps in.
// company.js decides who works; whoever has nothing to do is ours. No physics here, but round.swim tells the rest of the game how many people are in the water.
//
//   toggle(on?)  jump(id?)  back()  cheers()   what the player can ask for; jump and back answer with a reason when they cannot
//   overboard(id, [vx, vz])                    somebody goes in against their will
//   away(id)                                   true while a person is ours alone: jumping, swimming or climbing back
//   mood                                       0 .. 1; at 1 the whole boat cheers
//   blue                                       only dudes on board, and they mind. Lift the mood and they get over it
//   guest                                      optional { id, before(dt, t), after(dt, t), cheers(), holds(id), meet(id) }: somebody else poses that person's drinks and hands,
//                                              has some of the others for company, and says where their glasses meet
//   tune, tally                                'party' or 'blue';  what has been done so far, for the goal of the 'lads' exercise
// people are keyed by the post they fill (company.js); who they are is in person.o.id, and drinks, dances and dives go by that
import * as THREE from 'three';
import { DRUNK_LEVEL } from './drunk.js';
import { DANCES } from './moves.js';
import { Puffs, Foam, held, speaker, crate, ladder } from './party-fx.js';
import { pourStream } from './drinks.js';
import { BPM } from './tunes.js';
import { BLUE } from './banter.js';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), clamp = (v, a, b) => Math.min(b, Math.max(a, v)), S = (a, b, v) => { v = clamp((v - a) / (b - a), 0, 1); return v * v * (3 - 2 * v); }, rnd = (a, b) => a + Math.random() * (b - a), pick = L => L[Math.floor(Math.random() * L.length)], wrap = a => Math.atan2(Math.sin(a), Math.cos(a)), X = V(1, 0, 0), Y = V(0, 1, 0);
// who holds what, the preferred hand first
const KIT = { tony: [['cig', 'L'], ['cup', 'R'], ['olives', 'R', 'recline'], ['wine', 'L', 'recline']], iris: [['havana', 'R']], vida: [['spritz', 'R']], fair: [['havana', 'R'], ['rum', 'L']], dark: [['beer', 'R'], ['cig', 'L']], lana: [['bottle', 'R']], neza: [['can', 'R']], zala: [['wine', 'R'], ['vape', 'L']], rok: [['wine', 'R'], ['cig', 'L']], miha: [['beer', 'R'], ['vape', 'L']], bun: [['can', 'R']], red: [['can', 'R']], big: [['vodka', 'R']], buzz: [['beer', 'R'], ['vape', 'L']], short: [['havana', 'R']], sun: [['spritz', 'R']] };
const COLD = { tony: [['can', 'R']], iris: [['wine', 'R']], vida: [['wine', 'R']], fair: [['rum', 'R']], lana: [['cup', 'R']] }; // with a jacket on; the skipper keeps a green can in the hand that is not on the tiller
const BRING = [[['beer', 'R']], [['bottle', 'R']], [['spritz', 'R']], [['beer', 'R'], ['cig', 'L']], [['vodka', 'R']], [['wine', 'R'], ['vape', 'L']], [['can', 'R']], [['havana', 'R']]], bring = id => BRING[[...id].reduce((s, c) => s * 7 + c.charCodeAt(0), 0) % BRING.length]; // friends of friends bring whatever there was at the shop
// hands a pose can spare
const SPARE = { stand: 'LR', hip: 'L', sit: 'LR', rail: 'LR', kneesUp: 'LR', drink: 'LR', danceStep: 'LR', danceUp: 'LR', danceTwist: 'R', danceFist: 'L', tillerL: 'R', tillerR: 'L', wheel: 'R', cheer: 'LR', recline: 'LR', railWave: 'R', mope: 'R', chin: 'R', railMope: 'LR', gloom: 'R' };
const TASTE = { iris: ['danceUp', 'danceStep', 'danceTwist'], vida: ['danceUp', 'danceStep', 'danceDisco'], fair: ['danceFist', 'danceGuitar', 'danceStep', 'danceTwist'], dark: ['danceSprinkler', 'danceDisco', 'danceStep', 'danceFist'], lana: ['danceUp', 'danceTwist', 'danceStep'], neza: ['danceDisco', 'danceUp', 'danceFist'], zala: ['danceStep', 'danceUp', 'danceGuitar'], rok: ['danceFist', 'danceTwist', 'danceGuitar'], miha: ['danceSprinkler', 'danceStep', 'danceDisco'], bun: ['danceStep', 'danceFist'], red: ['danceDisco', 'danceGuitar'], big: ['danceFist', 'danceStep'], buzz: ['danceSprinkler', 'danceTwist'], short: ['danceTwist', 'danceDisco'], sun: ['danceUp', 'danceDisco', 'danceStep'] };
const LEAPS = { iris: ['dive', 'star'], vida: ['bomb', 'front', 'dive'], fair: ['bomb', 'back', 'star'], dark: ['star', 'bomb', 'front'], lana: ['bomb', 'star'], neza: ['dive', 'front'], zala: ['back', 'star', 'bomb'], rok: ['bomb', 'back'], miha: ['star', 'bomb'], bun: ['dive', 'back'], red: ['front', 'bomb'], big: ['bomb'], buzz: ['back', 'star'], short: ['dive', 'star'], sun: ['star', 'front'] };
const STRONG = { cup: 0.05, rum: 0.13, havana: 0.07, can: 0.05, vodka: 0.13, bottle: 0.08, beer: 0.05, wine: 0.05, spritz: 0.05 };
const MATES = new Set(['iris', 'vida', 'fair', 'dark']); // those with a post
const CHIN = 0.56, SWIM = 1.25;

export class Party {
  constructor(company, round, model) {
    this.C = company; this.R = round; this.m = model; this.on = false; this.asked = false; this.beat = 0; this.mood = 0.15; this.hell = 0; this.sfx = []; this.wetting = []; /* water thrown about, for the face it lands in */ this.toast = 0; this.sw = {}; this.idle = 0; this.swimT = 25; this.bar = -1; this.lit = 1; this.coach = null; this.lads = company.cast === 'lads'; this.blue = this.lads; this.tune = this.lads ? 'blue' : 'party'; if (this.lads) this.mood = 0.1; this.tally = { jumps: 0 }; round.goal.party = this; round.swim = 0;
    const g = this.group = new THREE.Group(); g.name = 'party'; this.fx = new Puffs(g); this.foam = new Foam(g); this.kit = {}; this.dance = {}; this.jet = pourStream(); g.add(this.jet); this.wind = [0, 0]; this.flow = [0, 0];
    for (const id in company.people) { this.kit[id] = (company.cool && COLD[company.people[id].o.id] || KIT[company.people[id].o.id] || bring(id)).map(([k, side, at]) => { const o = held(k); company.people[id].j['ha' + side].add(o); return { k, at, pref: side, side, o, w: 0, t: rnd(2, 9), g: 0, on: false, puff: 0, lv: 1, pour: 0 }; }); this.dance[id] = this.taste(id); }
    const D = company.D, x = D.r0 + 0.22, b = round.b, sx = Math.min(b.mastX + 0.62, D.r1 - 0.35); this.boxes = [-1, 1].map(e => { const o = speaker(), y = Math.max(0.24, Math.min(0.42, D.cw(sx) * 0.5)); o.position.set(e * y, D.top(sx - 0.15) - (model.q ? 0 : 0.05), -sx); o.rotation.y = e * 0.22; return o; }); this.wine = crate(); this.wine.position.set(-0.24, D.surf(x + 0.05, 0.2) + 0.005, -(x + 0.05)); this.wine.visible = false;
    this.step = model.q ? { y: b.beam * 0.2, low: D.dk(-D.H + 0.3) } : { y: 0.56, low: 0.53 }; this.lad = ladder(this.step.low); this.lad.position.set(this.step.y, 0, D.H); this.lad.visible = false; company.extra.add(...this.boxes, this.wine, this.lad);
    if (round.sc.social) this.toggle(true, true);
  }
  taste(id) { return pick(TASTE[this.C.people[id].o.id] || DANCES); }
  get people() { return this.C.people; }
  get mates() { return Object.keys(this.people).filter(id => id !== 'tony' && id !== this.C.player?.id); } // whoever is played in first person does as they please
  get swimmers() { return Object.keys(this.sw).filter(id => !['walk', 'wind', 'saved', 'hop'].includes(this.sw[id].ph)); }
  get aboard() { return this.mates.filter(id => !this.sw[id]); }
  away(id, sea = false) { const p = this.C.player; return !!this.sw[id] || !sea && (!!p && p.free && p.id === id || !!this.guest?.holds?.(id)); }
  // idle enough to have a drink in the hand
  get mellow() { const C = this.C, s = this.R.sim.s; return !this.sos?.busy && (this.on || C.relaxT > 0 || C.cruise > 9 || Math.max(s.main, s.jib) > 0.5 && s.gear === 0 && Math.abs(s.roll) < 0.2); }
  // room and peace enough to dance: nothing hard near unless she is tied up, nobody on a line
  get dancing() { return this.on && !this.blue && this.room; }
  get moping() { return this.blue && this.room; }
  get room() { const { sim, crew } = this.R; return !this.sos?.busy && !crew.job && !sim.lines.some(l => l.haul) && (!sim.near.length || sim.s.gear === 0 && sim.sog < 0.3) && Math.abs(sim.s.roll) < 0.19 && !(this.C.shock > 0); }
  say(L) { if (L?.length) this.coach?.cue(L); }

  // ---- what the player can ask for
  toggle(v = !this.on, quiet = false) { if (this.on && !v && !quiet && this.tune === 'blue') { this.tune = 'party'; this.tally.tune = this.asked = true; this.lift(0.12); this.beat = Math.ceil(this.beat / 32) * 32; return this.say(BLUE.music); } // not off: something happier
    if (v === this.on) return; this.on = v; if (v) this.tune = quiet && this.blue ? 'blue' : 'party'; if (!quiet) { this.asked = true; if (v && this.blue) { this.tally.tune = true; this.lift(0.1); this.say(BLUE.music); } else this.say(this.lines?.[v ? 'music' : 'musicOff']); } if (v) this.beat = Math.ceil(this.beat / 32) * 32; this.C.scan = 0; }
  cheers() { if (this.toast > 0) return; this.toast = 2.6; this.clinked = false; this.tally.toast = true; this.guest?.cheers?.(); this.say(this.blue ? BLUE.cheers : this.lines?.cheers); for (const id in this.kit) for (const q of this.kit[id]) if (q.k !== 'cig' && q.k !== 'vape' && q.k !== 'olives') { q.g = 0; q.t = 1.7 + Math.random() * 0.2; } this.lift(this.lads ? 0.06 : 0.09); }
  jump(id = null) {
    const { sim, crew } = this.R; if (sim.wreck?.lost) return 'lost'; if (sim.sog > 1.6) { this.say(this.lines?.fastJump); return 'fast'; } const free = this.aboard.filter(q => this.C.job !== q); id ||= free.sort((a, b) => (this.last?.[a] || 0) - (this.last?.[b] || 0))[0]; if (!id || this.sw[id]) { this.say(this.lines?.allIn); return 'all'; }
    const spot = this.edge(); if (!spot) { this.say(this.lines?.shallow); return 'shallow'; } (this.last ||= {})[id] = ++this.count || (this.count = 1); this.asked = true; const p = this.people[id]; this.sw[id] = { ph: 'walk', t: 0, side: spot.side, stay: rnd(45, 85) }; this.C.key[id] = 'jump'; p.gaze = null; p.pose = 'stand'; p.hurry = true; p.walk(this.C.D.route([p.pos.x, p.pos.y, p.pos.z], spot.sp), spot.sp); return id;
  }
  back() { const n = Object.keys(this.sw).length; if (!n) { this.say(this.lines?.noneIn); return 0; } for (const id in this.sw) { const w = this.sw[id]; if (w.ph === 'walk') { delete this.sw[id]; this.C.key[id] = null; } else w.home = true; } this.say(this.lines?.back); this.swimT = 90; return n; }
  overboard(id = pick(this.aboard), v = null, quiet = false) { const p = this.people[id]; if (!p || this.sw[id]) return; this.sw[id] = { ph: 'walk', t: 0, side: 1, stay: 6, home: true }; this.launch(id, v ? 'fall' : 'leap', v); if (!quiet) this.say(this.lines?.overboard); }

  // the deck stands on edge: somebody loses the grip and slides off on the low side
  fall() { const sim = this.R.sim, low = sim.s.roll < 0 ? -1 : 1, a = sim.toWorld(0, 0), b = sim.toWorld(0, low); this.overboard(undefined, [(b[0] - a[0]) * 3, (b[1] - a[1]) * 3]); }

  // a place at the rail with deep, empty water below it; the far side from the quay first
  edge() {
    const D = this.C.D, sim = this.R.sim, H = this.R.H, taken = Object.values(this.sw).filter(w => w.ph === 'walk' || w.ph === 'wind').map(w => w.x), first = -this.C.quay || 1; for (const side of [first, -first]) for (const k of [0.05, -0.26, 0.3]) {
      const x = D.H * k; if (taken.some(t => Math.abs(t - x * 100 - side) < 40)) continue; const e = D.edge(x); let ok = true; for (const o of [1.4, 2.6, 4]) { const p = sim.toWorld(x, side * (e + o)); if (!this.open(p[0], p[1], 0.6)) ok = false; } if (!ok) continue; return { side, x, sp: [side * (e - 0.12), D.dk(x), -x, side * Math.PI / 2, 'stand', 0] };
    } return null;
  }
  // open(x, z): deep enough, and no quay or other hull there
  open(x, z, m = 0.4) { const { H, sim } = this.R; if (H.depth && H.depth(x, z) < 1.7) return false; for (const o of sim.near) { const P = o.pts; if (!P || o.kind === 'raft') continue; let inn = false, d = 1e9; for (let i = 0, j = P.length - 1; i < P.length; j = i++) { const [ax, az] = P[i], [bx, bz] = P[j]; if (az > z !== bz > z && x < (bx - ax) * (z - az) / (bz - az) + ax) inn = !inn; const ux = bx - ax, uz = bz - az, t = clamp(((x - ax) * ux + (z - az) * uz) / (ux * ux + uz * uz || 1), 0, 1); d = Math.min(d, Math.hypot(x - ax - ux * t, z - az - uz * t)); } if (inn || d < m) return false; } return true; }

  // ---- where the idle ones are while the music plays. put() as in company.js
  places(put, wind) {
    const C = this.C, D = C.D, s = this.R.sim.s, H = D.H, sails = Math.max(s.main, s.jib) > 0.1, key = sails ? 's' + wind : 'n', x1 = D.r1 + (H - D.r1) * 0.24, x2 = D.r1 + (H - D.r1) * 0.5, hs = -C.helmSide, cx = D.r0 + (D.r1 - D.r0) * 0.27, cy = Math.max(0.44, D.cw(cx) * 0.6), top = (n, x, y, f) => C.spotFor('dn' + n + key, () => D.at(x, y, f, 'danceStep')), Q = [];
    if (!sails) Q.push(['f1', top('f1', x1, -0.42, 2.6)], ['c1', top('c1', cx, cy, 0.5)], ['f2', top('f2', x2, -0.36, 3.5)], ['c2', top('c2', cx + 0.45, -cy, 0.2)], ['f3', top('f3', D.r1 + (H - D.r1) * 0.8, 0, 3.0)], ['b1', C.spotFor('db1' + key + hs, () => C.bench(hs, 0.8, 'sit'))], ['b2', C.spotFor('db2' + key + hs, () => C.bench(hs, 0.25, 'sit'))]); else Q.push(['f1', top('f1', x1, wind * 0.4, 2.6)], ['f2', top('f2', x2, wind * 0.12, 3.6)], ['r1', C.spotFor('dr1' + key, () => C.rail(wind, 0.3, 'rail'))], ['b1', C.spotFor('db1' + key + hs, () => C.bench(hs, 0.8, 'sit'))], ['r2', C.spotFor('dr2' + key, () => C.rail(wind, 0.5, 'rail'))], ['r3', C.spotFor('dr3' + key, () => C.rail(wind, 0.66, 'rail'))], ['b2', C.spotFor('db2' + key + hs, () => C.bench(hs, 0.25, 'sit'))]);
    if (C.nap) { const R = (n, w, k) => [n, C.spotFor('dn' + n + w, () => C.rail(w, k, 'rail'))]; Q.splice(0, Q.length, ...Q.filter(q => q[0][0] !== 'f'), R('r1', wind, 0.1), R('r2', wind, 0.36), R('r3', -wind, 0.36)); } // the captain has the foredeck
    const who = ['vida', 'iris', 'lana', 'fair', 'neza', 'dark', 'rok', ...this.mates].filter((id, i, a) => this.people[id] && a.indexOf(id) === i && !this.sw[id]); who.forEach((id, i) => { const q = Q[i]; if (!q) return; const sit = q[0][0] === 'r' || q[0][0] === 'b', o = this.people[who[(i ^ 1) % who.length]]; put(id, 'dance' + q[0] + key, q[1], { pose: this.hell > 0 && !sit ? 'cheer' : sit ? q[0] === 'b1' && this.bar % 4 < 2 ? 'sitClap' : q[1][4] : this.dance[id], gaze: Math.sin(this.beat * 0.2 + i * 2) > -0.2 && o ? [o.pos.x, o.pos.y + 1.45, o.pos.z] : null }); });
  }
  lift(v) { this.mood = clamp(this.mood + v, 0, 1); }
  events(ev) { // what the sea and the boat do to the mood
    const L = this.lines; for (const e of ev) { const k = e.t || e.type; if (k === 'hull' && e.v > 0.3) this.lift(-0.25); else if (k === 'surf' && e.on !== false) { this.lift(0.12); this.shout(2); this.say(L?.surf); } else if (k === 'slam' && e.v > 0.4) { this.lift(0.03); const p = this.R.sim.toWorld(this.C.D.H * 0.8, 0); this.fx.splash(p[0], this.level(p[0], p[1]), p[1], 0.4 + e.v * 0.6); if (e.v > 0.6) this.laugh(1); } else if (k === 'knockdown' && this.aboard.length > 1) this.fall(); else if (k === 'step') this.lift(0.08); }
  }
  laugh(n = 9, not = '') { for (const id of Object.keys(this.people)) if (id !== not && id !== this.C.player?.id && !this.sw[id] && n-- > 0) { this.people[id].laugh = rnd(1.3, 2.6); if (Math.random() < 0.75) this.sfx.push({ t: 'laugh', id, fem: !!this.people[id].o.fem }); } }
  shout(n) { if (Math.random() < 0.3) this.sfx.push({ t: 'whistle', id: this.aboard[0] }); for (const id of this.aboard) if (n-- > 0) { this.people[id].talk(0.8); this.sfx.push({ t: 'woo', id, fem: !!this.people[id].o.fem }); } }
  level(x, z) { return this.height ? this.height(x, z) : 0; }

  // no girls came. Two on the rail together, one alone on the foredeck, one in the cockpit with his chin in his hand
  moan(put, wind) {
    const C = this.C, D = C.D, m = C.R.b.mastX, span = D.H * 0.62 - D.c1, k = Math.max(0.46, (m + 0.02 - D.c1 - 0.25) / span), key = 'mo' + wind + C.helmSide; const S = [['fair', 'a', () => C.rail(wind, k, 'railMope')], ['dark', 'b', () => C.rail(wind, k + 0.52 / span, 'railMope')], ['iris', 'c', () => D.at(D.r1 + (D.H - D.r1) * 0.4, -0.3, 0.15, 'mope')], ['vida', 'd', () => C.bench(-C.helmSide, 0.8, 'chin')]];
    for (const [id, n, f] of S) { const sp = C.spotFor(key + n, f), far = Math.sin(this.t * 0.21 + n.charCodeAt(0)) > 0.1; put(id, key + n, sp, { gaze: far ? null : n === 'a' ? [sp[0], sp[1] + 0.7, sp[2] - 0.6] : n === 'b' ? [sp[0], sp[1] + 0.7, sp[2] + 0.6] : [sp[0] * 3, 0.3, sp[2] - 3] }); }
  }
  // a hand on a friend's shoulder. It happens to everyone
  comfort(dt) {
    const a = this.people.fair, b = this.people.dark; if (!a || !b) return; const ok = this.moping && a.pose === 'railMope' && b.pose === 'railMope' && !a.moving && !b.moving && a.via <= 0 && b.via <= 0 && a.pos.distanceTo(b.pos) < 0.75; const u = (this.t * 0.07) % 1; this.pat = clamp((this.pat || 0) + dt * (ok && u < 0.55 ? 1.1 : -1.6), 0, 1); if (this.pat <= 0) return;
    const side = Math.cos(a.face) * (b.pos.x - a.pos.x) - Math.sin(a.face) * (b.pos.z - a.pos.z) > 0 ? 'R' : 'L', q = b.j['sh' + (side === 'R' ? 'R' : 'L')], w = S(0, 1, this.pat), p = a.g.parent.worldToLocal(q.getWorldPosition(V())); p.y += 0.055 + 0.03 * Math.max(0, Math.sin(this.t * 7)) * (u < 0.3 ? 1 : 0); if (this.busyHand !== side || w > 0) a.reach(side, p, w, [side === 'L' ? -0.6 : 0.6, -0.6, 0.3]); a.gripTo[side] = 0.15;
  }

  // the chin rests on the fist
  brood(dt) { for (const id in this.people) { const p = this.people[id], on = p.pose === 'chin' && !p.moving && p.via <= 0 && !p.free; p.fist = clamp((p.fist || 0) + dt * (on ? 1.4 : -4), 0, 1); if (p.fist <= 0) continue; const d = p.dim, c = p.j.head.localToWorld(V(-0.012, d.eye[1] - d.head[1] - 0.128 * p.K, d.eye[2] - d.head[2] + 0.004)); p.reach('L', p.g.parent.worldToLocal(c), S(0, 1, p.fist), [-0.35, -1, -0.1]); p.gripTo.L = 0.9; } }

  // ---- before the people move
  before(dt, t) {
    const R = this.R, s = R.sim.s, w = R.env.windAt(s.x, s.z, this._w ||= [0, 0]), f = R.env.streamAt(s.x, s.z); this.wind[0] = w[0]; this.wind[1] = w[1]; this.flow = [f[0], f[1]]; this.beat += dt * BPM / 60; this.t = t; const bar = Math.floor(this.beat / 8); if (bar !== this.bar) { this.bar = bar; for (const id of this.mates) { if (Math.random() < 0.55) this.dance[id] = this.taste(id); else if (this.dancing && this.dance[id].startsWith('dance') && Math.random() < 0.6) this.people[id].twirl(); } }
    const dance = this.dancing; for (const id in this.people) { const p = this.people[id]; p.beat = this.tune === 'blue' ? this.beat / 2 : this.beat; p.nods = this.on; p.blue = this.blue; p.tipsy = clamp((p.tipsy || 0) - dt * (this.sw[id] ? 0.02 : 0.0025), 0, 1); }
    if (this.lads && this.blue !== this.mood < (this.blue ? 0.55 : 0.28)) { this.blue = !this.blue; this.C.scan = 0; this.say(this.blue ? BLUE.down : BLUE.up); if (!this.blue) { this.tune = 'party'; this.shout(2); } } this.toast = Math.max(0, this.toast - dt); if (this.toast > 0 && this.toast < 1.9 && !this.clinked) { this.clinked = true; this.sfx.push({ t: 'clink' }, { t: 'zdravje' }); }
    // the mood: slowly up with music, company and speed, slowly back down again
    const fun = (dance ? 0.011 : this.blue && this.on && this.tune === 'party' ? 0.006 : 0) + this.swimmers.length * 0.004 + (s.gear === 0 && Math.max(s.main, s.jib) > 0.5 ? clamp(R.sim.sog - 2, 0, 3) * 0.004 : 0); this.lift((fun - (this.blue && this.mood < 0.1 ? 0 : 0.005) - (this.mood > 0.75 ? 0.002 : 0)) * dt); if (this.mood >= 1 && this.hell <= 0) { this.hell = 5; this.mood = 0.5; this.hot = this.tally.hell = true; this.shout(4); this.say(this.lines?.hell); } this.hell = Math.max(0, this.hell - dt);
    // left alone at anchor, they put the music on and go in by themselves; what the player asked for is never overruled
    const calm = this.C.relaxT > 0 && R.sim.sog < 0.7 && !this.menu && !this.sos?.trouble; if (calm && !this.on && !this.asked && this.C.relaxT > 6 && !R.sim.near.length && !(Math.max(s.main, s.jib) > 0.5)) this.toggle(true, true); if (calm && !this.blue && !(Math.max(s.main, s.jib) > 0.5) && (this.swimT -= dt) < 0) { this.swimT = rnd(22, 48); if (Object.keys(this.sw).length < 3) { const a = this.asked; this.jump(); this.asked = a; } }
    this.wine.visible = this.mellow && !(Math.max(s.main, s.jib) > 0.1); { const k = this.on ? Math.exp(-(this.people.tony.beat % 1) * 6) : 0; for (const o of this.boxes) { for (const c of o.userData.cones) c.position.z = c.userData.z + 0.014 * k; o.userData.glow.color.setRGB(0.02 + 0.1 * k, 0.06 + 0.75 * k + (this.on ? 0.12 : 0), 0.12 + 1.9 * k + (this.on ? 0.3 : 0)); } }
    for (const id in this.sw) this.swim(id, this.sw[id], dt, t); this.spill(dt); const n = this.swimmers.length; R.swim = n; this.lad.visible = n > 0 && !R.sim.wreck?.lost; if (n && !this.sos?.busy) this.guard(dt); if (R.sim.people !== undefined) R.sim.people = Object.keys(this.people).length - Object.values(this.sw).filter(w => w.ph !== 'walk' && w.ph !== 'wind').length; this.guest?.before?.(dt, t);
  }
  // more people than there are places to hold on to: when she leans far over, the ones on the low side go in
  spill(dt) {
    this.slip = Math.max(0, (this.slip || 0) - dt); const s = this.R.sim.s, L = this.aboard, a = Math.abs(s.roll); if (this.menu || this.slip > 0 || L.length <= 9 || a < 0.44) return; const low = Math.sign(s.roll), id = L.filter(q => !MATES.has(q)).sort((p, q) => low * (this.people[q].pos.x - this.people[p].pos.x))[0]; if (!id) return;
    this.slip = a > 0.7 ? 0.35 : 1.3; const u = this.R.sim.toWorld(0, low), k = 1.4; this.overboard(id, [(u[0] - s.x) * k, (u[1] - s.z) * k]);
  }
  guard(dt) { // the propeller, and those left behind
    const s = this.R.sim.s; this.warn = Math.max(0, (this.warn || 0) - dt); if (this.warn > 0) return; const far = this.swimmers.some(id => this.sw[id].far > 40 && !this.sw[id].cast); if (s.gear !== 0 && !far && this.swimmers.some(id => this.sw[id].far < 15)) { this.warn = 20; this.say(this.lines?.prop); } else if (far) { this.warn = 25; this.say(this.lines?.left); }
  }

  // ---- in the air, in the water and back up the ladder
  launch(id, style, v = null) {
    const p = this.people[id], w = this.sw[id], R = this.R, s = R.sim.s, B = this.m.body, G = this.m.group; p.loose(true); G.updateWorldMatrix(true, true); const at = B.localToWorld(V(p.pos.x, p.pos.y, p.pos.z)); this.group.add(p.g); p.pos.copy(at); p.face = p.wantFace = wrap(p.face - s.h); p.lean = p.pitch = 0; const b = R.sim.toBody(at.x, at.z), u = R.sim.velAt(b[0], b[1]), dir = [-Math.sin(p.face), -Math.cos(p.face)], k = style === 'dive' ? 2.7 : 2.1;
    w.v = [u[0] + (v ? v[0] : dir[0] * k), v ? 0.6 : style === 'dive' ? 2.7 : 3.4, u[1] + (v ? v[1] : dir[1] * k)]; w.style = style; w.ph = 'air'; w.t = 0; this.tally.jumps++; const drop = at.y - this.level(at.x, at.z); w.air = (w.v[1] + Math.sqrt(w.v[1] ** 2 + 19.62 * Math.max(0.2, drop))) / 9.81; p.pose = 'leap'; p.talk(1); this.sfx.push({ t: 'woo', id, fem: !!p.o.fem });
  }
  swim(id, w, dt, t) {
    const p = this.people[id], sim = this.R.sim, s = sim.s, D = this.C.D, K = p.K; w.t += dt; p.hurry = w.ph === 'walk';
    if (w.mine && (w.ph === 'walk' || w.ph === 'wind')) return; if (w.ph === 'walk') { if (!p.moving) { w.ph = 'wind'; w.t = 0; p.pose = 'crouch'; const L = this.lines?.jump[p.o.id]; if (L && Math.random() < 0.8) this.say([[p.o.id, pick(L)]]); } else if (w.t > 20) { delete this.sw[id]; this.C.key[id] = null; } return; }
    if (w.ph === 'wind') { if (sim.sog > 2.2 || this.R.crew.job && this.C.who(this.R.crew.job.id) === id) { delete this.sw[id]; this.C.key[id] = null; return; } if (w.t > 0.42) this.launch(id, pick(LEAPS[p.o.id] || ['bomb', 'star', 'front'])); return; }
    if (w.mine && w.ph !== 'climb') return; /* the player, see swimmer.js */ if (this.sos?.ride(id, w, dt, t)) return; const P = p.pos, lv = this.level(P.x, P.z), v = w.v;
    if (w.ph === 'air') {
      const u = w.t / w.air, flip = w.style === 'front' ? -1 : w.style === 'back' ? 1 : 0; if (w.style !== 'leap' && w.style !== 'fall' && u > 0.12) p.pose = flip ? (u < 0.8 ? 'bomb' : 'star') : w.style; p.spin = flip ? flip * 2 * Math.PI * S(0.12, 0.88, u) : w.style === 'dive' ? -2.65 * S(0.1, 0.85, u) : w.style === 'star' ? 0.25 * u : w.style === 'fall' ? 1.1 * S(0, 1, u) : 0;
      v[1] -= 9.81 * dt; P.x += v[0] * dt; P.y += v[1] * dt; P.z += v[2] * dt; if (P.y < lv + (w.style === 'dive' ? 0.75 : 0.25)) { w.ph = 'under'; w.t = 0; const k = { dive: 0.55, bomb: 1.45, fall: 1.35, star: 1.25, leap: 0.9 }[w.style] || 1.1; this.hit(P.x + v[0] * 0.08, P.z + v[2] * 0.08, k, v); this.lift(0.1); if (flip) p.spin = 0; v[1] = Math.max(v[1], -4.2); } return;
    }
    if (w.ph === 'climb') return this.climb(id, w, dt);
    // afloat. The current carries everybody the same, so speeds are through the water
    const b = sim.toBody(P.x, P.z), far = w.far = Math.hypot(P.x - s.x, P.z - s.z); for (const o of this.swimmers) if (o !== id && this.sw[o].ph !== 'climb') { const q = this.people[o].pos, dx = P.x - q.x, dz = P.z - q.z, l = Math.hypot(dx, dz); if (l < 0.95) { const f = (0.95 - l) * dt * 1.6; P.x += (l > 0.01 ? dx / l : Math.sin(K * 99)) * f; P.z += (l > 0.01 ? dz / l : Math.cos(K * 99)) * f; } } // elbow room
    const swimTo = (x, z) => { w.to = [x, z]; w.act = 'go'; }; let pose = 'tread', lie = 0;
    if (w.ph === 'under') { p.spin += (0 - p.spin) * Math.min(1, dt * (w.t < 0.35 ? 0.6 : 4)); v[0] *= Math.exp(-dt * 2.4); v[2] *= Math.exp(-dt * 2.4); v[1] += ((lv - CHIN * K - P.y) * 9 - v[1] * 3.4) * dt; P.y += v[1] * dt; pose = w.t < 0.4 ? p.pose : 'tread'; if (w.t > 1.5) { w.ph = 'in'; w.act = 'idle'; w.at = w.t + rnd(1, 2.5); w.sp = 0; v[0] = v[2] = 0; if (!w.home && Math.random() < 0.6) this.say(this.blue ? BLUE.wet : this.lines?.wet); p.talk(1.2); p.laugh = rnd(0, 1.5); } }
    else {
      w.stay -= dt; if (!this.menu && w.stay < 0 && !w.home && this.C.relaxT <= 0) w.home = w.stay < -20; else if (w.stay < 0) w.home = true; const side = Math.sign(b[1]) || 1, H = D.H;
      const o = this.sos?.steer(id, w, b, far); if (w.ph === 'lift' || w.ph === 'perch') return; w.sp2 = o?.sp || 0; w.lash = !!o?.haul; if (o && !o.haul) { o.to ? swimTo(o.to[0], o.to[1]) : w.act = o.act; }
      else if (w.home) { // round the stern to the ladder, one at a time
        const L = [-(H + 0.42), this.step.y], q = Math.hypot(b[0] - L[0], b[1] - L[1]), busy = Object.values(this.sw).some(o => o.ph === 'climb'); if (q < (this.sos ? 0.6 : 0.35) && !busy && sim.sog < (w.lash || w.sos || w.cast ? 1.9 : 1.1)) return this.up(id, w);
        const c = b[0] > -H - 0.3 ? sim.toWorld(-H - 0.9, side * (D.edge(-H * 0.8) + 0.9)) : sim.toWorld(busy ? L[0] - 1.1 : L[0], L[1]); if (q < 1.4 && busy) w.act = 'idle'; else swimTo(c[0], c[1]);
      } else if (far > H + 11) { const c = sim.toWorld(0, side * (D.edge(0) + 2.5)); if (far > 45 && sim.sog > 1) w.act = 'wave'; else swimTo(c[0], c[1]); }
      else if (w.t > w.at) { // something to do
        w.at = w.t + rnd(4, 9); const o = this.swimmers.map(q => this.people[q]).find(q => q !== p && q.pos.distanceTo(P) < 3.2 && this.sw[this.idOf(q)]?.ph === 'in'), r = Math.random(); w.mate = o; if (o && r < 0.4) { w.act = 'splash'; this.people[this.idOf(o)].laugh = 2; } else if (r < 0.55) { for (let i = 0; i < 6; i++) { const c = sim.toWorld(rnd(-H * 0.9, H * 0.9), w.side * (D.edge(0) + rnd(1.4, 5))); if (this.open(c[0], c[1])) { swimTo(c[0], c[1]); break; } } } else w.act = r < 0.74 ? 'float' : r < 0.86 ? 'wave' : 'idle'; if (Math.random() < 0.35) { p.laugh = 1.6; this.sfx.push({ t: 'laugh', id, fem: !!p.o.fem }); }
      }
      let want = 0, aim = null; if (w.act === 'go' && w.to) { const dx = w.to[0] - P.x, dz = w.to[1] - P.z, d = Math.hypot(dx, dz); if (d < 0.3) { w.act = 'idle'; w.at = w.t + rnd(1.5, 4); } else { aim = Math.atan2(-dx, -dz); want = Math.min(w.lash ? 2.1 + sim.sog * 0.8 : w.sp2 || SWIM * (w.home || far > H + 8 ? 1.25 : 1), 0.25 + d * 0.9); if (!w.lash && (d > 1.1 || w.sp > 0.8)) { pose = 'crawl'; lie = 1; } } } else if (w.act === 'float') { pose = 'floating'; lie = 1; } else if (w.act === 'wave') { pose = 'swimWave'; const l = w.look || [s.x, s.z]; aim = Math.atan2(-(l[0] - P.x), -(l[1] - P.z)); if (this.sos && !this.menu && (w.cry = (w.cry ?? rnd(0, 6)) - dt) < 0) { w.cry = rnd(5, 11); p.talk(1); this.sfx.push({ t: 'help', id, fem: !!p.o.fem }); } } else if (w.act === 'splash' && w.mate) { pose = 'splashing'; const dx = w.mate.pos.x - P.x, dz = w.mate.pos.z - P.z, d = Math.hypot(dx, dz) || 1; aim = Math.atan2(-dx, -dz); w.sq = (w.sq || 0) - dt; if (w.sq < 0) { w.sq = 0.35; this.fx.spray(P.x + dx / d * 0.5, lv + 0.05, P.z + dz / d * 0.5, dx / d, dz / d, 10); this.sfx.push({ t: 'dab', id, d: this.dist }); this.wetting.push({ x: P.x + dx / d * 1.6, y: lv + 0.4, z: P.z + dz / d * 1.6, k: 0.5 }); } } else aim = Math.atan2(-(s.x - P.x), -(s.z - P.z));
      if (aim !== null) p.wantFace = p.face + clamp(wrap(aim - p.face), -1, 1) * 0.6; w.sp += (want * (Math.abs(aim === null ? 0 : wrap(aim - p.face)) > 0.9 ? 0.35 : 1) - w.sp) * Math.min(1, dt * 1.8); P.x -= Math.sin(p.face) * w.sp * dt; P.z -= Math.cos(p.face) * w.sp * dt;
      w.lie = (w.lie || 0) + (lie - (w.lie || 0)) * Math.min(1, dt * 3); const y = lv - (CHIN * K) * (1 - w.lie) - 0.12 * w.lie + 0.02 * Math.sin(t * 2.6 + K * 50); P.y += (y - P.y) * Math.min(1, dt * 9); if (pose === 'crawl') { w.kick = (w.kick || 0) - dt; if (w.kick < 0) { w.kick = 0.11; const c = Math.sin(p.face), n = Math.cos(p.face); this.fx.spray(P.x + c * 0.8, lv + 0.04, P.z + n * 0.8, c, n, 3, 0.45); if (Math.random() < 0.14) this.foam.add(P.x + c * 0.7, P.z + n * 0.7, 0.45, 0.5, 2); } }
    }
    P.x += v[0] * dt + this.flow[0] * dt; P.z += v[2] * dt + this.flow[1] * dt; p.pose = pose; p.gaze = null; this.fend(P, w);
  }
  // from the water onto the ladder
  up(id, w) { const p = this.people[id], P = p.pos, b = this.R.sim.toBody(P.x, P.z), y = p.face + this.R.sim.s.h; w.ph = 'climb'; w.t = 0; w.from = [b[1], b[0], P.y]; this.m.body.add(p.g); P.set(b[1], P.y - this.m.group.position.y, -b[0]); p.face = p.wantFace = wrap(y); this.climb(id, w, 0); }
  idOf(p) { for (const id in this.people) if (this.people[id] === p) return id; }
  // the hull pushes swimmers aside
  fend(P, w) { const sim = this.R.sim; if (sim.wreck && sim.wreck.state !== 'afloat' && sim.s.heave < -1.3) return; const D = this.C.D, b = sim.toBody(P.x, P.z), L = D.H + 0.28; if (Math.abs(b[0]) > L) return; const hw = D.edge(clamp(b[0], -D.H + 0.05, D.H - 0.05)) + 0.34; if (Math.abs(b[1]) >= hw) return; const out = hw - Math.abs(b[1]), aft = L + b[0]; const q = aft < out ? sim.toWorld(-L, b[1]) : sim.toWorld(b[0], (Math.sign(b[1]) || w.side) * hw); P.x = q[0]; P.z = q[1]; }
  hit(x, z, k, v = [0, 0, 0]) { const y = this.level(x, z); this.fx.splash(x, y, z, k, v[0], v[2]); this.foam.add(x, z, 0.9 + k * 0.9, 1.05); this.water?.splash?.(x, z, 0.35 + 0.2 * k, k); this.sfx.push({ t: 'splash', at: [x, y, z], k: Math.min(1.3, 0.4 + k * 0.6) }); this.wetting.push({ x, y: y + 0.6, z, k: Math.min(1, k) }); if (this.wetting.length > 20) this.wetting.length = 0; }
  climb(id, w, dt) {
    const p = this.people[id], D = this.C.D, K = p.K, T = 2.7, u = w.t / T, top = this.step.low + 0.62 * K, sea = -this.m.group.position.y; p.wantFace = 0; const k = S(0, 0.85, u), x = w.from[0], z = -w.from[1]; p.pos.set(x + (this.step.y - x) * S(0, 0.15, u), sea - CHIN * K + (top + CHIN * K) * k, z + (D.H + 0.36 - z) * S(0, 0.15, u) - 0.62 * S(0.62, 1, u)); p.spin = 0; p.pose = 'climb'; p.gaze = null; if ((w.dr = (w.dr || 0) - dt) < 0) { w.dr = 0.05; this.drip(p); }
    if (u >= 1) { p.pos.y = this.step.low + p.dim.hipY * 0.8; p.loose(false); p.place([this.step.y, this.step.low, D.H - 0.26, 0, 'stand', 0]); p.snap = false; p.was = 'crouch'; delete this.sw[id]; this.C.key[id] = null; this.C.scan = 0; p.wet = 9; if (Math.random() < 0.6) this.say(this.blue ? BLUE.aboard : this.lines?.aboard); }
  }
  drip(p) { const a = p.j[pick(['haL', 'haR', 'elL', 'elR', 'hips', 'knL', 'knR'])], q = a.getWorldPosition(V()); this.fx.add(q.x + rnd(-0.05, 0.05), q.y - 0.05, q.z + rnd(-0.05, 0.05), 0, -0.2, 0, { T: 0.7, r: 0.007, a: 0.8, wet: true }); }

  // ---- after the people have moved: hands to glasses, glasses to mouths, smoke to the wind
  after(dt, t) {
    let jet = null; const mellow = this.mellow, Q = new THREE.Quaternion(), H = new THREE.Quaternion(); for (const id in this.people) {
      if (id === this.C.player?.id) { for (const q of this.kit[id]) { q.o.visible = false; q.w = q.g = 0; } if (this.guest?.id !== id) continue; } // their hands are the player's
      const p = this.people[id], off = !!this.sw[id], kit = this.guest?.id === id ? [] : this.kit[id]; if (p.wet > 0) { p.wet -= dt; if ((p.dr = (p.dr || 0) - dt) < 0) { p.dr = 0.06 + (9 - p.wet) * 0.03; this.drip(p); } }
      const pose = p.pose, spare = off || p.moving || p.via > 0 || !mellow && !(this.toast > 0) || p.wet > 5 ? '' : pose === 'mast' ? (p.spot?.[0] > 0 ? 'R' : 'L') : SPARE[pose] || ''; let used = ''; p.gripTo.L = p.gripTo.R = null; p.still = false;
      const busy = kit.find(q => q.g > 0 || q.pour > 0), glass = kit.find(q => q.k === 'havana' && q.w > 0.95); for (const q of kit) {
        const side = spare.includes(q.pref) && !used.includes(q.pref) ? q.pref : [...spare].find(c => !used.includes(c)), on = !!side && (q.at || 'other') === (pose === 'recline' ? 'recline' : 'other') && (q.w > 0.05 && side !== q.side ? false : true); if (side && q.side !== side && q.w <= 0.05) { q.side = side; p.j['ha' + side].add(q.o); } if (on) used += side; q.w += ((on ? 1 : 0) - q.w) * Math.min(1, dt * (on ? 3.5 : 7)); if (!on && q.w < 0.02) { q.w = 0; q.pour = 0; if (q.lv < 0.5) q.lv = 1; } q.o.visible = q.w > 0.25; if (q.w <= 0) { q.g = 0; continue; }
        const cig = q.k === 'cig', puffs = cig || q.k === 'vape', sd = q.side, e = sd === 'L' ? -1 : 1, K = p.K, T = puffs ? 2.5 : 2.7, raise = !puffs && this.toast > 0.4 ? S(2.6, 2.1, this.toast) * S(0.4, 0.75, this.toast) : 0; q.t -= dt; if (q.k === 'rum' && glass) { if (q.pour > 0) { q.pour += dt / 3; if (q.pour >= 1) { q.pour = 0; q.t = 4; } } else if (glass.lv < 0.62 && glass.g === 0 && !raise && on && q.w > 0.95) { q.pour = 1e-4; glass.t = Math.max(glass.t, 5); } q.t = Math.max(q.t, 1); } else if (q.t <= 0 && q.k !== 'olives' && q.g === 0 && (!busy || busy === q) && on && !raise && p.say <= 0 && p.laugh <= 0) { q.g = 1e-4; if (!puffs) { this.lift(0.012); p.tipsy = Math.min(1, (p.tipsy || 0) + (STRONG[q.k] || 0)); if (p.tipsy > 0.6 && !this.lads && Math.random() < 0.15) this.say(this.lines?.tipsy); } }
        if (q.g > 0) { q.g += dt / T; if (q.g >= 1) {
          if (STRONG[q.k] && p.tipsy >= DRUNK_LEVEL && !this.menu) this.sfx.push({ t: 'roar', id });
          q.g = 0; q.t = puffs ? rnd(6, 14) : rnd(5, 15); if (puffs) q.puff = 1.5; else if (q.k === 'havana') q.lv = Math.max(0.3, q.lv - 0.2); } } const m = q.g > 0 ? S(0, 0.28, q.g) * (1 - S(0.68, 1, q.g)) : 0, d = p.dim;
        if (q.o.userData.level) q.o.userData.level(q.lv);
        if (!puffs) p.j.head.rotation.x += 0.2 * m; p.g.updateWorldMatrix(true, true); const ahead = o => { const f = V(0, 0, -1).transformDirection(o.matrixWorld); return Math.atan2(-f.x, -f.z); }, y0 = ahead(p.g), yaw = y0 + wrap(ahead(p.j.head) - y0) * m, up = pose === 'danceUp' || pose === 'cheer', lift = pose === 'recline' ? [0.36, 0.1, -0.3] : up ? [0.27, 0.5, -0.16] : pose === 'kneesUp' ? [0.25, 0.08, -0.36] : puffs ? [0.27, -0.04, -0.24] : [0.17, -0.06, -0.31];
        const hold = p.j.chest.localToWorld(V(e * lift[0] * K, lift[1] * K, lift[2] * K)), lips = p.j.head.localToWorld(V(e * (puffs ? 0.012 : 0), d.eye[1] - d.head[1] - 0.064 * K, d.eye[2] - d.head[2] - 0.018)), out = V(0, 0, -1).applyAxisAngle(Y, yaw), P = V(), o = q.o.userData;
        if (raise) { const c = V(); let n = 0; for (const k of this.aboard) { c.add(this.people[k].g.getWorldPosition(V())); n++; } c.divideScalar(n || 1); const s = p.j['sh' + sd].getWorldPosition(V()), a = c.sub(s).setY(0); a.normalize().multiplyScalar(0.3); hold.lerp(s.add(a).add(V(0, 0.46, 0)), raise); const mt = this.guest?.meet?.(id); if (mt) hold.lerp(this.m.body.localToWorld(mt.at), mt.k); }
        if (cig) { const dir = V(e * 0.12, -0.12, 0).applyAxisAngle(Y, yaw).add(out).normalize(), rest = V(e * 0.35, 0.55, 0).applyAxisAngle(Y, yaw).addScaledVector(out, 0.7).normalize(); rest.lerp(dir, S(0.5, 1, m)).normalize(); Q.setFromUnitVectors(Y, rest); P.copy(hold).lerp(lips.clone().addScaledVector(dir, 0.03), m); }
        else { const a = m * (puffs ? 0.85 : o.r < 0.02 ? 1.8 : 1.15); Q.setFromAxisAngle(Y, yaw).multiply(H.setFromAxisAngle(X, a)); const rim = V(0, o.top, o.r).applyQuaternion(Q); P.copy(hold).sub(V(0, o.grip.y, 0)).lerp(lips.clone().sub(rim), m); }
        if (q.pour > 0 && glass) { const w = S(0, 0.25, q.pour) * (1 - S(0.75, 1, q.pour)), into = glass.o.localToWorld(V(0, 0.07, 0)), dir = V(-e * 0.94, -0.34, 0.1).applyAxisAngle(Y, y0).normalize(), Q1 = new THREE.Quaternion().setFromUnitVectors(Y, dir), neck = into.clone().add(V(0, 0.045, 0)); Q.slerp(Q1, w); P.lerp(neck.clone().addScaledVector(dir, -o.top), w); if (w > 0.93) { jet = [neck, glass.o.localToWorld(V(0, -0.05 + 0.1 * glass.lv, 0))]; glass.lv = Math.min(1, glass.lv + dt * 0.45); } }
        p.hold(sd, q.o, P, Q, q.w, dt, m > 0.1 ? [e * 0.42, -1, 0.05] : null); p.still = kit.length > 1 || sd === 'R';
        if (!puffs || q.w < 0.8) continue; const tip = q.o.localToWorld(V(0, o.top, 0)), drag = S(0.75, 1, m); if (cig) o.ember.material.color.setRGB(0.9 + 2.6 * drag, 0.22 + 0.5 * drag, 0.03); else o.ember.material.color.setRGB(0.05 + 0.3 * drag, 0.1 + 1.6 * drag, 0.12 + 2.2 * drag); q.wisp = cig ? (q.wisp || 0) - dt : 1; if (q.wisp < 0) { q.wisp = 0.09; this.fx.smoke(tip.x, tip.y, tip.z, 0, 0.16, 0, 0.12); }
        if (q.puff > 0) { q.puff -= dt; q.ex = (q.ex || 0) - dt; if (q.ex < 0 && q.puff < 1.3) { q.ex = 0.035; const g = 1.1 * Math.min(1, q.puff + 0.2); for (let i = cig ? 1 : 3; i > 0; i--) this.fx.smoke(lips.x + out.x * 0.03, lips.y, lips.z + out.z * 0.03, out.x * g * (cig ? 1 : rnd(0.7, 1.3)), 0.05, out.z * g * (cig ? 1 : rnd(0.7, 1.3)), cig ? 1 : 1.7); } const fc = p.body.face; if (fc) fc.open = Math.max(fc.open, 0.35); }
      }
    }
    this.jet.set(...(jet || [null])); this.comfort(dt); this.brood(dt); this.guest?.after?.(dt, t); this.fx.update(dt, this.wind, this.lit); this.foam.update(dt, (x, z) => this.level(x, z), this.lit, this.flow);
  }
  dispose() { for (const id in this.sw) this.people[id]?.g.removeFromParent(); this.sw = {}; this.fx.dispose(); this.foam.dispose(); this.group.removeFromParent(); this.R.swim = 0; }
}
