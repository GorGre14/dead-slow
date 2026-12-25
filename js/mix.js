// Which recording sounds when, and how loud. Each function answers how much of the sound the files have taken over, so that audio.js and tunes.js
// know how much of their own to leave in: all of it as long as a file is missing. Loudness 1 is a short sound at full volume; see clips.js.
import { Clips } from './clips.js';
import { Score } from './score.js';
import { flap } from './trim.js';

const clamp = (v, a = 0, b = 1) => v < a ? a : v > b ? b : v, S = (a, b, x) => { x = clamp((x - a) / (b - a)); return x * x * (3 - 2 * x); };
const fade = (d, near) => 1 / (1 + (d / near) ** 2);
export const NONE = { hull: 0, wind: 0, howl: 0, main: 0, jib: 0, chain: 0, surf: 0, sea: 0, rain: 0, engine: 0, mower: 0, deep: 0, halyard: 0, slap: 0 };

export class Mix {
  constructor(sound) { this.s = sound; this.clips = sound.clips = new Clips(sound); this.score = new Score(sound); this.next = { creak: 3, radio: 4 }; this.up = {}; }
  shot(name, v, o) { return this.clips.shot(name, v, o); }

  // ---- the lasting sounds of a day at sea. o: see Sound.frame; o.near: Stage.around(), what is close by
  frame(dt, sim, o) {
    const C = this.clips, H = this.s.hear, M = this.s.master, inn = H.on, s = sim.s, b = sim.b, n = o.near || {}, w = s.aws || 0, sp = Math.abs(s.stw || 0), out = this.out ||= { ...NONE }; Object.assign(out, NONE); if (!C.all.size) return out;
    if (o.paused) { this.sim = null; return out; } // all layers fade by themselves when nobody sets them
    C.warm('crew', 'sea', 'sails', 'boat', 'drinks', 'coast', 'ui', 'wind'); if (n.sos) C.warm('rescue'); const L = (name, bus, v, rate, tau) => C.layer(name, typeof bus === 'string' ? H.bus(bus) : bus).set(v, rate, tau);

    // the sea all around, and along the hull on both sides
    const sea = o.sea || 0, open = o.open, chop = S(0.12, 0.45, sea) * (1 - S(0.75, 1.3, sea)), wild = S(0.75, 1.3, sea);
    out.sea = C.blend(M, (0.3 + 0.75 * clamp(sea * 1.1, 0, 1.4)) * (0.35 + 0.65 * open), [['sea/calm_loop', 1 - S(0.12, 0.45, sea)], ['sea/choppy_loop', chop], ['sea/storm_loop', wild]], 0.8);
    const lee = clamp(s.roll * 2.2, -0.6, 0.6), hv = 0.14 + 0.85 * clamp(sp / 3.6) ** 1.2, fast = S(1.6, 3.4, sp), parts = [['sea/hull_slow_loop', 1 - fast, 0.92 + 0.14 * clamp(sp / 2)], ['sea/hull_fast_loop', fast, 0.9 + 0.2 * clamp(sp / 7)]];
    out.hull = inn ? Math.min(C.blend(H.bus('hullP'), hv * (1 - lee), parts), C.blend(H.bus('hullS'), hv * (1 + lee), parts)) : C.blend(H.bus('hullP'), hv * 0.8, parts); out.slap = out.hull;
    out.surf = L('sea/shore_waves_loop', 'surf', (inn ? 1.6 : 0.6) * (o.surf || 0) * clamp(0.25 + sea * 1.2), 1, 0.6);

    // wind: what blows over the deck
    const gale = S(12, 18, w), breeze = S(5, 9, w) * (1 - gale); out.wind = C.blend(M, 1.7 * clamp((w - 1) / 19) ** 1.15, [['wind/light_loop', 1 - S(5, 9, w)], ['wind/fresh_loop', breeze], ['wind/burja_loop', gale]], 0.5);
    out.howl = L('wind/rigging_howl_loop', 'rig', 1.1 * S(9, 20, w), 0.85 + 0.25 * clamp(w / 24), 0.5); out.rain = L('wind/rain_loop', M, 0.9 * (o.rain || 0), 1, 0.6);

    // sails and ropes
    const shake = clamp(w / 9), mainUp = s.main > 0.3 ? flap(sim, 'main') : 0, jibUp = s.jib > 0.3 ? flap(sim, 'jib') : 0, gust = 0.85 + 0.2 * clamp(w / 12); out.main = L('sails/flap_loop', 'main', (inn ? mainUp : Math.max(mainUp, jibUp)) * shake * 1.1, gust, 0.07); out.jib = L('sails/flap_loop', 'jib', inn ? jibUp * shake : 0, gust * 1.12, 0.07);
    out.halyard = L('sails/halyard_slap_loop', inn ? 'rig' : M, (1 - 0.8 * open) * 0.5 * S(1.5, 8, w), 1, 0.8);
    const run = sim.anchor && (sim.anchor.haul > 0 || sim.anchor.mode === 'free' && (sim.sog > 0.15 || !sim.anchor.set)); out.chain = L('boat/anchor_chain', 'bow', run ? 0.9 : 0, 1, 0.05); this.ropes(dt, sim, H, o);

    // the outboard: two recordings, and the revs carry one into the other
    if (b.outboard) { const on = sim.engineOk && sim.ctl.run, r = clamp((s.rpm - b.idle) / (b.maxRpm - b.idle)), full = S(0.12, 0.45, r); if (this.sim === sim && on !== this.ran) { const t = this.s.from(o.where?.('gear'), () => this.shot(on ? 'boat/outboard_start' : 'boat/outboard_stop', 0.7, { vary: 0 }), 2.4); this.hold = on ? Math.min(1.6, t * 0.65) : 0; } this.ran = on; this.hold = Math.max(0, (this.hold || 0) - dt);
      const v = on ? (0.5 + 0.75 * Math.abs(sim.ctl.lever)) * (o.helm ? 1.15 : 0.8) * (this.hold ? 0.02 : 1) : 0; out.engine = C.blend(H.bus('engine'), v, [['boat/outboard_idle_loop', 1 - full, 0.95 + 0.5 * r], ['boat/outboard_full_loop', full, 0.72 + 0.36 * r]], 0.12); }
    else {
      const rev = clamp((s.rpm - b.idle) / (b.maxRpm - b.idle));
      out.engine = L('boat/diesel_loop', 'engine', sim.engineOk && sim.ctl.run ? .46 + .65 * rev : 0, .68 + .78 * rev, .12);
    }
    L('rescue/pump_loop', 'rescue', n.pumping ? .52 : 0, 1, .2);
    this.sim = sim; const wreck = sim.wreck; L('boat/water_pouring_in_loop', 'flood', wreck?.state === 'afloat' ? 0.9 * clamp((wreck.in || 0) / 6) : 0, 1, 0.4);

    // what is close by
    const far = (d, near, lim) => d < lim ? inn ? 1 : fade(d, near) : 0, day = o.night ? 0 : 1, port = 1 - S(0.15, 0.7, open);
    out.mower = L('coast/lawn_mower_loop', 'mower', 0.9 * far(o.mower, 25, 600), 1, 0.4); L('coast/ferry_engine_loop', 'ferry', 0.9 * far(n.ferry ?? 1e9, 70, 700), 1, 0.6); L('rescue/rescue_boat_loop', 'rescue', 0.9 * far(n.rescue ?? 1e9, 18, 500), 0.8 + 0.3 * clamp((n.rescueV || 0) / 10), 0.3); L('rescue/siren', 'rescue', n.siren ? 0.5 * far(n.rescue ?? 1e9, 60, 500) : 0, 1, 0.5);
    L('coast/harbour_loop', M, 0.55 * port * day, 1, 1.5); L('coast/marina_night_loop', M, 0.6 * port * (1 - day), 1, 1.5); L('coast/cicadas_loop', M, day * (o.rain ? 0 : 1) * (n.hot ?? 1) * 0.4 * (1 - S(25, 260, n.shore ?? 1e9)), 1, 1.5); L('coast/beach_loop', 'beach', day * 0.9 * far(n.beach ?? 1e9, 60, 350), 1, 1);
    L('crew/party_chatter_loop', 'people', 0.5 * (n.party || 0), 1, 0.8); L('crew/swim_loop', M, 0.6 * clamp(((n.swim || 0) - 0.15) / 1.2), 0.9 + 0.2 * clamp((n.swim || 0) / 2), 0.3);
    if (n.siren && (this.next.radio -= dt) < 0) { this.next.radio = 6 + Math.random() * 9; this.shot('rescue/radio_crackle', 0.35); }
    return out;
  }
  ropes(dt, sim, H, o) {
    const s = sim.s, c = sim.ctl, u = this.up, first = this.sim !== sim; for (const k of ['main', 'jib']) { const d = first ? 0 : (s[k] - (u[k] ?? s[k])) / Math.max(dt, 1e-3); if (d > 0.1 && !u['go' + k]) this.s.from(o.where?.('tack'), () => this.shot('sails/hoist', 0.55, { gap: 1.2 }), 3); else if (d < -0.25 && !u['go' + k]) this.s.from(o.where?.('tack'), () => this.shot('sails/rope_run', 0.5, { gap: 1.2 }), 3); if (Math.abs(d) > 0.1 || s[k] < 0.02 || s[k] > 0.98) u['go' + k] = Math.abs(d) > 0.1; u[k] = s[k]; }
    // sheets, trimmed by hand: in over the winch, out through the fingers
    const sh = c.sheet + (c.jibSheet ?? c.sheet), v = first ? 0 : (sh - (u.sheet ?? sh)) / Math.max(dt, 1e-3); u.sheet = sh; u.wind = Math.max(0, (u.wind || 0) - dt); if (v > (o.near?.auto ? 0.45 : 0.12) && s.main + s.jib > 0.3) u.wind = 0.25; if (v < -0.5 && s.main + s.jib > 0.3) this.shot('sails/rope_run', 0.35, { gap: 1.5 }); this.clips.layer('sails/winch_loop', H.bus('winch')).set(u.wind ? 0.5 : 0, 1, 0.05);
    if ((this.next.creak -= dt) < 0) { this.next.creak = 2.5 + Math.random() * 6; const k = clamp((o.sea || 0) * 0.8 + Math.abs(s.roll) * 0.9 - 0.12); if (k > 0.05) this.s.from(o.where?.('slap'), () => this.shot('sails/hull_creak', 0.12 + 0.3 * k, { vary: 0.12 }), 2); }
  }
  dipped(k) { return this.clips.layer('sea/underwater_loop', this.s.inner).set(k * this.s.vol * 1.1, 1, 0.12); }

  // The text carries the words. These are brief, indistinct voices at the speaker's position.
  talk(fem, v, out) {
    return this.shot(fem ? 'crew/talk_f' : 'crew/talk_m', v, { gap: .9, vary: .08, out });
  }

  // ---- things that happen. True when a file has played
  event(e, v) {
    const p = (n, q, o) => !!this.shot(n, q, o), t = e.t;
    if (t === 'gear') return p('boat/gear', .3);
    if (t === 'fast') return p('sails/fast', .32);
    if (t === 'part') return p('sails/line_snap', .68);
    if (t === 'knockdown') return p('boat/knockdown', .85);
    if (t === 'bite') return p('boat/anchor_bite', .34);
    if (t === 'dragging') return p('boat/drag', .38, { gap: 1.8 });
    if (t === 'missed') return p('crew/small_splash', .4);
    if (t === 'hole') return p('boat/hole', .65, { gap: .4 });
    if (t === 'rip') return p('sails/rip', .58);
    if (t === 'keel') return p('boat/keel', .95);
    if (t === 'capsize') return p('boat/capsize', .81);
    if (t === 'sinking') return p('boat/sinking', .65);
    if (t === 'sunk') return p('boat/sunk', .52);
    if (t === 'drowned') return p('boat/drowned', .57);
    if (t === 'step') return p('ui/step', .23, { vary: 0 });
    if (t === 'fender') { if (e.v > 0.08) this.shot('boat/fender_squeak', 0.3 + 0.4 * v, { gap: 0.8 }); return p('boat/dock_bump', 0.2 + 0.5 * v, { gap: 0.15 }); }
    if (t === 'hull') return p('boat/dock_bump', 0.45 + 0.6 * v, { rate: 1.06 }); if (t === 'crash' || t === 'pound') return p('boat/rock_crunch', t === 'crash' ? clamp(0.5 + e.v / 6, 0.6, 1.2) : 0.35 + 0.5 * v, { gap: 0.25 });
    if (t === 'slam') { const ok = p('sea/bow_slam', 0.25 + 0.85 * v, { gap: 0.2 }); if (ok && v > 0.35) this.shot('sea/spray', 0.5 * v, { delay: 0.16 }); return ok; } if (t === 'surf') return !e.on || p('sea/spray', 0.5, { rate: 0.85 });
    if (t === 'gybe') return p('sails/gybe', 0.4 + 0.6 * v, { rate: 0.9 }); if (t === 'tack') return p('sails/tack_snap', 0.45); if (t === 'letgo') { const ok = p('sails/rope_run', 0.35); if (ok) this.shot('crew/small_splash', 0.2, { delay: 0.35 }); return ok; }
    if (t === 'anchor') return p('boat/anchor_splash', 0.8); if (t === 'mast') return p('boat/mast_break', 1.1); if (t === 'flare') return p('rescue/flare', 0.8);
    if (t === 'horn') return p(e.v > 100 ? 'coast/ship_horn' : 'coast/boat_horn', 0.9 / (1 + (e.d || 0) / 260), { rate: clamp(1.35 - e.v / 300, 0.85, 1.3), vary: 0.01 }); if (t === 'splash') { const k = v / (1 + (e.d || 0) / 25); return p(v > 0.8 ? 'crew/big_splash' : 'crew/small_splash', 0.9 * k); }
    return false;
  }
  // the noises people make; v falls with the distance
  person(t, v, { k = 1, fem = false, what = '' }) {
    const p = (n, q, o) => !!this.shot(n, q * v, o);
    // Give the gulp time to finish. Everyone shares the gap, even in a group toast.
    if (t === 'roar') return p('crew/roar', .76, { gap: 7, delay: .45, vary: .04 });
    if (t === 'hic') return p('crew/hic', .32);
    if (t === 'thud') return p('crew/fall', .46);
    if (t === 'bucket') return p('rescue/bucket', .27, { gap: .52 });
    if (t === 'gulp') return p('drinks/gulp', 0.3); if (t === 'lighter') return p('drinks/lighter', 0.35); if (t === 'clink') return p('drinks/glass_clink', 0.45, { gap: 0.3 }); if (t === 'exhale') return p(what === 'vape' ? 'drinks/vape' : 'drinks/cigarette_inhale', 0.25);
    if (t === 'open') { if (what === 'can') return p('drinks/can_open', 0.4); if (what === 'wine') return p('drinks/pour', 0.35); if (what === 'havana' || what === 'spritz') { const a = p('drinks/ice_box', 0.35), b = p('drinks/pour', 0.3, { delay: a ? 0.7 : 0 }); return a || b; } return what === 'water' || p('drinks/bottle_open', 0.4); }
    if (t === 'splash') return p(k > 0.7 ? 'crew/big_splash' : 'crew/small_splash', 0.35 + 0.55 * k, { gap: 0.1 }); if (t === 'dab') return p('crew/small_splash', 0.18, { rate: 1.15 });
    if (t === 'laugh') return p('crew/laughter', 0.42, { gap: 0.7 }); if (t === 'woo') return p('crew/cheer', 0.5, { gap: 0.9, rate: fem ? 1.03 : 0.98 }); if (t === 'whistle') return p('crew/whistle', 0.35, { gap: 6 }); if (t === 'zdravje') return p('crew/na_zdravje', 0.6, { gap: 2, vary: 0.02 }); if (t === 'help') return p('crew/help', 0.65, { gap: 1.5 });
    return false;
  }
  foot(v) { return !!this.shot('crew/footsteps_deck', 0.22 * v, { vary: 0.08 }); }
  thunder(near) { return !!this.shot('wind/thunder', 0.35 + 0.75 * near, { rate: 0.82 + 0.22 * near }); }

  // ---- the night: the road, the car, and the people in front of the speakers
  night(o) { // { ph, paused, v, left, hype, cop }
    const C = this.clips, M = this.s.master, E = {}; if (!C.all.size) return E; C.warm('club', 'crew', 'drinks'); if (o.paused) return E;
    if (o.ph === 'drive') { if (o.left < 500) C.get(C.find('club/club_1_loop')[0]); /* ready when the door opens */ E.engine = C.layer('club/car_drive_loop', M).set(0.4 + 0.45 * clamp(o.v / 18), 0.75 + 0.45 * clamp(o.v / 20), 0.15); C.layer('club/door_muffled_loop', M).set(0.8 * (1 - S(20, 170, o.left)), 1, 0.6); E.siren = o.cop < 1e3 ? C.layer('rescue/siren', M).set(0.5 * clamp(30 / Math.max(12, o.cop), 0.12, 1), 1, 0.3) : 0; } else if (o.ph === 'club') C.layer('club/crowd_loop', M).set(0.45 + 0.55 * clamp(o.hype), 1, 0.6);
    return E;
  }

  // ---- buttons in the menus
  button(b) { const n = b.matches('[data-back]') ? 'ui/back' : b.matches('.go') ? 'ui/start' : b.matches('[data-go]') ? 'ui/open' : 'ui/tap'; this.shot(n, 0.35 * this.s.vol, { vary: 0, out: this.s.inner }); }
}
