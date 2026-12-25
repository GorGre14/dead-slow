// PI-702, built to the measurements in Navtika 2002 (see boats.js), the rest by eye from photographs. Local axes: x starboard, y up from the waterline, z aft (bow at -z).
import * as THREE from 'three';
import { Builder, sheetGeo, canvasTex, std, mats } from './kit.js';
import { halfBreadth } from './boats.js';
import { Sail, sailMaterial } from './sails.js';
import { deckwork, hardware, outboard, extension, Trim } from './pi702-detail.js';

const S = (a, b, v) => { v = Math.min(1, Math.max(0, (v - a) / (b - a))); return v * v * (3 - 2 * v); };
const NUMBER = { hell: 'HELL\nYEAH', pirate: null, balls: null }; // what is written on the main instead of her sail number
const L = 7.7, H = L / 2, BLUE = '#0a72d2', WHITE = '#f4f6f6', NAVY = '#131d33', STEEL = '#c9ced2', ALU = '#b9bfc4';
const CAB0 = -1.28, CAB1 = 1.85, CW = 0.66, SOLE = 0.24;

export const sheer = x => 0.82 + 0.2 * Math.pow((x + H) / L, 1.25);
export function bottom(x) { // canoe body, rising to a rounded stern above the water
  const t = (x + H) / L; let y = -0.33 * (1 - Math.pow(Math.abs((t - 0.5) / 0.52), 2.4)) - 0.02;
  if (t > 0.9) y = Math.max(y, -0.33 * (1 - Math.pow(0.4 / 0.52, 2.4)) - 0.02 + (t - 0.9) * -0.4);
  if (x < -1.2) y += 0.33 * Math.pow((-1.2 - x) / (H - 1.2), 1.1); // the run rises to the stern and leaves the water a metre before it: 6.7 m of her is wet
  return y;
}
// half breadth of the hull skin at station x and height fraction k (0 keel, 1 sheer)
export function skin(spec, x, k) {
  const t = Math.min(1, (x + H) / L); let b = halfBreadth(spec, t) * spec.beam / 2; if (x < 0.15 - H) b -= 0.16 * (1 - Math.sqrt(Math.max(0, 1 - ((0.15 - H - x) / 0.15) ** 2)));
  const w = S(0.5, 1, t) * 0.92, U = Math.pow(1 - Math.pow(1 - k, 3), 1 / 2.5), Vv = Math.pow(k, 0.72); return Math.max(0.012, b * (U * (1 - w) + Vv * w)) * (1 - 0.018 * S(0.93, 1, k));
}
export const hullAt = (spec, x, y, side, out = 0) => { const y0 = bottom(x), k = (y - y0) / (sheer(x) - y0); return [side * (skin(spec, x, k) + out), y, -x]; };

export class PI702 {
  constructor(spec) {
    this.spec = spec; const g = this.group = new THREE.Group(), B = new Builder();
    this.body = new THREE.Group(); g.add(this.body);
    this.hull(spec); this.deck(spec); this.keel(B); this.fittings(spec); this.body.add(B.mesh());
    this.rig(spec); this.wings(spec); this.steering(spec); this.deckY = x => sheer(x) + 0.02;
    this.spots(spec); this.trim = new Trim(this, spec);
  }

  hull(spec) {
    const xs = []; for (let i = 0; i <= 44; i++) { const k = i / 44; xs.push(H - 0.001 - (L - 0.002) * (k < 0.12 ? k * 0.6 : k > 0.9 ? 0.888 + (k - 0.9) * 1.12 : 0.072 + (k - 0.12) * 1.0462)); }
    const nq = 20; this.xs = xs;
    const map = canvasTex(2048, 512, (c, W, Hh) => {
      const px = x => (x + 4.05) / 8.1 * W, py = y => (1.15 - y) / 1.65 * Hh; const g = c.createLinearGradient(0, py(1), 0, py(0)); g.addColorStop(0, '#0e7ae0'); g.addColorStop(1, '#0a66bd'); c.fillStyle = g; c.fillRect(0, 0, W, Hh);
      const band = (a, b, col) => { c.fillStyle = col; c.beginPath(); for (let i = 0; i <= 80; i++) { const x = -4.05 + 8.1 * i / 80; c.lineTo(px(x), py(sheer(x) - a)); } for (let i = 80; i >= 0; i--) { const x = -4.05 + 8.1 * i / 80; c.lineTo(px(x), py(sheer(x) - b)); } c.fill(); };
      c.fillStyle = NAVY; c.fillRect(0, py(0.03), W, Hh);
      // one white stripe under the edge, painted on years ago: whole at the bow, a gap by the pulpit, peeling away amidships and gone further aft
      let z = 41; const N = () => (z = z * 16807 % 2147483647) / 2147483647; c.fillStyle = '#eef3f5'; for (const [x0, x1] of [[4.05, 2.62], [2.52, 0.35]]) { c.beginPath(); const lo = []; for (let x = x0; x > x1; x -= 0.03) { const e = S(1.5, 0.35, x), y = sheer(x) - 0.04 - (N() < 0.15 + e * 0.5 ? N() * 0.016 * (0.4 + 2 * e) : 0); c.lineTo(px(x), py(y)); lo.push([x, sheer(x) - 0.1 + (N() < 0.25 + e * 0.5 ? N() * 0.02 * (0.5 + 1.6 * e) : 0)]); } for (const [x, y] of lo.reverse()) c.lineTo(px(x), py(y)); c.fill(); }
      c.strokeStyle = '#0a6fd2'; for (let i = 0; i < 46; i++) { const x = 0.3 + 1.1 * N() ** 1.5, y = sheer(x) - 0.035 - N() * 0.07; c.lineWidth = 1 + N() * 5; c.beginPath(); c.moveTo(px(x), py(y)); c.lineTo(px(x + 0.03 + N() * 0.09), py(y + (N() - 0.5) * 0.012)); c.stroke(); }
      for (const [x, y, n] of [[-3.0, 0.42, 60], [-2.6, 0.34, 50], [-3.5, 0.68, 12], [-0.6, 0.72, 16]]) for (let i = 0; i < n; i++) { c.fillStyle = `rgba(214,232,244,${0.15 + N() * 0.4})`; c.fillRect(px(x + (N() - 0.5) * 0.7 * (n / 60 + 0.3)), py(y + (N() - 0.5) * 0.05), 1 + N() * 9, 1 + N() * 2); } // gelcoat worn through to the white
      // a boat that is used: polish swirls, fender rubs, rust below the chainplates, runs from the drains, and what grows along the waterline
      let q = 702; const R = () => (q = q * 16807 % 2147483647) / 2147483647, soft = (x, y, rx, ry, col) => { c.save(); c.translate(px(x), py(y)); c.scale(rx / 8.1 * W, ry / 1.65 * Hh); const k = c.createRadialGradient(0, 0, 0, 0, 0, 1); k.addColorStop(0, col); k.addColorStop(1, col.replace(/[\d.]+\)$/, '0)')); c.fillStyle = k; c.fillRect(-1, -1, 2, 2); c.restore(); };
      c.globalAlpha = 0.05; for (let i = 0; i < 260; i++) { c.fillStyle = R() < 0.6 ? '#ffffff' : '#003a70'; const x = R() * W, y = py(0.55 * R() + 0.06); c.fillRect(x, y, 20 + R() * 130, 1 + R() * 3); } c.globalAlpha = 1;
      for (const x of [-2.6, -0.9, 1.2, 2.4]) { soft(x, 0.52, 0.34, 0.26, 'rgba(225,238,248,0.2)'); for (let i = 0; i < 9; i++) { c.strokeStyle = R() < 0.5 ? `rgba(18,28,40,${0.08 + R() * 0.2})` : `rgba(240,246,250,${0.1 + R() * 0.22})`; c.lineWidth = 1 + R() * 2; const X = px(x + (R() - 0.5) * 0.6), Y = py(0.36 + R() * 0.32), l = 14 + R() * 50; c.beginPath(); c.moveTo(X, Y); c.quadraticCurveTo(X + l / 2, Y + 4 * (R() - 0.5), X + l, Y + 8 * (R() - 0.5)); c.stroke(); } }
      const drip = (x, y, len, w, col, n) => { for (let i = 0; i < n; i++) { const X = px(x + (R() - 0.5) * w), l = len * (0.4 + 0.6 * R()) / 1.65 * Hh, k = c.createLinearGradient(0, py(y), 0, py(y) + l); k.addColorStop(0, col); k.addColorStop(1, col.replace(/[\d.]+\)$/, '0)')); c.fillStyle = k; c.fillRect(X, py(y), 1.5 + R() * 2.5, l); } };
      drip(-0.45, sheer(-0.45) - 0.19, 0.4, 0.11, 'rgba(150,84,34,0.42)', 6); for (const x of [-3.2, -1.9, 0.55, 1.75, 3.1]) drip(x, sheer(x) - 0.02, 0.36, 0.1, 'rgba(60,66,60,0.26)', 5); drip(3.73, 0.72, 0.5, 0.12, 'rgba(60,60,56,0.3)', 4);
      for (let i = 0; i < 520; i++) { const x = R() * W, h = R() ** 3 * 0.075; c.fillStyle = R() < 0.6 ? `rgba(104,112,52,${0.12 + R() * 0.25})` : `rgba(120,92,48,${0.1 + R() * 0.2})`; c.fillRect(x, py(0.012 + h), 2 + R() * 7, h / 1.65 * Hh + 3); }
    });
    const mat = std({ map, roughness: 0.2, metalness: 0, envMapIntensity: 1.15 }), uv = p => [(-p[2] + 4.05) / 8.1, (p[1] + 0.5) / 1.65];
    for (const side of [1, -1]) {
      const rows = xs.map(x => { const y0 = bottom(x), sh = sheer(x), r = []; for (let j = 0; j <= nq; j++) { const k = Math.pow(j / nq, 1.75); r.push([side * skin(spec, x, k) * (j === 0 ? 0 : 1), y0 + (sh - y0) * k, -x]); } return r; });
      const m = new THREE.Mesh(sheetGeo(rows, [0, 0.45, 0], uv), mat); m.castShadow = m.receiveShadow = true; this.body.add(m);
    }
    // transom: low panel in the middle, full-height ends of the side decks
    const x = -H + 0.001, B = new Builder(), y0 = bottom(x), sh = sheer(x), TOP = 0.5;
    for (const side of [1, -1]) {
      const lo = [], hi = [], lo2 = [], hi2 = [], n = 16;
      for (let j = 0; j <= n; j++) { const k = Math.pow(j / n, 1.75), h = skin(spec, x, k) * (j ? 1 : 0), y = y0 + (sh - y0) * k; if (h <= CW) { lo.push([side * h, Math.min(y, TOP), H]); hi.push([side * h, TOP, H]); } }
      let yc = TOP; for (let j = 0; j <= 200; j++) { const k = j / 200; if (skin(spec, x, k) >= CW) { yc = y0 + (sh - y0) * k; break; } } yc = Math.min(yc, TOP); lo.push([side * CW, yc, H]); hi.push([side * CW, TOP, H]);
      for (let j = 0; j <= n; j++) { const k = Math.pow(j / n, 1.75), h = skin(spec, x, k), y = y0 + (sh - y0) * k; if (h > CW) { lo2.push([side * h, y, H]); hi2.push([side * h, sh, H]); } } lo2.unshift([side * CW, yc, H]); hi2.unshift([side * CW, sh, H]);
      B.sheet('gloss', BLUE, [lo, hi], [0, 0.4, 0]); B.sheet('gloss', BLUE, [lo2, hi2], [0, 0.4, 0]);
      B.box('gloss', WHITE, side * CW, (TOP + sh) / 2, H - 0.012, 0.03, sh - TOP, 0.03);
    }
    // varnished outboard pad between two aluminium rails, port side
    B.box('matte', '#5b3420', -0.72, 0.62, H + 0.03, 0.26, 0.3, 0.045); for (const e of [-0.15, 0.15]) B.box('metal', ALU, -0.72 + e, 0.62, H + 0.03, 0.035, 0.36, 0.06);
    this.body.add(B.mesh());
    // registration on both bows, laid onto the curved skin
    const reg = canvasTex(1024, 256, (c, W, Hh) => { c.clearRect(0, 0, W, Hh); c.fillStyle = '#ffffff'; c.font = `600 ${Hh * 1.06}px "Barlow Condensed", "Arial Narrow", "Helvetica Neue", sans-serif`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.save(); c.translate(W / 2, Hh * 0.54); const w = c.measureText('PI-702').width; c.scale(W * 0.97 / w, 1); c.fillText('PI-702', 0, 0); c.restore(); });
    const rm = std({ map: reg, transparent: true, roughness: 0.35, polygonOffset: true, polygonOffsetFactor: -4 });
    for (const side of [1, -1]) { const rows = []; for (let i = 0; i <= 10; i++) { const r = [], xx = side > 0 ? 2.87 + i * 0.068 : 3.55 - i * 0.068; for (let j = 0; j <= 4; j++) r.push(hullAt(spec, xx, 0.62 + j * 0.045 + (xx - 3.15) * 0.02, side, 0.004)); rows.push(r); } const m = new THREE.Mesh(sheetGeo(rows, [0, 0.6, -3], (p, i, j) => [i / 10, j / 4]), rm); this.body.add(m); }
    // her name: large on the transom either side of the rudder, small on both quarters, home port below it
    const F = '"Barlow Condensed", "Arial Narrow", "Helvetica Neue", sans-serif', word = (t, w, h, weight = 700) => { const q = canvasTex(w, h, (c, W, Hh) => { c.clearRect(0, 0, W, Hh); c.fillStyle = '#fbfcfc'; c.font = `${weight} ${Hh * 1.12}px ${F}`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.save(); c.translate(W / 2, Hh * 0.55); c.scale(Math.min(1.25, W * 0.97 / c.measureText(t).width), 1); c.fillText(t, 0, 0); c.restore(); }); return std({ map: q, transparent: true, roughness: 0.35, polygonOffset: true, polygonOffsetFactor: -4 }); };
    for (const [t, x, y, w, h] of [['BLUE', -0.33, 0.345, 0.42, 0.17], ['BALLS', 0.36, 0.345, 0.5, 0.17], ['IZOLA', 0.36, 0.195, 0.26, 0.075]]) { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), word(t, 512, Math.round(512 * h / w), t === 'IZOLA' ? 600 : 700)); m.position.set(x, y, H + 0.0045); this.body.add(m); }
    const nm = word('BLUE BALLS', 1024, 128, 600); for (const side of [1, -1]) { const rows = []; for (let i = 0; i <= 10; i++) { const r = [], xx = side > 0 ? -3.47 + i * 0.082 : -2.65 - i * 0.082; for (let j = 0; j <= 3; j++) r.push(hullAt(spec, xx, 0.52 + j * 0.036, side, 0.004)); rows.push(r); } this.body.add(new THREE.Mesh(sheetGeo(rows, [0, 0.6, 3], (p, i, j) => [i / 10, j / 3]), nm)); }
    // the two round blue fenders the name is about, one off each quarter, hanging from the pushpit
    this.balls = [1, -1].map(side => { const g = new THREE.Group(), Q = new Builder(), r = 0.165; g.position.set(side * 0.99, 1.24, H + 0.02); Q.ball('gloss', '#1553b5', 0, -0.74, r * 0.95, r, 1.04, 22); Q.bar('gloss', '#f0f2f0', [0, -0.74 + r * 0.98, r * 0.95], [0, -0.74 + r * 1.28, r * 0.93], 0.04, 0.03, 12); Q.bar('rope', '#e9e8e0', [0, -0.74 + r * 1.25, r * 0.93], [0, 0, 0], 0.007, 0.007, 6); g.add(Q.mesh()); this.body.add(g); return g; });
  }

  deck(spec) { deckwork(this, spec); } // also sets cabTop

  keel(B) {
    // deep narrow fin, upright trailing edge, torpedo bulb with most of her 380 kg of ballast. She draws 1.80 m
    const foil = (xl, xt, y, th) => { const r = [], n = 9; for (let i = 0; i <= n; i++) { const u = i / n, x = xl + (xt - xl) * u; r.push([th * 2.6 * (xl - xt) * (0.2969 * Math.sqrt(u) - 0.126 * u - 0.3516 * u * u + 0.2843 * u ** 3 - 0.1036 * u ** 4) * 1.92, y, -x]); } for (let i = n; i >= 0; i--) r.push([-r[i][0], y, r[i][2]]); return r; };
    const rows = []; for (let i = 0; i <= 8; i++) { const k = i / 8; rows.push(foil(0.6 - 0.16 * k, 0.07, -0.28 - 1.33 * k, 0.12)); } B.sheet('matte', NAVY, rows, 'ring');
    const bulb = []; for (let i = 0; i <= 22; i++) { const u = i / 22, x = 0.98 - 1.46 * u, r = 0.15 * Math.pow(Math.sin(Math.PI * Math.pow(u, 0.62)), 0.72) + 0.001, q = []; for (let j = 0; j <= 14; j++) { const a = Math.PI * 2 * j / 14; q.push([r * 1.12 * Math.cos(a), -1.665 + r * 0.9 * Math.sin(a), -x]); } bulb.push(q); } B.sheet('matte', NAVY, bulb, 'ring');
  }

  fittings(spec) { hardware(this, spec); }

  rig(spec) {
    const mx = this.mx = 0.7, Q = spec.rig || { k: 1, len: 11.4, rise: 1, boom: 3.9, roach: 0.2, jibE: 2.8, jibK: 1, cloth: 'white' }, foot = this.cabTop(mx), top = sheer(mx) + Q.len, hound = sheer(mx) + 8.9 * Q.k, spar = Q.carbon ? ['gloss', '#1b1e21'] : ['metal', '#dfe3e6']; this.boomY = sheer(mx) + 0.92; const B = new Builder();
    // everything that comes down with the mast hangs in rigG, which turns about the mast foot; inside it, `up` has the boat's own axes again
    this.rigG = new THREE.Group(); this.rigG.position.set(0, foot, -mx); this.body.add(this.rigG); const up = this.rigUp = new THREE.Group(); up.position.set(0, -foot, mx); this.rigG.add(up);
    const mast = []; for (let i = 0; i <= 10; i++) { const k = i / 10, y = foot + (top - foot) * k, w = 0.062 * (1 - 0.35 * S(0.6, 1, k)), r = []; for (let j = 0; j <= 12; j++) { const a = j / 12 * Math.PI * 2; r.push([w * 0.72 * Math.cos(a), y, -mx + w * 1.15 * Math.sin(a)]); } mast.push(r); } B.sheet(...spar, mast, 'ring');
    B.box('metal', ALU, 0, top + 0.02, -mx + 0.06, 0.06, 0.03, 0.26);
    const spY = sheer(mx) + 4.7 * Q.k, cpx = -0.45, W = '#8f979c';
    for (const s of [1, -1]) {
      const tip = [s * 0.84, spY + 0.05, -mx + 0.8], cp = [s * (skin(spec, cpx, 1) + 0.02), sheer(cpx) - 0.02, -cpx]; B.bar('metal', '#d4d8db', [0, spY, -mx], tip, 0.022, 0.015); B.bar('metal', W, cp, tip, 0.0045, 0.0045, 5); B.bar('metal', W, tip, [0, hound, -mx], 0.0045, 0.0045, 5); B.bar('metal', W, [s * (skin(spec, cpx, 1) + 0.02), sheer(cpx) - 0.02, -cpx + 0.05], [0, spY - 0.1, -mx], 0.0045, 0.0045, 5); B.bar('metal', ALU, cp, [cp[0] * 0.985, cp[1] + 0.22, cp[2] - 0.03], 0.012, 0.012, 6);
    }
    B.bar('metal', W, [0, 1.02, -3.8], [0, hound, -mx - 0.04], 0.012, 0.012, 6); if (Q.top) for (const s of [1, -1]) B.bar('metal', W, [0, hound, -mx + 0.05], [s * 0.95, 0.86, 3.6], 0.004, 0.004, 5); /* a square-topped main has no room for a backstay */ else { this.split = new THREE.Vector3(0, 1.9, 3.57); /* where the backstay divides: a small block on the wire, two thin lines to the corners of the stern */ B.bar('metal', W, [0, top, -mx + 0.18], [0, 1.95, 3.57], 0.004, 0.004, 5); for (const s of [1, -1]) B.bar('rope', '#e9ebea', [0, 1.86, 3.57], [s * 0.7, 0.86, 3.77], 0.004, 0.004, 5); B.box('matte', '#1b1e20', 0, 1.9, 3.57, 0.025, 0.09, 0.05); }
    if (Q.kite) { const S = new Builder(); S.bar('gloss', '#1b1e21', [0, 0.9, -3.15], [0, 0.92, -5.55], 0.045, 0.036, 12); S.bar('metal', W, [0, 0.9, -5.5], [0, 0.3, -3.85], 0.005, 0.005, 5); this.body.add(S.mesh()); }
    for (const [y, c] of [[0.03, '#c8372d'], [-0.03, '#3355a8']]) B.bar('rope', c, [y, foot, -mx + 0.09], [y, top - 0.3, -mx + 0.07], 0.004, 0.004, 4);
    up.add(B.mesh()); this.mastTop = new THREE.Vector3(0, top, -mx);
    // wind vane
    this.vane = new THREE.Group(); this.vane.position.set(0, top + 0.12, -mx); const V = new Builder(); V.bar('matte', '#111', [0, 0, -0.22], [0, 0, 0.16], 0.006); for (const s of [1, -1]) { V.bar('matte', '#111', [0, 0, 0], [s * 0.1, 0, 0.2], 0.004); V.box('matte', '#d2232a', s * 0.1, 0.01, 0.21, 0.006, 0.05, 0.06); } V.bar('matte', '#111', [0, -0.12, 0], [0, 0, 0], 0.005); this.vane.add(V.mesh({ cast: false })); up.add(this.vane);
    // boom, swinging about the mast
    this.boom = new THREE.Group(); this.boom.position.set(0, this.boomY, -mx + 0.08); const Bm = new Builder(); const E = this.E = Q.boom;
    Bm.bar(spar[0], Q.carbon ? spar[1] : '#878f95', [0, 0, 0], [0, 0, E + 0.06], 0.052, 0.047, 12); Bm.ball('matte', '#d8dbdb', 0, 0, E + 0.06, 0.05, 1, 12); this.boom.add(Bm.mesh()); up.add(this.boom);
    const F = new Builder(), fl = []; for (let i = 0; i <= 16; i++) { const z = 0.1 + i / 16 * (E - 0.2), r = [], h = 0.17 * Math.sin(Math.PI * (0.18 + 0.75 * i / 16)) + 0.05; for (let j = 0; j <= 10; j++) { const a = Math.PI * j / 10; r.push([0.095 * Math.cos(a) * (1 + 0.16 * Math.sin(i * 2.1 + j)), 0.04 + h * Math.sin(a), z]); } fl.push(r); } F.sheet('matte', '#eceef0', fl, [0, -3, 1.5]); for (let i = 0; i < 5; i++) { const z = 0.4 + i * 0.55; F.bar('rope', '#24478f', [-0.1, 0.08, z], [0.1, 0.08, z], 0.012); F.tube('rope', '#24478f', [[-0.1, 0.0, z], [-0.09, 0.17, z], [0, 0.25, z], [0.09, 0.17, z], [0.1, 0, z]], 0.012, 12, 5); } this.flake = F.mesh(); this.boom.add(this.flake);
    // jib bundle lashed on the foredeck
    const J = new Builder(); J.tube('matte', '#d6cfb9', [[0.12, 1.12, -3.45], [0.24, 1.13, -2.95], [0.36, 1.11, -2.3], [0.3, 1.13, -1.95]], 0.085, 24, 8); for (const z of [-3.2, -2.75, -2.3]) J.tube('rope', '#c33', [[0.1, 1.04, z], [0.18, 1.2, z], [0.4, 1.18, z], [0.42, 1.04, z]], 0.01, 10, 5); this.jibBag = J.mesh(); this.body.add(this.jibBag);
    const cloth = Q.storm && Q.cloth === 'white' ? 'storm' : Q.cloth, main = sailMaterial('main', false, cloth), jib = sailMaterial('jib', false, cloth, Q.kite), J0 = Q.kite ? [5.47, 1.02] : [3.75, 1.06], J1 = [mx + 0.06, Q.kite ? top - 0.2 : hound - 0.15], jk = Q.jibK;
    this.main = new Sail({ kind: 'main', tack: [mx - 0.07, this.boomY + 0.06], P: (Q.len - 1.1) * Q.rise, E: E - 0.05, mat: main, roach: Q.roach, top: Q.top, number: NUMBER[cloth], ink: cloth === 'hell' ? '#fff6d6' : undefined }); up.add(this.main.mesh);
    this.jib = new Sail({ kind: 'jib', tack: J0, head: [J0[0] + (J1[0] - J0[0]) * jk, J0[1] + (J1[1] - J0[1]) * jk], E: Q.jibE, mat: jib, kite: Q.kite, number: Q.kite ? NUMBER[cloth] : null, ink: cloth === 'hell' ? '#fff6d6' : undefined }); up.add(this.jib.mesh);
    // mainsheet tackle: redrawn each frame
    this.sheets = [0, 1].map(() => { const m = new THREE.Mesh(new THREE.CylinderGeometry(0.007, 0.007, 1, 5), std({ color: '#d9c23a', roughness: 0.9 })); this.body.add(m); return m; });
  }

  // Two wings on arms that swing down from the gunwales, like a big foiling racer, and a small one under the rudder
  wings(spec) {
    this.foils = new THREE.Group(); this.body.add(this.foils); this.arms = []; const f = spec.foil; if (!f) return; const hx = spec.beam / 2 - 0.03, hy = 0.62, dx = f.y - hx, dy = -f.d - hy, C = '#17191c';
    const blade = (B, col, x0, x1, y0, chord, th, bend, tipCol) => { const rows = [], n = 14, m = 8; for (let i = 0; i <= n; i++) { const k = i / n, e = Math.abs(k * 2 - 1), c = chord * (1 - 0.55 * e ** 2.4), z0 = 0.16 * e * e, r = [], y = y0 + bend * e * e; for (let j = 0; j <= m; j++) { const u = j / m; r.push([x0 + (x1 - x0) * k, y + th * c * 3.0 * Math.sqrt(u) * (1 - u), z0 + (u - 0.35) * c]); } for (let j = m; j >= 0; j--) { const u = j / m; r.push([x0 + (x1 - x0) * k, y - th * c * 1.6 * Math.sqrt(u) * (1 - u), z0 + (u - 0.35) * c]); } rows.push(r); } B.sheet('gloss', col, rows, 'ring'); if (tipCol) { B.sheet('gloss', tipCol, rows.slice(0, 3).map(r => r.map(p => [p[0], p[1] + (p[1] - y0) * 0.02, p[2]])), 'ring'); B.sheet('gloss', tipCol, rows.slice(-3), 'ring'); } };
    for (const s of [1, -1]) {
      const g = new THREE.Group(), B = new Builder(); g.position.set(s * hx, hy, -0.15); const path = new THREE.CubicBezierCurve3(new THREE.Vector3(0, 0, 0), new THREE.Vector3(s * dx * 0.95, 0.12, 0), new THREE.Vector3(s * dx * 1.12, dy * 0.45, 0), new THREE.Vector3(s * dx, dy, 0)), rows = [];
      for (let i = 0; i <= 18; i++) { const u = i / 18, p = path.getPoint(u), t = path.getTangent(u), c = 0.36 - 0.1 * u, th = 0.042 - 0.012 * u, r = []; for (let j = 0; j <= 14; j++) { const a = j / 14 * Math.PI * 2, w = Math.sin(a) * th; r.push([p.x - t.y * w, p.y + t.x * w, c * 0.5 * Math.cos(a)]); } rows.push(r); } B.sheet('gloss', C, rows, 'ring');
      blade(B, BLUE, s * dx - f.span / 2, s * dx + f.span / 2, dy, f.S / f.span / 2 * 0.9 + 0.12, 0.05, 0.1, '#f28a1d'); B.ball('gloss', C, s * dx, dy, 0, 0.075, 1, 12); B.bar('metal', ALU, [-s * 0.1, 0, -0.2], [-s * 0.1, 0, 0.2], 0.05, 0.05, 12); g.add(B.mesh()); g.userData.side = s; this.arms.push(g); this.foils.add(g);
    }
    const R = new Builder(); blade(R, BLUE, -0.55, 0.55, -1.22, 0.24, 0.05, 0.03); const t = R.mesh(); t.position.z = H + 0.2; this.foils.add(t);
  }

  steering(spec) {
    // rudder hung on the transom, with the big curved white tiller
    this.rudder = new THREE.Group(); this.rudder.position.set(0, 0, H + 0.05); const R = new Builder(); const sec = (y, c, th) => { const r = [], n = 8; for (let i = 0; i <= n; i++) { const u = i / n; r.push([th * Math.sqrt(Math.max(0, u)) * (1 - u) * 2.6 + 0.004, y, -0.03 + c * u]); } for (let i = n; i >= 0; i--) r.push([-r[i][0], y, r[i][2]]); return r; };
    R.sheet('gloss', BLUE, [[0.72, 0.2], [0.4, 0.26], [0.03, 0.33]].map(([y, c]) => sec(y, c, 0.03)), 'ring'); R.sheet('matte', NAVY, [[0.03, 0.33], [-0.4, 0.34], [-1.0, 0.29], [-1.25, 0.2]].map(([y, c]) => sec(y, c, 0.03)), 'ring'); R.box('gloss', BLUE, 0, 0.62, 0.07, 0.085, 0.22, 0.22);
    for (const y of [0.12, 0.42]) R.box('metal', ALU, 0, y, -0.03, 0.07, 0.035, 0.08);
    const path = new THREE.CubicBezierCurve3(new THREE.Vector3(0, 0.6, 0.06), new THREE.Vector3(0, 1.02, 0.02), new THREE.Vector3(0, 1.2, -0.8), new THREE.Vector3(0, 1.17, -1.75)), rows = []; for (let i = 0; i <= 18; i++) { const u = i / 18, p = path.getPoint(u), t = path.getTangent(u), nx = -t.z, ny = t.y, w = 0.034 - 0.012 * u, h = 0.062 - 0.03 * u; const up = new THREE.Vector3(0, nx, ny).normalize(); const r = []; for (let j = 0; j <= 10; j++) { const a = j / 10 * Math.PI * 2; r.push([w * Math.cos(a), p.y + up.y * h * Math.sin(a), p.z + up.z * h * Math.sin(a)]); } rows.push(r); } R.sheet('gloss', WHITE, rows, 'ring');
    for (const u of [0.52, 0.64]) { const p = path.getPoint(u); R.box('matte', '#16181a', 0, p.y, p.z, 0.066, 0.105, 0.07, 0, -0.25); } R.ball('matte', '#1a1c1e', 0, 1.2, -1.68, 0.026); this.rudder.add(R.mesh()); this.body.add(this.rudder); this.tillerTip = new THREE.Vector3(0, 1.21, -1.68);
    extension(this); // to wherever the helmsman sits
    outboard(this);
  }

  // Put the helmsman's hand on the extension. Returns nothing; call after people have been posed.
  steerHand(p, side) {
    this.rudder.updateWorldMatrix(true, false); const tip = this.body.worldToLocal(this.rudder.localToWorld(this.tillerTip.clone())), ch = this.body.worldToLocal(p.j.chest.localToWorld(new THREE.Vector3(side === 'L' ? -0.2 : 0.2, -0.02, -0.3)));
    const d = ch.sub(tip), l = Math.min(0.92, Math.max(0.3, d.length())); d.normalize(); const hand = tip.clone().addScaledVector(d, l); p.reach(side, hand); this.setExt(tip, d, l);
  }
  restExt() { this.rudder.updateWorldMatrix(true, false); const tip = this.body.worldToLocal(this.rudder.localToWorld(this.tillerTip.clone())); this.setExt(tip, new THREE.Vector3(0.12, -0.1, 1).normalize(), 0.85); } // nobody holds it: it lies along the tiller
  // l: from the tiller to the bar of the loop, where the hand is. The tube slides in and out, the loop keeps its size and leans over, so that whoever steers sees into it
  setExt(tip, d, l) { const { pole, loop } = this.ext.userData, z = new THREE.Vector3().crossVectors(d, new THREE.Vector3(0, 1, 0)).normalize(), x = new THREE.Vector3().crossVectors(d, z); x.multiplyScalar(0.55).addScaledVector(z, 0.835).normalize(); z.crossVectors(x, d); this.ext.position.copy(tip); this.ext.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(x, d, z)); pole.scale.y = l - loop.userData.reach; loop.position.y = l - loop.userData.reach; }

  spots(spec) { // where people can be: [x, y, z, facing, seat]
    const dk = x => sheer(x) + 0.02;
    this.spot = {
      helmS: [0.8, dk(-2.0), 2.05, -1.05, 'sit'], helmP: [-0.8, dk(-2.0), 2.05, 1.05, 'sit'],
      sideS: [0.8, dk(-1.5), 1.3, -1.35, 'sit'], sideP: [-0.8, dk(-1.5), 1.3, 1.35, 'sit'], sideS2: [0.98, dk(-0.6), 0.75, -0.25, 'kneesUp'], sideP2: [-0.98, dk(-0.6), 0.75, 0.25, 'kneesUp'],
      cabS: [0.34, this.cabTop(-0.7), 0.62, 0.1, 'kneesUp'], cabP: [-0.34, this.cabTop(-0.7), 0.62, -0.1, 'kneesUp'], fore: [0, dk(2.3) + 0.03, -2.2, 0, 'kneesUp'],
      bowS: [0.34, dk(2.9) + 0.02, -2.7, 0.5, 'stand'], bowP: [-0.34, dk(2.9) + 0.02, -2.7, -0.5, 'stand'], midS: [1.04, dk(-0.1), 0.0, 1.57, 'stand'], midP: [-1.04, dk(-0.1), 0.0, -1.57, 'stand'], sternS: [0.86, dk(-3.1), 3.1, 1.9, 'stand'], sternP: [-0.86, dk(-3.1), 3.1, -1.9, 'stand'], stem: [0.1, dk(3.15) + 0.02, -3.0, 0, 'stand'],
    };
  }

  update(sim, dt, time) {
    const s = sim.s, side = s.side; this.rudder.rotation.y = -s.rudder * -1; this.ob.rotation.y = (s.ob || 0); this.prop.rotation.z += s.gear * s.rpm / 60 / 2.08 * 6.28 * dt; const up = !this.low && (s.gear === 0 && !sim.engineOk || (s.main > 0.5 && s.gear === 0 && sim.sog > 1)); /* low: somebody has a hand on it */ this._t = (this._t || 0) + ((up ? 1 : 0) - (this._t || 0)) * Math.min(1, dt * 1.2); this.ob.rotation.x = -this._t * 1.05;
    this.vane.rotation.y = -s.awa; if (this.balls) for (const g of this.balls) { g.rotation.z = -this.body.rotation.z * 0.9; g.rotation.x = Math.max(-0.02, -this.body.rotation.x) + 0.02 * Math.sin(time * 1.3 + g.position.x); }
    for (const g of this.arms) { const k = s.wings || 0; g.rotation.z = g.userData.side * 2.55 * (1 - k * k * (3 - 2 * k)); }
    const st = s.main < 0.03; this.boom.rotation.y = (st ? 0 : s.boom / 57.2958) * -1; this.flake.visible = s.main < 0.55; this.flake.scale.y = Math.max(0.2, 1 - s.main * 1.4); this.jibBag.visible = s.jib < 0.3;
    this.main.update(s.main, st ? 0 : s.boom, s.mainAoa || 0, side, s.aws || 0, time); this.jib.update(s.jib, s.clew, s.jibAoa || 0, side, s.aws || 0, time);
    this.trim.update(sim, dt, time);
    const a = this.boom.rotation.y, E = this.E - 0.55; const top = new THREE.Vector3(Math.sin(a) * E, this.boomY - 0.05, -this.mx + 0.08 + Math.cos(a) * E); this.sheets.forEach((m, i) => { const b = new THREE.Vector3((i ? 0.12 : -0.12), SOLE + 0.06, 3.05), d = top.clone().sub(b), l = d.length(); m.position.copy(b).addScaledVector(d, 0.5); m.scale.set(1, l, 1); m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize()); });
  }
}
