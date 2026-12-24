// Free mode without a browser: every place in every weather sails by itself, stops, and sails on: node test/free.mjs
import { Round } from '../js/game.js'; import { freeSail, PLACES, SKIES } from '../js/mate.js'; import { BOATS } from '../js/boats.js';
const D = 57.29578; let bad = 0; const no = (w, m) => { bad++; console.log('  BAD', w, m); }, run = (r, s, f) => { for (let i = 0; i < s * 120; i++) { r.step(); r.sim.events.length = 0; if (f?.()) return i / 120; } return s; };
for (const p in PLACES) for (const k in SKIES) {
  const w = `${p} ${k}`, r = new Round(freeSail(p, k)), m = r.mate, s = r.sim; let low = 99, slow = 0, aground = false; run(r, 180, () => { low = Math.min(low, s.depth); if (r.time > 20 && s.sog < 0.5) slow += 1 / 120; aground ||= !!s.shoal; }); const kn = s.sog * 1.944, h = r.heading;
  if (aground || low < 2.5) no(w, `aground, ${low.toFixed(1)} m`); if (slow > 25) no(w, `stood still for ${slow.toFixed(0)} s`);
  m.toggle(); const t = run(r, 60, () => s.anchor?.set); if (!s.anchor) no(w, 'anchor did not go down'); run(r, 60); if (!m.idle || m.sails) no(w, 'not at rest'); const drift = s.sog;
  m.toggle(); const u = run(r, 60, () => !s.anchor && m.sails); run(r, 45); if (s.anchor || !m.sails || s.sog < 0.8) no(w, `did not get going, ${(s.sog * 1.944).toFixed(1)} kn`);
  const P = s.parts; if (Object.values(P).some(v => v < 1) || s.water || s.wreck.lost) no(w, 'something broke'); if (!Number.isFinite(s.s.x)) no(w, 'NaN');
  console.log(w.padEnd(16), `${kn.toFixed(1)} kn heading ${h.toFixed(0)}, least depth ${low.toFixed(1)}, hook down in ${t.toFixed(0)} s, drift ${drift.toFixed(2)}, up in ${u.toFixed(0)} s, then ${(s.sog * 1.944).toFixed(1)} kn`);
}
{ // straight into the wind under sail: she never stays there
  const r = new Round(freeSail()), s = r.sim, m = r.mate; s.s.h = m.wind(0); s.s.u = 0; m.course = null; const t = run(r, 40, () => s.sog > 1.5 && !m.help && r.time > 4); if (t >= 40) no('irons', 'still stuck'); else console.log('out of irons in', t.toFixed(0), 's'); }
{ // hard at the rocks with the motor on: nothing breaks, and she can be put back
  const r = new Round(freeSail('moon')), s = r.sim, m = r.mate; m.sail(false); const f = r.H.frame, a = f.local(-3080, -200); m.busy = () => true; let on = false; run(r, 400, () => { const e = Math.atan2(a[0] - s.s.x, -(a[1] - s.s.z)) - s.s.h; s.ctl.lever = 1; s.ctl.wheel = Math.max(-1, Math.min(1, Math.atan2(Math.sin(e), Math.cos(e)) * 2)); return on = m.stuck; }); if (!on) no('rocks', 'never got stuck'); if (Object.values(s.parts).some(v => v < 1)) no('rocks', 'broke'); m.free(); run(r, 5); if (s.shoal || s.depth < 3 || m.stuck) no('rocks', 'not free'); else console.log('on the rocks and off again,', s.depth.toFixed(1), 'm'); }
{ // lever while anchored means go
  const r = new Round(freeSail()), s = r.sim, m = r.mate; m.stop(); run(r, 40); s.ctl.lever = 0.7; run(r, 30); if (s.anchor || m.stopped || m.sails || s.sog < 1) no('lever', `${!!s.anchor} ${m.stopped} ${s.sog}`); const h = s.s.h; run(r, 40); if (Math.abs(Math.sin(s.s.h - h)) > 0.1) no('course', `${((s.s.h - h) * D).toFixed(0)} degrees off`); }
console.log(bad ? `${bad} problems` : 'all good'); process.exit(bad ? 1 : 0);
