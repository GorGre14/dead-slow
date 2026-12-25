// Does Blue Balls sail like the boat the magazine measured? Navtika 2002, page 67: 10 to 20 knots of wind, 0.6 to 1.0 m of sea,
// 6.2 kn upwind, 7.8 with the wind abeam, 10.5 downwind under the runner, a full circle in 28 s
import { BOATS, KN } from '../js/boats.js'; import { Sim } from '../js/physics.js'; import { Env } from '../js/env.js'; import { fitOut } from '../js/workshop.js';
const B = { ...BOATS.pi702, ...JSON.parse(process.argv[2] || '{}') }, table = process.argv.includes('table'), D = 180 / Math.PI; let bad = 0;
const make = (kn, twa, sails, start = {}) => { const env = new Env({ from: 0, wind: kn, gust: kn, shift: 0 }); return new Sim({ boat: fitOut(B, { sails }), world: { obstacles: [] }, env, start: { x: 0, z: 0, h: twa, kn: 4, main: 1, jib: 1, sheet: 0.7, ...start } }); };
const trim = sim => { const A = Math.abs(sim.s.awa) * D, w = Math.min(1, Math.max(0, 1 - (A - 26) / 77)); sim.ctl.sheet += Math.max(-0.3 / 120, Math.min(0.3 / 120, w - sim.ctl.sheet)); };
export function speed(kn, twa, sails = 'day') {
  const sim = make(kn, twa, sails), s = sim.s; let u = 0, heel = 0, n = 0, helm = 0, off = 0; for (let i = 0; i < 120 * 60; i++) { sim.ctl.wheel = Math.max(-1, Math.min(1, 2.4 * (twa / D - s.h) - 2.8 * s.r)); trim(sim); sim.step(1 / 120); if (i > 120 * 30) { u += s.stw / KN; heel += Math.abs(s.roll) * D; helm += Math.abs(sim.ctl.wheel); off = Math.max(off, Math.abs(s.h * D - twa)); n++; } }
  return { kn: u / n, heel: heel / n, helm: helm / n, off };
}
export function circle(kn = 15, sails = 'day') { const sim = make(kn, 45, sails), s = sim.s; for (let i = 0; i < 2400; i++) { sim.ctl.wheel = Math.max(-1, Math.min(1, 2.4 * (45 / D - s.h) - 2.8 * s.r)); trim(sim); sim.step(1 / 120); } const h = s.h; let t = 0; while (Math.abs(s.h - h) < Math.PI * 2 && t < 120) { sim.ctl.wheel = 1; trim(sim); sim.step(1 / 120); t += 1 / 120; if (table && Math.abs(t * 0.25 % 1) < 0.002) console.log('  circle', t.toFixed(0), 'turned', ((s.h - h) * D).toFixed(0), 'kn', (s.stw / KN).toFixed(1)); } return t; }
if (table) for (const [sails, A] of [['day', [42, 55, 90, 120, 150, 172]], ['kite', [100, 120, 135, 150, 170]]]) for (const kn of [6, 10, 15, 20, 28]) console.log(sails.padEnd(5), String(kn).padStart(2), A.map(a => { const q = speed(kn, a, sails); return `${a}: ${q.kn.toFixed(1)} h${q.heel.toFixed(0)}${q.off > 12 ? ' LOST' : ''}`; }).join('  '));
const near = (name, v, want, tol) => { const ok = Math.abs(v - want) <= tol; if (!ok) bad++; console.log(ok ? 'ok  ' : 'FAIL', name.padEnd(44), `${v.toFixed(1)}, measured ${want}`); };
near('upwind, 15 knots of wind', speed(15, 42).kn, 6.2, 0.4); near('wind abeam, 15 knots', speed(15, 90).kn, 7.8, 0.5); near('downwind under the runner, 15 knots', Math.max(...[125, 135, 145].map(a => speed(15, a, 'kite').kn)), 10.5, 0.8); near('seconds for a full circle under sail', circle(), 28, 4);
console.log(bad ? `${bad} failed` : 'all good'); process.exit(bad ? 1 : 0);
