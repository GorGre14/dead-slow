// The boat in wind, waves, current and at anchor: node test/seakeeping.mjs [part]. Uses the game's sea when there is one, else three plain waves.
import { SCENARIOS } from '../js/scenarios.js'; import { Round, DT } from '../js/game.js'; import { BOATS, KN } from '../js/boats.js'; import { BEDS } from '../js/anchor.js'; import { righting } from '../js/seakeeping.js';
const only = process.argv[2], sc = SCENARIOS.find(s => s.id === 'open'), D = 180 / Math.PI; let bad = 0; const ok = (n, v, note) => { if (!v) bad++; console.log((v ? 'ok    ' : 'FAIL  ') + n + '   ' + note); };
const plain = kn => ({ height: (x, z, t) => [[34, 0.45, 0.2], [19, 0.3, 0.9], [11, 0.15, -0.5]].reduce((s, [l, a, o]) => { const k = 6.2832 / l; return s + a * (kn / 30) ** 1.5 * Math.sin(k * (x * Math.sin(o) + z * Math.cos(o)) - Math.sqrt(9.81 * k) * t); }, 0) });
// out in the bay, or off the cliffs, with nothing to hit
const make = (boat, kn, at, o = {}) => { const r = new Round(sc, { boat, from: 'bay', wind: { true: 225, wind: kn, gust: kn * 1.3 }, ...o }), s = r.sim.s, p = r.H.L(...at); s.x = p[0]; s.z = p[1]; r.sim.world = { ...r.H, near: () => [] }; if (!r.env.sea) r.sim.sea = plain(kn); return r; };
const wrap = a => Math.atan2(Math.sin(a), Math.cos(a));
function sail(boat, kn, twa, T = 60) {
  const r = make(boat, kn, [-1500, -2600]), s = r.sim.s, q = { top: 0, heel: 0, avg: 0, ev: {}, sane: true }, N = T / DT; s.h = (r.env.from + twa) / D;
  for (let i = 0; i < N; i++) { r.sim.ctl.wheel = Math.max(-1, Math.min(1, 2.4 * wrap((r.env.dirNow() + twa) / D - s.h) - 2.8 * s.r)); r.step(); for (const e of r.sim.events) q.ev[e.t] = (q.ev[e.t] || 0) + 1; r.sim.events.length = 0; if (!Number.isFinite(s.x + s.roll + s.heave + s.pitch) || Math.abs(s.heave) > 12 || Math.abs(s.pitch) > 1.2) q.sane = false; q.top = Math.max(q.top, s.stw / KN); q.heel = Math.max(q.heel, Math.abs(s.roll) * D); if (i > N / 2) q.avg += s.stw / KN / (N / 2); } return q;
}
const say = q => `avg ${q.avg.toFixed(1)} kn, top ${q.top.toFixed(1)}, most heel ${q.heel.toFixed(0)} deg ${JSON.stringify(q.ev)}`;
if (!only || only === 'storm') for (const b of Object.keys(BOATS)) for (const [kn, twa] of [[35, 50], [50, 50], [50, 100], [50, 165]]) { const q = sail(b, kn, twa, 40); ok(`${b} ${kn} kn at ${twa}`, q.sane, say(q)); }
if (!only || only === 'sail') {
  const a = sail('pi702', 10, 90), c = sail('pi702', 24, 125), d = sail('pi702', 25, 165); ok('reaches at 4 to 6.5 knots in 10', a.avg > 4 && a.avg < 6.5, say(a)); ok('planes past 8 knots in 24, and stays below 14', c.avg > 7.5 && c.top < 14, say(c)); ok('surfs downwind', d.ev.surf > 0, say(d));
  ok('righting arm: strongest near 60 degrees, never lets her stay over', righting(1.05) > righting(0.5) && righting(1.05) > righting(1.7) && righting(2.4) > 0, '');
  const r = make('pi702', 22, [-1500, -2600]), s = r.sim.s, ev = []; s.h = (r.env.from + 165) / D; for (let i = 0; i < 40 / DT; i++) { const want = i * DT < 15 ? 165 : 205; r.sim.ctl.wheel = Math.max(-1, Math.min(1, 2.4 * wrap((r.env.from + want) / D - s.h) - 2.8 * s.r)); r.step(); if (i * DT > 15) ev.push(...r.sim.events); r.sim.events.length = 0; } const g = ev.find(e => e.t === 'gybe'); ok('a gybe brings the boom over with a bang', g && g.v > 0.3, g ? 'force ' + g.v.toFixed(2) : 'no gybe');
}
if (!only || only === 'anchor') {
  const lie = (bed, scope, kn) => { const r = make('pi702', kn, [-3300, -1150]), S = r.sim, s = S.s, ev = {}; S.world.depth = () => 5.5; S.world.frame = null; s.h = r.env.from / D; s.u = s.v = 0; r.sim.ctl.mainUp = r.sim.ctl.jibOut = false; s.main = s.jib = 0; S.dropAnchor(); let t = 0; for (let i = 0; i < 160 / DT; i++) { const a = S.anchor; a.bed = BEDS[bed]; if (a.mode === 'free') { S.ctl.lever = a.set ? -0.25 : 0; if (a.out >= scope * 6.8) a.mode = 'brake'; } else { t += DT; S.ctl.lever = t < 15 ? -0.4 : 0; } r.step(); for (const e of S.events) ev[e.t] = (ev[e.t] || 0) + 1; S.events.length = 0; } const a = S.anchor; return { a, ev, note: `${a.state}, dragged ${a.drag.toFixed(1)} m, holds ${a.hold | 0} N ${JSON.stringify(ev)}` }; };
  let q = lie('mud', 5, 12); ok('mud, five to one, 12 kn: bites and holds', q.ev.bite && q.a.drag < 6, q.note); q = lie('sand', 5, 30); ok('sand, five to one, 30 kn: holds', q.a.drag < 6, q.note); q = lie('mud', 2, 30); ok('mud, two to one, 30 kn: drags', q.a.drag > 25, q.note); q = lie('weed', 3, 30); ok('weed, three to one, 30 kn: drags', q.a.drag > 15, q.note);
}
if (!only || only === 'water') {
  const r = make('pi702', 6, [-1500, -2600]), c = (x, z) => { const p = r.H.L(x, z), v = r.env.streamAt(p[0], p[1]), f = r.H.frame, w = [v[0] * f.c - v[1] * f.s, v[0] * f.s + v[1] * f.c]; return [Math.hypot(...w) / KN, w]; }; const a = c(-1500, -2600), p = c(-6900, 380), h = c(100, 60); ok('current sets towards Koper in the open', a[1][0] > 0 && a[0] > 0.1 && a[0] < 1.2, a[0].toFixed(2) + ' kn'); ok('faster round Punta', p[0] > a[0], p[0].toFixed(2) + ' kn'); ok('still water in the marina', h[0] < 0.08, h[0].toFixed(2) + ' kn');
  const R = new Round(sc, { from: 'moon', wind: { true: 150, wind: 12 } }), n = R.H.L(-3000, -480), f = R.H.L(-3000, -2200); ok('lee under the Strunjan cliffs', R.env.shade(...n) > 0.4 && R.env.shade(...f) < 0.1, `${R.env.shade(...n).toFixed(2)} close in, ${R.env.shade(...f).toFixed(2)} outside`);
}
console.log(bad ? bad + ' failed' : 'all good'); process.exit(bad ? 1 : 0);
