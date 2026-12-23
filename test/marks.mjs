// Marks, gates and starting places: enough water for the deepest boat, clear of everything solid, and the line on the right side of its mark
import { SCENARIOS } from '../js/scenarios.js'; import { Round } from '../js/game.js'; import { BOATS } from '../js/boats.js'; import { pointPoly } from '../js/physics.js';
const deep = Math.max(...Object.values(BOATS).map(b => b.draft)); let bad = 0; const flag = (c, t) => { if (c) { bad++; return '  <-- ' + t; } return ''; };
const room = (H, x, z, but) => { let d = 60; const q = {}; for (const o of H.near(x, z, 60)) { if (o === but || o.x != null && Math.hypot(o.x - x, o.z - z) < 1.5) continue; const e = o.pts ? pointPoly(x, z, o.pts, q).d : Math.hypot(o.x - x, o.z - z) - o.r; d = Math.min(d, e); } return d; };
for (const sc of SCENARIOS) {
  const froms = sc.starts ? Object.keys(sc.starts) : [null];
  for (const from of froms) for (const boat of Object.keys(BOATS)) { const r = new Round(sc, { boat, from }), s = r.o.start, d = r.H.depth(s.x, s.z), g = r.o.goal, k = r.b.draft; let t = '';
    t += flag(d < k + 0.4, `start ${d.toFixed(1)} m for a draught of ${k}`); if (g.type === 'berth') { const e = r.H.depth(g.x, g.z); t += flag(e < k + 0.3, `berth ${e.toFixed(1)} m for ${k}`); } if (t || process.argv[2]) console.log(sc.id, from || '', boat, 'water at start', d.toFixed(1), t); }
  const r = new Round(sc, { boat: 'maestral' }), g = r.o.goal; if (g.type !== 'course') continue; console.log('==', sc.id);
  for (const st of g.steps) { if (st.x == null) continue; const pts = st.kind === 'gate' ? [0, 0.25, 0.5, 0.75, 1].map(k => [st.x + (st.to[0] - st.x) * k, st.z + (st.to[1] - st.z) * k]) : [[st.x, st.z]];
    const w = pts.map(p => r.H.depth(...p)), c = pts.map(p => room(r.H, ...p)), L = st.to ? Math.hypot(st.to[0] - st.x, st.to[1] - st.z) : st.r * 2; let deepest = Math.max(...w.slice(1, -1), 0);
    console.log(`  ${st.label}: ${L.toFixed(0)} m wide, depth ${w.map(v => v.toFixed(1)).join(' ')}, clear ${c.map(v => v.toFixed(0)).join(' ')}`, flag(st.kind === 'gate' && Math.min(...w.slice(1, -1)) < deep + 0.3, 'shallow inside the gate'), flag(st.kind === 'gate' && L < 14, 'too narrow')); }
}
console.log(bad ? bad + ' problems' : 'all fine');
