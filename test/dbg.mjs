import { SCENARIOS } from '../js/scenarios.js'; import { Round, DT } from '../js/game.js'; import { Pilot } from '../js/pilot.js';
const [,, id, T] = process.argv; const r = new Round(SCENARIOS.find(s => s.id === id), {}), p = new Pilot(r);
for (let i = 0; i < +T / DT; i++) { p.step(); r.step(); }
const s = r.sim; console.log('pose', s.s.x.toFixed(2), s.s.z.toFixed(2), (s.s.h * 57.3).toFixed(1), 'wind N on hull', s.F.wind.toFixed(0), 'ce', s.F.ce.toFixed(2));
for (const l of s.lines) { const b = s.toBody(...l.shore); console.log(l.id, 'from', l.bp.map(v => v.toFixed(1)), 'to body', b.map(v => v.toFixed(1)), 'rest', l.rest.toFixed(2), 'D', l.D.toFixed(2), 'T', l.tension.toFixed(0)); }
for (const f of s.fenders) { const w = s.toWorld(f.x, f.y); let m = 9, k; for (const o of r.H.obstacles) if (o.pts) { const q = {}; (await import('../js/physics.js')).pointPoly(w[0], w[1], o.pts, q); if (q.d < m) { m = q.d; k = o.kind; } } console.log('fender', f.x.toFixed(1), f.y.toFixed(1), k, m.toFixed(2)); }
