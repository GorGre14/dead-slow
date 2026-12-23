import { SCENARIOS } from '../js/scenarios.js'; import { Round } from '../js/game.js'; import { BOATS } from '../js/boats.js';
for (const boat of Object.keys(BOATS)) for (const sc of SCENARIOS) {
  const r = new Round(sc, { boat }); const n0 = r.H.obstacles.length; let bad = '';
  for (let i = 0; i < 120 * 4; i++) r.step(); const s = r.sim;
  if (s.hits.some(h => h.hull)) bad += ' HULL-HIT ' + s.hits.filter(h => h.hull).map(h => h.kind + '@' + h.time.toFixed(1)).join();
  if (o(r)) bad += ' ' + o(r); if (!Number.isFinite(s.s.x)) bad += ' NaN';
  // goal berth must be physically free
  const g = r.o.goal; if (g.type === 'berth') { const t = new Round(sc, { boat }); t.sim.s = { ...t.sim.s, x: g.x, z: g.z, h: g.h * Math.PI / 180, u: 0, v: 0 }; t.sim.lines = []; for (let i = 0; i < 60; i++) t.step(); const hh = t.sim.hits.filter(h => h.hull || h.v > .3); if (hh.length || t.sim.sog > .3) bad += ` BERTH-BLOCKED ${hh.map(h => h.kind)} sog ${t.sim.sog.toFixed(2)}`; }
  console.log(boat.padEnd(9), sc.id.padEnd(9), 'obst', n0, 'boats', r.H.boats.length, 'lines', r.sim.lines.length, 'sog', s.sog.toFixed(2), bad);
}
function o(r) { return r.o.lines && r.sim.lines.length !== r.o.lines.length ? 'LINES ' + r.sim.lines.map(l => l.id) : ''; }
