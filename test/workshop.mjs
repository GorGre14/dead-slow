// What the workshop bolts on must really change how she sails: every choice against the plain boat, open water, 45 s a run, second half counted
import { SCENARIOS } from '../js/scenarios.js'; import { Round, DT } from '../js/game.js'; import { BOATS, KN } from '../js/boats.js'; import { SAILS, CLOTHS, MASTS, FOILS, WAVES, MOST, kitOf, tuned, fitOut } from '../js/workshop.js';
const sc = SCENARIOS.find(s => s.id === 'open'), RAD = Math.PI / 180, wrap = a => Math.atan2(Math.sin(a), Math.cos(a)); let bad = 0;
const ok = (name, pass, info = '') => { if (!pass) bad++; console.log(pass ? 'ok  ' : 'FAIL', name.padEnd(48), info); };
function sail(kit, kn, twa, T = 45) {
  const r = new Round(sc, { from: 'bay', wind: { true: 225, wind: kn, gust: kn * 1.2 }, kit }), S = r.sim, s = S.s, p = r.H.L(-1500, -2600); S.lines.length = 0; s.x = p[0]; s.z = p[1]; S.world = { ...r.H, near: () => [] }; s.h = (r.env.from + twa) * RAD; S.ctl.mainUp = S.ctl.jibOut = true; S.ctl.lever = 0; r.autoTrim = true;
  const q = { avg: 0, top: 0, heel: 0, fly: 0, sane: true }, N = T / DT; for (let i = 0; i < N; i++) { S.ctl.wheel = Math.max(-1, Math.min(1, 2.4 * wrap((r.env.dirNow() + twa) * RAD - s.h) - 2.8 * s.r)); r.step(); S.events.length = 0; if (!Number.isFinite(s.x + s.roll + s.heave + s.pitch)) { q.sane = false; break; } q.top = Math.max(q.top, s.stw / KN); q.heel = Math.max(q.heel, Math.abs(s.roll) / RAD); if (i > N / 2) { q.avg += s.stw / KN / (N / 2); q.fly += s.fly / (N / 2); } }
  return q;
}
const say = q => `${q.avg.toFixed(1)} kn, top ${q.top.toFixed(1)}, heel ${q.heel.toFixed(0)}, flying ${(q.fly * 100).toFixed(0)}%`;
const before = JSON.stringify(BOATS); ok('nonsense from storage is made harmless', !tuned(kitOf({ sails: 'x', mast: 4, people: 'many' })) && kitOf({ people: 900 }).people <= MOST); for (const b in BOATS) for (const f in FOILS) fitOut(BOATS[b], { foils: f, people: 20 }); ok('the boats themselves are never touched', JSON.stringify(BOATS) === before);
const plain = sail({}, 18, 110), hard = sail({}, 35, 110), R = { sails: 'race', mast: 'tall' }; ok('plain boat', plain.sane && !plain.fly, say(plain));
{ const q = sail(R, 18, 110); ok('race sails and a tall mast are faster', q.avg > plain.avg + 1, say(q)); }
{ const q = sail({ sails: 'kite' }, 18, 150), p = sail({}, 18, 150); ok('the gennaker is faster downwind', q.avg > p.avg + 0.8, `${say(q)}; plain ${say(p)}`); }
{ const q = sail({ sails: 'kite' }, 12, 45), p = sail({}, 12, 45); ok('and hopeless upwind', q.avg < p.avg, `${say(q)}; plain ${say(p)}`); }
{ const q = sail({ sails: 'storm', mast: 'short' }, 35, 110); ok('storm sails keep her upright in 35 knots', q.heel < hard.heel - 15, `${say(q)}; plain ${say(hard)}`); }
{ const q = sail({ foils: 'cruise' }, 18, 110); ok('big wings fly in 18 knots', q.fly > 0.7 && q.avg > plain.avg + 2, say(q)); }
{ const q = sail({ foils: 'race', ...R }, 18, 110); ok('race wings are the fastest of all', q.fly > 0.6 && q.avg > 14, say(q)); }
{ const q = sail({ foils: 'race' }, 6, 60); ok('nobody flies in 6 knots', q.fly < 0.2, say(q)); }
{ const q = sail({ people: 20 }, 18, 110); ok('twenty people slow her and tip her', q.avg < plain.avg && q.heel > plain.heel, say(q)); }
{ let all = true, n = 0; for (const k of [{ foils: 'race', sails: 'kite', people: 20, waves: 'huge' }, { ...R, people: 20 }, { foils: 'cruise', waves: 'chop' }, { waves: 'swell', mast: 'short' }]) for (const twa of [45, 135]) { n++; all &&= sail(k, 35, twa, 25).sane; } ok('wild mixes in 35 knots do not blow up', all, `${n} runs`); }
{ const H = {}; for (const w in WAVES) { const r = new Round(sc, { from: 'bay', wind: { true: 225, wind: 12, gust: 14 }, kit: { waves: w } }), p = r.H.L(-1500, -2600); let top = -9, low = 9; for (let i = 0; i < 1200; i++) { const h = r.env.sea.height(p[0], p[1], i * 0.1); top = Math.max(top, h); low = Math.min(low, h); } H[w] = top - low; } ok('the sea is as high as you ask for', H.flat < 0.3 && H.flat < H.chop && H.chop < H.swell && H.swell < H.huge, Object.entries(H).map(([k, v]) => `${k} ${v.toFixed(1)} m`).join(', ')); }
console.log(bad ? `${bad} failed` : 'all good'); process.exit(bad ? 1 : 0);
