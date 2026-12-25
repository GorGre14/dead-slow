// Do the ropes shape the sails the way they do on a real boat? node test/trim.mjs
import { shape, newShape } from '../js/trim.js'; import { fitOut } from '../js/workshop.js'; import { BOATS } from '../js/boats.js';
let bad = 0; const ok = (n, v, note = '') => { if (!v) bad++; console.log((v ? 'ok    ' : 'FAIL  ') + n.padEnd(58), note); };
const cut = ({ V = 6, awa = 30, sails = 'day', ...ctl }) => { const sim = { s: { aws: V, awa: awa / 57.2958 }, ctl: { sheet: 0.9, jibSheet: null, kicker: null, backstay: null, ...ctl }, b: fitOut(BOATS.pi702, { sails }), shape: newShape() }; for (let i = 0; i < 1200; i++) shape(sim, 1 / 60); return sim.shape; };
const f = (a, b, s, k) => `${a[s][k].toFixed(3)} then ${b[s][k].toFixed(3)}`, more = (n, a, b, s, k) => ok(n, b[s][k] > a[s][k] * 1.05, f(a, b, s, k));
more('easing the mainsheet opens the head', cut({ sheet: 1 }), cut({ sheet: 0.7 }), 'main', 'twist');
more('easing the jib sheet opens the head', cut({ jibSheet: 1 }), cut({ jibSheet: 0.7 }), 'jib', 'twist');
more('and makes the jib rounder', cut({ jibSheet: 1 }), cut({ jibSheet: 0.7 }), 'jib', 'depth');
more('without the kicker the head falls open on a reach', cut({ awa: 90, sheet: 0.4, kicker: 1 }), cut({ awa: 90, sheet: 0.4, kicker: 0 }), 'main', 'twist');
more('a tight backstay flattens the main', cut({ backstay: 1 }), cut({ backstay: 0 }), 'main', 'depth'); more('and moves the belly forward', cut({ backstay: 1 }), cut({ backstay: 0 }), 'main', 'draft');
more('the crew flattens the sails when it blows', cut({ V: 13 }), cut({ V: 5 }), 'main', 'depth');
more('and lets them get round again off the wind', cut({ V: 9 }), cut({ V: 9, awa: 120 }), 'main', 'depth');
more('a gennaker is far rounder than a jib', cut({}), cut({ sails: 'kite', awa: 120, sheet: 0.4 }), 'jib', 'depth');
{ let sane = true; for (const sails of ['day', 'race', 'storm', 'kite']) for (const V of [0, 1, 4, 9, 16, 30]) for (const awa of [0, 30, 90, 150, 180]) for (const sheet of [0, 0.5, 1]) { const q = cut({ V, awa, sheet, sails }); for (const n of ['main', 'jib']) sane &&= q[n].twist >= 3 && q[n].twist <= 30 && q[n].depth >= 0.04 && q[n].depth <= 0.28 && q[n].draft > 0.3 && q[n].draft < 0.55; } ok('never a shape no sailmaker would cut', sane); }
process.exit(bad ? 1 : 0);
