import { SCENARIOS } from '../js/scenarios.js'; import { Round, DT } from '../js/game.js'; import { Pilot } from '../js/pilot.js';
const only = process.argv[2], boat = process.argv[3] || 'pi702', v = process.argv[4] === '-' ? '' : process.argv[4], seed = +(process.argv[5] || 20); let okN = 0, n = 0;
for (const sc of SCENARIOS) {
  if (sc.free || (only && only !== 'all' && only !== sc.id)) continue; n++;
  const r = new Round(sc, { boat, t0: seed }), p = new Pilot(r); let last = '', t0 = -9; const ev = [];
  for (let i = 0; i < (sc.par * 2.2 + 120) / DT && !r.done; i++) { p.step(); r.step(); for (const e of r.sim.events) if (e.t !== 'gear') ev.push(`${r.time.toFixed(0)}s ${e.t}${e.v != null ? ' ' + e.v.toFixed(2) + ' ' + e.kind : ''}${e.id ? ' ' + e.id : ''}`); r.sim.events.length = 0;
    if (v && (p.say !== last || r.time - t0 > (sc.far ? 9 : 4))) { const s = r.sim.s; console.log(`   ${r.time.toFixed(1).padStart(6)} x${s.x.toFixed(1)} z${s.z.toFixed(1)} h${(((s.h * 57.3) % 360 + 360) % 360).toFixed(0)} u${s.u.toFixed(2)} v${s.v.toFixed(2)} lev${r.sim.ctl.lever.toFixed(2)} wh${r.sim.ctl.wheel.toFixed(2)} ${p.say !== last ? '| ' + p.say : ''}`); last = p.say; t0 = r.time; } }
  const q = r.score(); if (r.done && q.stars >= 2) okN++;
  console.log((r.done ? 'DONE' : 'FAIL'), sc.id.padEnd(9), 't0', seed, 'stars', q.stars, 'time', q.time.toFixed(0), 'bill', q.bill, 'maxImp', q.maxImpact.toFixed(2), 'line', (q.worstLine | 0), r.done ? '' : r.goal.items.filter(x => !x.ok).map(x => x.label).join('; ') + ` lon ${r.goal.lon?.toFixed(1)} lat ${r.goal.lat?.toFixed(1)} dh ${(r.goal.dh * 57.3).toFixed(0)}`, v ? '\n   ' + ev.join(' | ') : '');
}
console.log(okN, 'of', n);
