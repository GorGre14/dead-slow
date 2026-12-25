// Does Blue Balls sail like the boat the magazine measured? Navtika 2002, page 67: 10 to 20 knots of wind, 0.6 to 1.0 m of sea,
// 6.2 kn upwind, 7.8 with the wind abeam, 10.5 downwind under the runner, a full circle in 28 s
import { boat, steady } from './courses.mjs';
const over = JSON.parse(process.argv[2] || '{}'); let bad = 0;
function circle(kn = 15) { const o = boat(kn, 45, { over }), s = o.s; o.sail(45, 25); const h = s.h; let t = 0; while (Math.abs(s.h - h) < Math.PI * 2 && t < 120) { o.tick(1); t += 1 / 120; } return t; }
const near = (name, v, want, tol) => { const ok = Math.abs(v - want) <= tol; if (!ok) bad++; console.log(ok ? 'ok  ' : 'FAIL', name.padEnd(44), `${v.toFixed(1)}, measured ${want}`); };
near('upwind, 15 knots of wind', steady(15, 42, { over }).kn, 6.2, 0.4); near('wind abeam, 15 knots', steady(15, 90, { over }).kn, 7.8, 0.5); near('downwind under the runner, 15 knots', Math.max(...[125, 135, 145].map(a => steady(15, a, { over, sails: 'kite' }).kn)), 10.5, 0.8); near('seconds for a full circle under sail', circle(), 28, 4);
console.log(bad ? `${bad} failed` : 'all good'); process.exit(bad ? 1 : 0);
