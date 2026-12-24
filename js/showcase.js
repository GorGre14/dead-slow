// The showcase: no instruments, no task, nothing on the glass. The boat sails herself, the camera wanders, and every half minute or so it is
// somewhere else on the coast, in another light. Every place comes round once before any comes round again.
//
// A place is [x, z] in world metres (geo.js), compass degrees for wind and heading, and a list of shots. A shot is either a function of the boat
// (BOAT below) or fly(from, to, look, look to): [x, height, z] in world metres, from the first pair to the second while it lasts.
import * as THREE from 'three';
import { SCENARIOS } from './scenarios.js';
import { VENUES } from './harbour.js';
import { shore } from './geo.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z), D = Math.PI / 180, clamp = (v, a, b) => Math.min(b, Math.max(a, v)), wrap = a => Math.atan2(Math.sin(a), Math.cos(a)), pick = L => L[Math.floor(Math.random() * L.length)], rnd = (a, b) => a + Math.random() * (b - a), S = u => u * u * (3 - 2 * u);
const shuffle = L => { const o = [...L]; for (let i = o.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [o[i], o[j]] = [o[j], o[i]]; } return o; };
const SHOT = 11, FADE = 0.9, HOLD = 0.6, SHY = 3.2; // seconds: a shot, the dip to black, black after a new place is built, buttons after a touch

// c: { sim, model, water, u 0..1, wide, side } → [camera, target, field of view], in the round's own metres
const round = (c, a, d, y, ty = 1.7, fov = 44) => { const s = c.sim.s, r = s.h + a * c.side; d *= c.wide; return [V(s.x + Math.sin(r) * d, c.lev + y, s.z - Math.cos(r) * d), V(s.x, c.lev + ty, s.z), fov]; };
const aboard = (c, p, q, fov) => [c.model.body.localToWorld(V(p[0] * c.side, p[1], p[2])), c.model.body.localToWorld(V(q[0] * c.side, q[1], q[2])), fov, true];
export const BOAT = {
  orbit: c => round(c, 0.75 + c.u * 0.75, 14.5, 3.2 - c.u * 0.8, 2.6),
  low: c => round(c, 0.55 + c.u * 0.3, 10.5, 1.15, 2.1, 48),
  quarter: c => round(c, 2.5 - c.u * 0.45, 13, 2.6, 2.4),
  high: c => round(c, 2.2 + c.u * 0.7, 27, 8 + c.u * 5, 5),
  pass: c => { const s = c.sim.s, p = c.at ||= [s.x + Math.sin(s.h) * 20 + Math.cos(s.h) * 6.5 * c.side, s.z - Math.cos(s.h) * 20 + Math.sin(s.h) * 6.5 * c.side]; return [V(p[0], c.lev + 1.5, p[1]), V(s.x, c.lev + 2.4, s.z), 50]; },
  stern: c => aboard(c, [0.95, 2.75 - c.u * 0.2, 4.6], [-0.15, 1.7, -1.5], 60),
  crew: c => round(c, 1.75 + c.u * 0.35, 6.2, 2.7, 1.35, 46),
};
const fly = (a, b, p, q = p, fov = 46) => ({ a, b, p, q, fov });
const { orbit, low, quarter, high, pass, stern, crew } = BOAT, SAIL = [orbit, low, quarter, high, pass, stern, crew];

export const PLACES = [
  { id: 'piran', venue: 'piran', at: [-6750, 260], head: 85, wind: [330, 10, 13], times: ['golden', 'morning', 'sunrise', 'dusk'], shots: SAIL,
    views: [fly([-6860, 34, 330], [-6700, 46, 330], [-6560, 14, 640], [-6430, 18, 660]), fly([-6560, 40, 985], [-6480, 52, 930], [-6380, 8, 720]), fly([-6960, 10, 620], [-6900, 16, 520], [-6700, 10, 590])] },
  { id: 'cliffs', venue: 'moon', at: [-2650, -900], head: 275, wind: [340, 11, 14], times: ['golden', 'midday', 'morning'], shots: SAIL,
    views: [fly([-2350, 26, -620], [-2650, 34, -760], [-2650, 22, -330], [-2950, 26, -400]), fly([-3420, 12, -480], [-3290, 24, -500], [-3110, 30, -330])] },
  { id: 'moonbay', venue: 'moon', buoy: true, wind: [158, 4, 6], times: ['golden', 'midday'], shots: [orbit, low, crew, high, quarter],
    views: [fly([-3420, 40, -560], [-3280, 48, -620], [-3130, 8, -330])] },
  { id: 'izola', venue: 'marina', at: [150, -900], head: 80, wind: [330, 9, 12], times: ['golden', 'morning', 'sunrise', 'dusk'], shots: SAIL,
    views: [fly([250, 26, -640], [330, 38, -720], [600, 14, -470]), fly([330, 16, -400], [360, 20, -330], [600, 12, -420], [620, 14, -380]), fly([-60, 60, -260], [60, 66, -330], [180, 2, -40])] },
  { id: 'marina', venue: 'marina', berth: true, wind: [320, 5, 7], times: ['golden', 'morning', 'dusk', 'night'], shots: [orbit, high, crew, quarter],
    views: [fly([-40, 20, -120], [90, 28, -150], [60, 1, 0], [130, 1, -20])] },
  { id: 'koper', venue: 'terminal', at: [5480, -1900], head: 40, wind: [320, 9, 12], times: ['golden', 'morning', 'midday'], shots: SAIL,
    views: [fly([5640, 60, -1760], [5740, 84, -1740], [6020, 24, -1420]), fly([5950, 40, -1960], [6150, 52, -2060], [6500, 16, -1900])] },
  { id: 'port', venue: 'terminal', at: [3350, -3650], head: 60, wind: [315, 12, 15], times: ['golden', 'overcast', 'golden', 'morning'], shots: SAIL,
    views: [fly([6060, 30, -1880], [6190, 44, -1870], [6640, 16, -1880])] },
  { id: 'portoroz', venue: 'portoroz', at: [-4950, 2900], head: 70, wind: [320, 8, 11], times: ['golden', 'midday', 'morning', 'dusk'], shots: SAIL,
    views: [fly([-5080, 12, 2640], [-4900, 18, 2660], [-4860, 10, 2400], [-4700, 12, 2360]), fly([-4420, 46, 3100], [-4330, 54, 3140], [-4180, 2, 3330])] },
  { id: 'salt', venue: 'moon', at: [-4150, -250], head: 20, wind: [310, 8, 11], times: ['golden', 'sunrise', 'morning'], shots: SAIL,
    views: [fly([-3730, 58, 560], [-3640, 66, 620], [-3400, 0, 850])] },
  { id: 'anchorage', venue: 'race', at: [-7450, 80], head: 215, wind: [310, 11, 14], times: ['golden', 'morning', 'dusk'], shots: SAIL,
    views: [fly([-7470, 16, 330], [-7490, 28, 440], [-7660, 16, 350])] },
  { id: 'burja', venue: 'moon', at: [-2700, -1150], head: 335, wind: [50, 25, 36], jib: true, times: ['burja'], shots: [orbit, low, quarter, high, pass, crew],
    views: [fly([-2250, 14, -640], [-2420, 22, -720], [-2700, 20, -420])] },
  { id: 'storm', venue: 'race', at: [-7350, 700], head: 330, wind: [245, 27, 38], jib: true, times: ['storm'], shots: [orbit, low, quarter, high, pass, crew],
    views: [fly([-6990, 9, 600], [-6930, 13, 560], [-6760, 8, 560])] },
  { id: 'night', venue: 'piran', at: [-6750, 1150], head: 200, wind: [330, 6, 8], times: ['night'], shots: [orbit, low, quarter, high, crew],
    views: [fly([-6640, 22, 960], [-6590, 28, 1000], [-6400, 12, 760]), fly([-6640, 14, 1100], [-6590, 18, 1040], [-6420, 14, 860])] },
];

// The place as an exercise without a goal, which is all that Round and the scenery want to know
function scene(p) {
  const free = SCENARIOS.find(s => s.id === 'open'), F = VENUES[p.venue].frame; if (p.berth) return { sc: free, from: 'berth' };
  if (p.buoy) { const q = SCENARIOS.find(s => s.id === 'lads'); return { sc: { ...q, id: 'show', crew: null, social: false, setup: (H, b, o) => ({ ...q.setup(H, b, o), goal: { type: 'free' } }) } }; }
  return { sc: { ...free, id: 'show', venue: p.venue, starts: null, startVenue: null, setup(H) { const [x, z] = H.L(...p.at); H.populate([], 0.8); return { rig: 'alongside', start: { x, z, h: p.head - F.rot, kn: 4, main: p.jib ? 0 : 1, jib: 1, sheet: 0.6 }, goal: { type: 'free' } }; } } };
}

export class Showcase {
  constructor(game, el) {
    this.g = game; this.bag = []; this.last = null; this.on = false; const e = this.el = document.createElement('div'); e.id = 'show'; e.hidden = true; e.innerHTML = '<div id="sh-fade"></div><div id="sh-b"><button id="sh-out" type="button">Back to the menu</button><button id="sh-next" type="button">Somewhere else</button></div>'; el.append(e);
    this.fade = e.children[0]; this.bar = e.children[1]; const q = id => e.querySelector('#' + id); q('sh-out').onclick = () => game.menu(); q('sh-next').onclick = () => { this.leave(); this.touch(); };
    e.addEventListener('pointerdown', ev => { if (!ev.target.closest('button')) this.touch(this.shy > 0 && ev.pointerType !== 'mouse' ? 0 : SHY); }); e.addEventListener('pointermove', ev => { if (ev.pointerType === 'mouse') this.touch(); }); e.addEventListener('focusin', () => this.touch());
    addEventListener('keydown', ev => { if (!this.on || ev.ctrlKey || ev.metaKey || ev.altKey) return; if (ev.code === 'Escape') game.menu(); else if (ev.code === 'ArrowRight' || ev.code === 'Space' && ev.target.tagName !== 'BUTTON') this.leave(); else return; ev.preventDefault(); });
    document.addEventListener('visibilitychange', () => { if (!document.hidden) this.awake(); });
  }
  begin() { this.on = true; this.el.hidden = false; this.dark(true, true); this.phase = 'build'; this.wait = 0.05; this.touch(); this.awake(); }
  end() { this.on = false; this.el.hidden = true; this.at = null; this.lock?.release?.().catch(() => {}); this.lock = null; }
  // nobody touches the glass for minutes, and the phone must not fall asleep
  async awake() { if (!this.on) return; try { const l = await navigator.wakeLock?.request('screen'); if (this.on) this.lock = l; else l?.release(); } catch { /* not allowed here: then the phone decides */ } }
  touch(t = SHY) { this.shy = t; this.el.classList.toggle('touched', t > 0); }
  dark(v, now = false) { this.fade.style.transition = now ? 'none' : ''; this.fade.classList.toggle('on', v); }
  leave() { if (this.phase !== 'play') return; this.phase = 'out'; this.wait = FADE; this.dark(true); }

  go(p = null, time = null) {
    const g = this.g; if (!p) { if (!this.bag.length) { this.bag = shuffle(PLACES); if (this.bag[0] === this.last) this.bag.push(this.bag.shift()); } p = this.bag.shift(); } this.last = this.at = p; const { sc, from } = scene(p), F = VENUES[sc.venue].frame, [w, kn, gust] = p.wind, true_ = w + rnd(-6, 6);
    g.build({ id: 'open', sc, from, boat: 'pi702', time: time || pick(p.times), crew: p.id !== 'storm' && Math.random() < 0.18 ? 'lads' : 'party', wind: { from: ((true_ - F.rot) % 360 + 360) % 360, wind: kn, gust } });
    const s = g.round.sim.s; this.head = s.h; this.was = s.h; this.sails = !p.berth && !p.buoy; const P = g.party; P.menu = false; if (p.buoy) P.swimT = 2; if (this.sails) { const c = g.round.sim.ctl; c.mainUp = !p.jib; c.jibOut = true; if (p.id === 'storm' || p.id === 'burja') P.toggle(false); }
    const view = shuffle(p.views).slice(0, p.views.length > 2 ? 2 : 1), own = shuffle(p.shots); this.reel = [view[0], own[0], own[1], view[1] || own[2]].filter(Boolean); if (Math.random() < 0.5) this.reel.unshift(this.reel.splice(1, 1)[0]); this.cut();
  }
  cut() { this.shot = this.reel.shift(); this.t = 0; this.c = { side: this.side() }; this.fresh = true; this.g.fresh = 3; this.g.town.wait = 0; }

  // seen from the sea, with the coast behind her; now and then the other way round
  side() {
    const any = Math.random() < 0.5 ? -1 : 1, s = this.g.round.sim.s; if (Math.random() < 0.2) return any; const F = this.g.round.H.frame, land = e => { for (let d = 100; d < 1500; d += 100) if (shore(...F.world(s.x - Math.cos(s.h) * e * d, s.z - Math.sin(s.h) * e * d)) > 0) return d; return 1500; }, a = land(1), b = land(-1); return a === b ? any : a < b ? 1 : -1;
  }

  // the helmsman: holds the course she started on
  steer(dt) { if (!this.sails || !(dt > 0)) return; const R = this.g.round, s = R.sim.s, r = wrap(s.h - this.was) / dt; this.was = s.h; R.sim.ctl.wheel = clamp(wrap(this.head - s.h) * 2.2 - r * 1.4, -0.8, 0.8); }

  // every frame, in place of Cams.update
  frame(dt, { model, sim, water, floor, reduced }) {
    if (this.shy > 0 && (this.shy -= dt) <= 0) this.touch(this.el.contains(document.activeElement) && document.activeElement.matches(':focus-visible') ? SHY : 0);
    if (this.phase === 'build') { if ((this.wait -= dt) > 0) return; this.go(); this.phase = 'hold'; this.wait = HOLD; ({ model } = this.g); sim = this.g.round.sim; }
    else if (this.phase === 'hold') { if ((this.wait -= dt) <= 0) { this.phase = 'play'; this.dark(false); } }
    else if (this.phase === 'out') { if ((this.wait -= dt) <= 0) { this.phase = 'build'; this.wait = 0.05; } }
    else if (this.phase === 'play' && sim.wreck.lost) this.leave();
    this.t += dt; if (this.t > SHOT + (this.shot?.a ? 2 : 0)) { if (this.reel.length) this.cut(); else this.leave(); }
    const C = this.g.cams, cam = C.cam, c = this.c, k = this.shot, u = reduced ? 0.4 : clamp(this.t / (SHOT + 3), 0, 1), tall = clamp(0.9 / cam.aspect, 1, 1.6), y = water.lvl ?? water.h; model.group.updateWorldMatrix(true, true);
    c.lev = this.fresh ? y : c.lev + (y - c.lev) * (1 - Math.exp(-dt * 1.4)); let pos, tgt, fov, rigid = false;
    if (k.a) { const F = this.g.round.H.frame, e = S(u) * 0.5 + u * 0.5, m = (a, b) => { const q = F.local(a[0] + (b[0] - a[0]) * e, a[2] + (b[2] - a[2]) * e); return V(q[0], a[1] + (b[1] - a[1]) * e, q[1]); }; pos = m(k.a, k.b); tgt = m(k.p, k.q); fov = k.fov; } else [pos, tgt, fov, rigid] = k(Object.assign(c, { sim, model, water, u, wide: tall }));
    if (!rigid) pos.y = Math.max(pos.y, 0.5 + Math.max(0, water.height(pos.x, pos.z, sim.env.t)), floor(pos.x, pos.z) + 1.6);
    if (this.fresh || rigid) { C.pos.copy(pos); C.tgt.copy(tgt); this.fresh = false; } else { C.pos.lerp(pos, 1 - Math.exp(-dt * 5)); C.tgt.lerp(tgt, 1 - Math.exp(-dt * 6)); }
    fov *= 1 + (tall - 1) * 0.55; // an upright phone sees more sky and sea instead of half a boat
    cam.position.copy(C.pos); cam.up.set(0, 1, 0); cam.lookAt(C.tgt); if (rigid) cam.rotateZ(-(sim.s.roll + water.rl) * 0.35); C.shake = 0; C.cut = true; if (Math.abs(cam.fov - fov) > 0.01) { cam.fov = fov; cam.updateProjectionMatrix(); }
  }
  // the middle of the shadows, and half their width
  get sun() { if (!this.shot?.a) return null; const C = this.g.cams, d = C.tgt.clone().sub(C.pos), l = Math.hypot(d.x, d.z) || 1, r = Math.min(l, 90); return [C.pos.x + d.x / l * r, C.pos.z + d.z / l * r, 90]; }
}
