// What breaks and what happens then: node test/wreck.mjs. The people and the rescue boat need a browser, this is only the boat.
import { SCENARIOS } from '../js/scenarios.js'; import { Round, DT } from '../js/game.js'; import { BOATS } from '../js/boats.js';
let bad = 0; const ok = (n, v, note = '') => { if (!v) bad++; console.log((v ? 'ok    ' : 'FAIL  ') + n + '   ' + note); };
const open = SCENARIOS.find(s => s.id === 'open'), rocks = SCENARIOS.find(s => s.id === 'rocks');
const make = (boat = 'pi702', kn = 5) => { const r = new Round(open, { boat, from: 'bay', wind: { true: 225, wind: kn, gust: kn * 1.2 } }), p = r.H.L(-1500, -2600); r.sim.s.x = p[0]; r.sim.s.z = p[1]; r.sim.world = { ...r.H, near: () => [] }; return r; };
const run = (r, T, each) => { const ev = {}; for (let i = 0; i < T / DT; i++) { each?.(r.sim, i * DT); r.step(); for (const e of r.sim.events) ev[e.t] = (ev[e.t] || 0) + 1; r.sim.events.length = 0; } return ev; };
const worst = s => Math.min(...Object.values(s.parts));
for (const boat of Object.keys(BOATS)) {
  let r = make(boat), S = r.sim; S.wreck.jolt(0.5, [S.b.loa / 2, 0.1]); ok(`${boat}: a gentle touch is only paint`, worst(S) > 0.9 && !S.wreck.holes.length, JSON.stringify(S.parts));
  S.wreck.wear('hull', 1); let sunk = 0, ev = run(r, 400, (s, t) => { if (!sunk && s.wreck.state !== 'afloat') sunk = t; }); ok(`${boat}: a broken hull sinks her`, S.wreck.state !== 'afloat' && ev.sinking === 1, `${S.wreck.state}, going down after ${sunk.toFixed(0)} s`);
  r = make(boat); S = r.sim; S.wreck.hole(1, 1, 0.004); run(r, 8); S.wreck.plug(); run(r, 120, s => { s.wreck.pump = 12; }); ok(`${boat}: plug it and bail, and she stays`, S.wreck.state === 'afloat' && S.water < 60, `${S.water | 0} kg`);
  r = make(boat); S = r.sim; S.wreck.wear('keel', 1); ev = run(r, 60, (s, t) => { if (t === 0) s.s.roll = 1.6; }); ok(`${boat}: no keel, and over she goes`, S.wreck.over && ev.capsize === 1, `heel ${S.s.roll.toFixed(2)}`);
}
{ const speed = mast => { const r = make('pi702', 14), S = r.sim; S.s.h = (r.env.from + 90) * Math.PI / 180; if (!mast) S.wreck.wear('mast', 1); const h = S.s.h; run(r, 40, s => { s.ctl.mainUp = true; s.ctl.wheel = Math.max(-1, Math.min(1, 2.4 * (h - s.s.h) - 2.8 * s.s.r)); }); return S.sog; }, a = speed(true), c = speed(false); ok('no mast, no speed', c < a * 0.6, `${a.toFixed(1)} against ${c.toFixed(1)} kn`); }
{ const r = new Round(rocks, {}), S = r.sim; let first = 0; const ev = run(r, 200, (s, t) => { if (!first && worst(s) < 0.99) first = t; }); ok('On the rocks: she drifts ashore and starts to break', first > 40 && first < 180 && worst(S) < 0.9, `first knock at ${first.toFixed(0)} s, ${JSON.stringify(S.parts)} ${JSON.stringify(ev)}`); ok('and nothing blows up', Number.isFinite(S.s.x + S.s.z + S.s.roll + S.water)); }
{ const r = new Round(rocks, {}), S = r.sim; run(r, 130); const a = JSON.stringify([S.parts, S.water, S.wreck.holes.length]); S.predict?.(20); ok('looking ahead breaks nothing', JSON.stringify([S.parts, S.water, S.wreck.holes.length]) === a); }
console.log(bad ? bad + ' FAILED' : 'all good'); process.exit(bad ? 1 : 0);
