// Steady sailing speed, helm and leeway at each true wind angle
import { BOATS, KN } from '../js/boats.js'; import { Sim } from '../js/physics.js'; import { Env } from '../js/env.js';
const [,, id = 'pi702', shift, wind = 11] = process.argv; const b = { ...BOATS[id] }; if (shift != null && shift !== '-') b.ceShift = +shift;
const row = []; for (const twa of [38, 42, 46, 55, 75, 95, 120, 150, 172]) {
  const env = new Env({ from: 0, wind: +wind, gust: +wind, shift: 0 }), sim = new Sim({ boat: b, world: { obstacles: [] }, env, start: { x: 0, z: 0, h: twa, kn: 3, main: 1, jib: 1, sheet: 0.8 } }); let su = 0, sw = 0, sl = 0, sr = 0, n = 0, bad = '';
  for (let i = 0; i < 120 * 50; i++) { const s = sim.s, A = Math.abs(s.awa) * 57.3, e = twa / 57.3 - s.h; sim.ctl.wheel = Math.max(-1, Math.min(1, 2.4 * e - 2.8 * s.r)); const want = Math.min(1, Math.max(0, 1 - (A - 26) / 77)); sim.ctl.sheet += Math.max(-0.28 / 120, Math.min(0.2 / 120, want - sim.ctl.sheet)); sim.step(1 / 120); if (i > 120 * 32) { su += s.u; sw += sim.ctl.wheel; sl += Math.atan2(s.v, s.u); sr += s.roll; n++; } }
  if (Math.abs(sim.s.h * 57.3 - twa) > 12) bad = ' LOST ' + (sim.s.h * 57.3).toFixed(0); row.push(`${twa}: ${(su / n / KN).toFixed(1)}kn helm ${(sw / n * b.rudderMax * 57.3).toFixed(0)} lee ${(sl / n * 57.3).toFixed(0)} heel ${(sr / n * 57.3).toFixed(0)}${bad}`);
}
console.log(id, 'ceShift', b.ceShift ?? 0, '\n  ' + row.join('\n  '));
