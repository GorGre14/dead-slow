import { BOATS, KN } from '../js/boats.js'; import { Env } from '../js/env.js'; import { Sim } from '../js/physics.js';
const deg = 180 / Math.PI, W = { obstacles: [] };
const mk = (b, o = {}, e = {}) => new Sim({ boat: BOATS[b], world: W, env: new Env({ wind: 0, gust: 0, shift: 0, ...e }), start: { x: 0, z: 0, h: 0, ...o } });
const run = (s, t) => { for (let i = 0; i < t * 120; i++) s.step(1 / 120); };
for (const b of Object.keys(BOATS)) {
  console.log('==', b);
  let s = mk(b); s.ctl.lever = 0.1; run(s, 120); console.log('idle ahead kn', (s.s.u / KN).toFixed(2));
  s = mk(b); s.ctl.lever = 1; run(s, 120); console.log('full ahead kn', (s.s.u / KN).toFixed(2), 'thrust', s.F.thrust.toFixed(0));
  s = mk(b); s.ctl.lever = 1; run(s, 3); console.log('bollard-ish thrust', s.F.thrust.toFixed(0));
  s = mk(b, { kn: 2 }); run(s, 30); console.log('coast from 2kn: 30s', (s.s.u / KN).toFixed(2), 'kn, dist', (-s.s.z).toFixed(1));
  s = mk(b, { kn: 2 }); s.ctl.lever = -0.45; let t = 0; while (s.s.u > 0 && t < 40) { run(s, 0.1); t += 0.1; } console.log('crash stop from 2kn', t.toFixed(1), 's', (-s.s.z).toFixed(1), 'm, hdg', (s.s.h * deg).toFixed(1));
  s = mk(b, { kn: 2 }); s.ctl.lever = 0.1; s.ctl.wheel = 1; let x0 = 0; run(s, 25); const z1 = s.s.z; let mn = 1e9, mx = -1e9, m2 = 1e9, m3 = -1e9; for (let i = 0; i < 600; i++) { run(s, 0.1); mn = Math.min(mn, s.s.x); mx = Math.max(mx, s.s.x); } console.log('turning diameter', (mx - mn).toFixed(1), 'm =', ((mx - mn) / BOATS[b].loa).toFixed(2), 'LOA, rate deg/s', (s.s.r * deg).toFixed(1), 'speed', (s.sog / KN).toFixed(2));
  s = mk(b); s.ctl.wheel = 1; run(s, 2); s.ctl.lever = 0.5; run(s, 3); console.log('kick ahead 3s half throttle: rate', (s.s.r * deg).toFixed(1), 'deg/s, speed', (s.s.u / KN).toFixed(2)); s.ctl.lever = 0; run(s, 4); console.log('   hdg change', (s.s.h * deg).toFixed(1));
  s = mk(b); s.ctl.lever = -0.4; run(s, 6); console.log('astern 6s: hdg', (s.s.h * deg).toFixed(1), 'speed', (s.s.u / KN).toFixed(2)); run(s, 14); console.log('   20s: hdg', (s.s.h * deg).toFixed(1), 'speed', (s.s.u / KN).toFixed(2));
  s = mk(b, { kn: -2.5 }); s.ctl.lever = -0.3; s.ctl.wheel = 1; run(s, 10); console.log('astern stbd helm 10s hdg', (s.s.h * deg).toFixed(1), 'speed', (s.s.u / KN).toFixed(2)); s = mk(b, { kn: -2.5 }); s.ctl.lever = -0.3; s.ctl.wheel = -1; run(s, 10); console.log('astern port helm 10s hdg', (s.s.h * deg).toFixed(1));
  s = mk(b, { h: 90 }, { wind: 15, gust: 15, from: 0 }); for (const T of [5, 10, 20, 60, 120]) { run(s, T - s.time); const w = s.env.dirNow(); console.log('  drift beam-on 15kn t', T, 'hdg', (s.s.h * deg).toFixed(0), 'awa', (s.s.awa * deg).toFixed(0), 'sog', (s.sog / KN).toFixed(2), 'roll', (s.s.roll * deg).toFixed(1)); }
  if (BOATS[b].thruster) { s = mk(b); s.ctl.thruster = 1; run(s, 3); console.log('thruster 3s rate', (s.s.r * deg).toFixed(1)); }
  s = mk(b, { h: 60, main: 1, jib: 1, sheet: .75 }, { wind: 10, gust: 10, from: 0 }); s.engineOk = false; let H = 60 / deg; for (let i = 0; i < 40 * 120; i++) { s.ctl.wheel = Math.max(-1, Math.min(1, (H - s.s.h) * 2.5 - s.s.r * 4)); s.step(1 / 120); } console.log('sailing 60 off, 10kn: kn', (s.s.u / KN).toFixed(2), 'leeway', (Math.atan2(s.s.v, s.s.u) * deg).toFixed(1), 'roll', (s.s.roll * deg).toFixed(1), 'helm', s.ctl.wheel.toFixed(2));
}
