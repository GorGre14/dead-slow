// Where a sound comes from. Out of somebody's head every sound has a place: the outboard behind you, the sail over you, the water on the lee side,
// the loudspeaker forward, a voice at your shoulder. From any other camera the mix is the plain one it has always been.
// Everything is placed in the space of the head, x to the right and -z ahead, so the browser's listener never has to move.
//
//   bus(name)              a place that keeps sounding; js/audio.js and js/tunes.js play into it, and place() says where it is
//   place(name, x, y, z)   in the world, once a frame
//   spot(x, y, z, ref, t)  a place for a short sound, gone after t seconds. ref: the distance at which it is as loud as it was written; without it only the direction counts
//   ears(...)              the wind, one ear at a time
import { Vector3 } from 'three';
import { shore } from './geo.js';
import { BEACHES } from './life.js';

const clamp = (v, a = 0, b = 1) => v < a ? a : v > b ? b : v, P = new Vector3();
// how far away each lasting sound is as loud as in the plain mix
const REF = { hullP: 1.5, hullS: 1.5, wash: 2.2, engine: 2.4, rig: 5, main: 2.6, jib: 4, bow: 4, music: 3.8, surf: 30, mower: 40, ferry: 60, rescue: 14, beach: 45, people: 2.5, winch: 1.6, flood: 1.8 };

export class Hearing {
  constructor(c, out, noise) {
    this.c = c; this.out = out; this.on = false; this.b = {}; this.live = []; this.view = null; this.gust = [0, 0]; this.k = 0; this.cover = 0; /* how much of the wind a recording has taken over */
    // the wind is made in the ear itself: a rush, and under it the buffeting
    this.ear = [-1, 1].map(side => { const pan = c.createStereoPanner ? c.createStereoPanner() : c.createGain(); if (pan.pan) pan.pan.value = side * 0.92; pan.connect(out); const mk = (type, f, q) => { const s = c.createBufferSource(), F = c.createBiquadFilter(), g = c.createGain(); s.buffer = noise; s.loop = true; F.type = type; F.frequency.value = f; F.Q.value = q; g.gain.value = 0; s.connect(F).connect(g).connect(pan); s.start(0, Math.random() * 2.5); return { F, g }; }; return { rush: mk('bandpass', 420, 0.7), buffet: mk('lowpass', 95, 0.8), a: Math.random() * 9 }; });
  }
  panner(ref, rolloff = 1) { const p = this.c.createPanner(); p.panningModel = 'HRTF'; p.distanceModel = 'inverse'; p.refDistance = ref; p.rolloffFactor = rolloff; p.maxDistance = 1e5; return p; }
  bus(name) { return (this.b[name] ||= this.make(name)).in; }
  make(name) { const c = this.c, a = c.createGain(), dry = c.createGain(), wet = c.createGain(), p = this.panner(REF[name] || 3); dry.gain.value = this.on ? 0 : 1; wet.gain.value = this.on ? 1 : 0; a.connect(dry).connect(this.out); a.connect(wet).connect(p).connect(this.out); return { in: a, dry, wet, p, x: 0, y: 0, z: 0 }; }
  // on: are we in a head. m: the matrix that takes the world into it
  look(on, m) {
    const T = this.c.currentTime; this.view = m; if (on !== this.on) { this.on = on; for (const k in this.b) { const b = this.b[k]; b.dry.gain.setTargetAtTime(on ? 0 : 1, T, 0.08); b.wet.gain.setTargetAtTime(on ? 1 : 0, T, 0.08); } if (!on) for (const e of this.ear) { e.rush.g.gain.setTargetAtTime(0, T, 0.1); e.buffet.g.gain.setTargetAtTime(0, T, 0.1); } }
    for (let i = this.live.length - 1; i >= 0; i--) { const q = this.live[i]; if (T > q.end) { q.p.disconnect(); this.live.splice(i, 1); } else if (on) this.put(q.p, q.x, q.y, q.z, q.far); }
  }
  put(p, x, y, z, unit = 0) { if (!this.view) return; P.set(x, y, z).applyMatrix4(this.view); const l = P.length(); if (unit) P.multiplyScalar(1 / Math.max(0.01, l)); else if (l < 0.15) P.set(0, 0, -0.15); if (p.positionX) { const T = this.c.currentTime; for (const [k, v] of [['positionX', P.x], ['positionY', P.y], ['positionZ', P.z]]) { if (p.set) p[k].setTargetAtTime(v, T, 0.025); else p[k].value = v; } p.set = true; } else p.setPosition(P.x, P.y, P.z); }
  place(name, x, y, z) { const b = this.b[name]; if (b && this.on) this.put(b.p, x, y, z); }
  spot(x, y, z, ref = 0, t = 8) { const p = this.panner(ref || 1), q = { p, x, y, z, far: ref ? 0 : 1, end: this.c.currentTime + t }; p.connect(this.out); this.put(p, x, y, z, q.far); this.live.push(q); if (this.live.length > 40) this.live.shift().p.disconnect(); return p; }
  keep(p, t) { const q = this.live.find(e => e.p === p); if (q) q.end = Math.max(q.end, this.c.currentTime + t); } // a recording may last longer than its place was meant to
  // ax, az: the wind over the deck as it moves past the head, in the world. cover: 0 in the open, 1 behind something solid
  ears(dt, ax, ay, az, cover = 0) {
    const T = this.c.currentTime, w = Math.hypot(ax, az), k = clamp((w - 1.2) / 13) ** 1.45; P.set(-ax, -ay, -az); if (w > 0.01) P.normalize(); P.transformDirection(this.view); this.t = (this.t || 0) + dt;
    this.ear.forEach((e, i) => { const s = i ? 1 : -1, face = P.x * s * 0.85 - P.z * 0.5, open = 0.22 + 0.78 * clamp(face * 0.75 + 0.35), t = this.t * (1.3 + w * 0.16) + e.a, flut = 0.62 + 0.38 * Math.sin(t * 2.1) * Math.sin(t * 5.3 + 1) + 0.25 * Math.sin(t * 13.7) * Math.sin(t * 3.1), v = this.on ? open * (1 - 0.8 * cover) : 0; e.rush.g.gain.setTargetAtTime(0.3 * k * v * (0.8 + 0.2 * flut) * (1 - 0.65 * this.cover), T, 0.06); e.rush.F.frequency.setTargetAtTime(260 + w * 34 + 160 * face, T, 0.1); e.buffet.g.gain.setTargetAtTime(1.2 * k * v * v * clamp(flut, 0, 1.3) * (1 - 0.5 * this.cover), T, 0.03); });
  }
}

// Talk you half hear on a boat: the vowels of the line that is on the screen, through a mouth, without the words.
const VOW = { a: [800, 1250], e: [520, 1850], i: [320, 2250], o: [520, 900], u: [350, 780] };
export function murmur(S, to, text, { fem = false, f0 = fem ? 205 : 112, v = 0.1 } = {}) {
  const c = S.c, w = text.toLowerCase().match(/[a-z']+|[,.!?]/g) || [], ask = /\?\s*$/.test(text); let T = c.currentTime + 0.05, n = 0; const all = w.length || 1, o = c.createOscillator(), g = c.createGain(), A = c.createBiquadFilter(), B = c.createBiquadFilter(), ga = c.createGain(), gb = c.createGain(), lp = c.createBiquadFilter();
  o.type = 'sawtooth'; A.type = B.type = 'bandpass'; A.Q.value = 5; B.Q.value = 9; ga.gain.value = 1; gb.gain.value = 0.55; lp.type = 'lowpass'; lp.frequency.value = 3000; g.gain.setValueAtTime(0.0001, T); o.frequency.setValueAtTime(f0, T); o.connect(A).connect(ga).connect(lp); o.connect(B).connect(gb).connect(lp); lp.connect(g).connect(to); o.start(T);
  for (const q of w) { n++; if (/[,.!?]/.test(q)) { T += q === ',' ? 0.12 : 0.24; continue; } if (T - c.currentTime > 6) break; const syl = q.match(/[aeiouy]+/g) || ['e'], u = n / all; for (const [i, s] of syl.entries()) { const [a, b] = VOW[s[0] === 'y' ? 'i' : s[0]], k = fem ? 1.16 : 1, len = 0.075 + 0.028 * Math.min(3, s.length) + (n >= all - 1 ? 0.06 : 0), up = i === 0 && q.length > 3 ? 1.12 : 1, f = f0 * up * (1.08 - 0.2 * u + (ask && u > 0.75 ? 0.35 * (u - 0.75) * 4 : 0)) * (0.97 + Math.random() * 0.06); o.frequency.setTargetAtTime(f, T, 0.025); A.frequency.setTargetAtTime(a * k, T, 0.02); B.frequency.setTargetAtTime(b * k, T, 0.02); g.gain.setTargetAtTime(v * (0.75 + 0.25 * up), T, 0.014); g.gain.setTargetAtTime(v * 0.12, T + len * 0.72, 0.018); T += len; } T += 0.03; }
  g.gain.setTargetAtTime(0.0001, T, 0.03); o.stop(T + 0.3); return T - c.currentTime;
}

// Knows the boat, the harbour and the people, and so where everything that makes a noise is.
const TOWERS = [[-6341.5, 615.2], [644.6, -561], [6225, -1461.8]]; // the bell towers of Piran, Izola and Koper
const LEVEL = new Vector3(), HUSH = new Set(['laugh', 'woo', 'gulp', 'lighter', 'exhale', 'hic', 'clink']);
export class Stage {
  constructor(game) { this.g = game; this.surfT = 0; this.reef = null; this.where = k => this.find(k); }
  get on() { return this.g.senses.on; }
  // a point on the boat: x forward, y to starboard, h up
  aboard(x, y, h) { LEVEL.set(y, h, -x); this.g.model.body.localToWorld(LEVEL); return [LEVEL.x, LEVEL.y, LEVEL.z]; }
  world(X, Z, h = 1) { const p = this.g.round.H.frame.local(X, Z); return [p[0], h, p[1]]; }
  person(id) { const g = this.g, p = g.company?.people[id]; if (!p) return null; if (g.pov?.on && g.pov.id === id || g.pov?.me === p) return null; const h = p.j?.head; if (!h) return null; h.getWorldPosition(LEVEL); return [LEVEL.x, LEVEL.y, LEVEL.z]; }
  mouth() { const e = this.g.cams.cam.matrixWorld.elements; return [e[12] - e[4] * 0.12 - e[8] * 0.12, e[13] - e[5] * 0.12 - e[9] * 0.12, e[14] - e[6] * 0.12 - e[10] * 0.12]; }
  find(k) {
    const g = this.g, e = g.cams.cam.position, b = g.round.b, S = g.round.sim, a = Math.random() * 6.283, side = Math.random() < 0.5 ? -1 : 1;
    if (k === 'gull') return [e.x + Math.cos(a) * 30, e.y + 8 + Math.random() * 14, e.z + Math.sin(a) * 30];
    if (k === 'halyard') { const L = g.round.H.boats, q = L.length && L[Math.floor(Math.random() * L.length)]; return q ? [q.x, 7, q.z] : this.aboard(b.mastX || 0, 0, 7); }
    if (k === 'bell') { const w = g.round.H.frame.world(e.x, e.z), t = TOWERS.reduce((m, q) => Math.hypot(q[0] - w[0], q[1] - w[1]) < Math.hypot(m[0] - w[0], m[1] - w[1]) ? q : m); return this.world(t[0], t[1], 28); }
    if (k === 'slap') return this.aboard((Math.random() - 0.35) * b.loa * 0.8, side * b.beam * 0.45, 0.1);
    if (k === 'line') { const l = g.sound.tight; return l?.bp ? this.aboard(l.bp[0], l.bp[1], b.freeStern + 0.1) : null; }
    if (k === 'scrape' || k === 'fender' || k === 'hull') return this.aboard(0, (g.company?.quay || side) * b.beam * 0.5, 0.4);
    if (k === 'slam') return this.aboard(b.loa * 0.42, 0, 0.2); if (k === 'gybe') return this.aboard((b.mastX || 0) - 1.6, 0, g.model.boomY || 2);
    if (k === 'anchor' || k === 'bite' || k === 'dragging') return this.aboard(b.loa * 0.46, 0, b.freeBow); if (k === 'gear') return this.aboard(-b.loa * 0.47, 0.2, 0.6);
    if (k === 'tack') return this.aboard(b.loa * 0.2, 0, 2.5); return null;
  }
  // for the recordings: which music suits the moment, and what is close enough to be heard. Distances in metres from the ear
  scene() { const g = this.g, R = g.round, sea = g.water.sea, w = R.sim.s.aws || 0; this.rough = this.rough ? sea > 0.65 || w > 11 : sea > 0.95 || w > 15; return { menu: g.mode !== 'play', storm: this.rough, dusk: /golden|dusk|sunrise/.test(R.day) }; }
  around(dt) {
    const g = this.g, R = g.round, F = R.H.frame, e = g.cams.cam.position, n = this.about ||= {}, b = g.sos?.boat, inn = this.on, H = g.sound.hear; if ((this.lookT = (this.lookT || 0) - dt) < 0) { // these change slowly
      this.lookT = 0.8; const c = F.world(e.x, e.z); n.shore = Math.max(0, -shore(c[0], c[1])); n.beach = 1e9; for (const q of BEACHES) { const d = Math.max(0, Math.hypot(q[0] - c[0], q[1] - c[1]) - q[2] * 0.6); if (d < n.beach) { n.beach = d; this.sand = q; } } n.hot = { midday: 1, golden: 1, morning: 0.6, dusk: 0.6 }[R.day] || 0; n.ferry = 1e9; this.ship = null; for (const s of g.ships.list) if (s.moves) { const d = Math.hypot(s.o.x - c[0], s.o.z - c[1]) - s.o.L * 0.4; if (d < n.ferry) { n.ferry = Math.max(0, d); this.ship = s.o; } }
    }
    n.auto = R.autoTrim; n.sos = !!g.sos?.called; const near = b?.g.visible; n.rescue = near ? Math.hypot(b.x - e.x, b.z - e.z) : 1e9; n.rescueV = near ? b.v : 0; n.siren = near && b.ph === 'coming'; n.pumping = near && b.pumping > 0; const s = R.sim.s, lost = R.sim.wreck?.lost, P = g.party, far = inn ? 1 : 1 / (1 + (Math.hypot(e.x - s.x, e.y - 1.5, e.z - s.z) / 11) ** 2); n.party = P && !lost && !P.blue ? Math.min(1, Math.max(0, (Object.keys(P.people).length - P.swimmers.length - 2) / 5)) * (P.on ? 1 : 0.6) * far : 0; n.swim = g.swimmer.wet && !(g.deep.under > 0.5) ? g.swimmer.vel.length() : 0;
    if (inn && H) { const put = (k, p) => H.place(k, p[0], p[1], p[2]); if (this.ship) put('ferry', this.world(this.ship.x, this.ship.z, 3)); if (this.sand) put('beach', this.world(this.sand[0], this.sand[1])); if (near) put('rescue', [b.x, 1, b.z]); put('people', this.aboard(-1.2, 0, 1.2)); put('winch', this.aboard(-0.8, 0.8, 0.9)); put('flood', this.aboard(0.4, 0, 0.1)); } return n;
  }
  // events of the boat, the ships and the shore: each from its own place
  event(e) { const S = this.g.sound; if (!this.on) return S.event(e); const k = e.t || e.type, far = k === 'horn' || k === 'splash'; if (far) return S.from(e.x != null ? this.world(e.x, e.z, k === 'horn' ? 12 : 0.3) : null, () => S.event(e), 0, 6); S.from(this.find(k), () => S.event(e), k === 'slam' || k === 'gybe' ? 3.5 : 2.5, 4); }
  // the noises people make
  voice(e, play) { if (!this.on) return play(); const at = e.at || (e.id ? this.person(e.id) || this.mouth() : HUSH.has(e.t) && e.t !== 'laugh' && e.t !== 'woo' ? this.mouth() : null); this.g.sound.from(at, play, e.t === 'splash' ? 3.5 : 2, 4); }
  say(line) {
    if (!line?.text) return;
    if (line.who === 'Koper Rescue') return this.g.sound.mix.talk(false, .23);
    if (!this.on) return;
    const id = line.by, p = id && this.g.company.people[id]; if (!p) return; this.g.sound.speak(line.text, this.person(id) || this.mouth(), { fem: !!p.o.fem, v: this.person(id) ? 0.4 : 0.2, f0: { iris: 215, vida: 190, tony: 98, fair: 118, dark: 108 }[id] }); }
  frame(dt) {
    const g = this.g, H = g.sound.hear; if (!H) return; const cam = g.cams.cam; H.look(this.on, cam.matrixWorldInverse); if (!this.on) return; const S = g.round.sim, s = S.s, b = S.b, m = g.model, e = cam.position, put = (n, p) => H.place(n, p[0], p[1], p[2]), at = (n, x, y, h) => put(n, this.aboard(x, y, h));
    const q = m.body.worldToLocal(LEVEL.copy(e)), x = clamp(-q.z, -b.loa * 0.42, b.loa * 0.42), mx = b.mastX || 0, sail = (n, len, fx, a, h) => at(n, fx - Math.cos(a) * len, Math.sin(a) * len, h);
    at('hullP', x + 0.4, -b.beam * 0.46, 0); at('hullS', x + 0.4, b.beam * 0.46, 0); at('wash', -b.loa * 0.56, 0, 0); at('engine', -b.loa * (b.outboard ? 0.5 : 0.28), b.outboard ? 0.15 : 0, b.outboard ? 0.7 : 0.3); at('rig', mx, 0, 6 + b.loa * 0.2); at('bow', b.loa * 0.47, 0, b.freeBow);
    const by = m.boomY || 2; sail('main', 2.2, mx, m.boom?.rotation.y || 0, by + 1.6); at('jib', b.loa * 0.3, Math.sin((s.clew || 0) / -57.3) * 1.4, by + 0.6); const B = g.party?.boxes; if (B) { const p = B[0].position, r = B[1].position; at('music', -(p.z + r.z) / 2, (p.x + r.x) / 2, (p.y + r.y) / 2 + 0.3); }
    if ((this.surfT -= dt) < 0) { this.surfT = 0.7; let n = 1e9; this.reef = null; for (const r of g.water.rocks || []) { const d = Math.hypot(r[0] - e.x, r[1] - e.z); if (d < n) { n = d; this.reef = r; } } this.near = n < 260 ? 1 : 0; } if (this.reef) H.place('surf', this.reef[0], 0.5, this.reef[1]);
    const mw = g.life?.nearest?.(); if (mw) { const p = this.world(mw[0], mw[1]); H.place('mower', p[0], p[1], p[2]); }
    const w = g.round.env.windAt(e.x, e.z, this._w ||= [0, 0]), vx = s.u * Math.sin(s.h), vz = -s.u * Math.cos(s.h); H.ears(dt, w[0] - vx, 0, w[1] - vz, Math.max(g.deep?.under > 0.5 ? 1 : 0, g.paused || g.mode !== 'play' ? 1.25 : 0));
  }
}
