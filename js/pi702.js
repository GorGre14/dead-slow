// PI-702, proportions estimated by eye. Local axes: x starboard, y up from the waterline, z aft (bow at -z).
import * as THREE from 'three';
import { Builder, sheetGeo, canvasTex, std, mats } from './kit.js';
import { halfBreadth } from './boats.js';
import { Sail, sailMaterial } from './sails.js';

const S = (a, b, v) => { v = Math.min(1, Math.max(0, (v - a) / (b - a))); return v * v * (3 - 2 * v); };
const NUMBER = { hell: 'HELL\nYEAH', pirate: null, balls: null }; // what is written on the main instead of her sail number
const L = 8, H = L / 2, BLUE = '#0b7fcb', WHITE = '#f4f6f6', NAVY = '#131d33', STEEL = '#c9ced2', ALU = '#b9bfc4';
const CAB0 = -1.28, CAB1 = 1.85, CW = 0.66, SOLE = 0.24;

export const sheer = x => 0.82 + 0.2 * Math.pow((x + H) / L, 1.25);
function bottom(x) { // canoe body, rising to a rounded stern above the water
  const t = (x + H) / L; let y = -0.33 * (1 - Math.pow(Math.abs((t - 0.5) / 0.52), 2.4)) - 0.02;
  if (t > 0.9) y = Math.max(y, -0.33 * (1 - Math.pow(0.4 / 0.52, 2.4)) - 0.02 + (t - 0.9) * -0.4);
  if (x < -3.3) { const k = Math.min(1, (-3.3 - x) / 0.7); y = y * (1 - k) + (-0.05 + 0.4 * (1 - Math.sqrt(1 - k * k * 0.999))) * k; }
  return y;
}
// half breadth of the hull skin at station x and height fraction k (0 keel, 1 sheer)
export function skin(spec, x, k) {
  const t = Math.min(1, (x + H) / L); let b = halfBreadth(spec, t) * spec.beam / 2; if (x < -3.85) b -= 0.16 * (1 - Math.sqrt(Math.max(0, 1 - ((-3.85 - x) / 0.15) ** 2)));
  const w = S(0.5, 1, t) * 0.92, U = Math.pow(1 - Math.pow(1 - k, 3), 1 / 2.5), Vv = Math.pow(k, 0.72); return Math.max(0.012, b * (U * (1 - w) + Vv * w)) * (1 - 0.018 * S(0.93, 1, k));
}
const hullAt = (spec, x, y, side, out = 0) => { const y0 = bottom(x), k = (y - y0) / (sheer(x) - y0); return [side * (skin(spec, x, k) + out), y, -x]; };

export class PI702 {
  constructor(spec) {
    this.spec = spec; const g = this.group = new THREE.Group(), B = new Builder();
    this.body = new THREE.Group(); g.add(this.body);
    this.hull(spec); this.deck(B, spec); this.keel(B); this.fittings(B, spec); this.body.add(B.mesh());
    this.rig(spec); this.wings(spec); this.steering(spec); this.deckY = x => sheer(x) + 0.02;
    this.spots(spec);
  }

  hull(spec) {
    const xs = []; for (let i = 0; i <= 44; i++) { const k = i / 44; xs.push(H - 0.001 - (L - 0.002) * (k < 0.12 ? k * 0.6 : k > 0.9 ? 0.888 + (k - 0.9) * 1.12 : 0.072 + (k - 0.12) * 1.0462)); }
    const nq = 20; this.xs = xs;
    const map = canvasTex(2048, 512, (c, W, Hh) => {
      const px = x => (x + 4.05) / 8.1 * W, py = y => (1.15 - y) / 1.65 * Hh; const g = c.createLinearGradient(0, py(1), 0, py(0)); g.addColorStop(0, '#0d86d4'); g.addColorStop(1, '#0a74bd'); c.fillStyle = g; c.fillRect(0, 0, W, Hh);
      const band = (a, b, col) => { c.fillStyle = col; c.beginPath(); for (let i = 0; i <= 80; i++) { const x = -4.05 + 8.1 * i / 80; c.lineTo(px(x), py(sheer(x) - a)); } for (let i = 80; i >= 0; i--) { const x = -4.05 + 8.1 * i / 80; c.lineTo(px(x), py(sheer(x) - b)); } c.fill(); };
      band(-0.2, 0.028, WHITE); band(0.082, 0.148, '#fbfcfc');
      c.fillStyle = '#e9e0b9'; c.fillRect(0, py(0.045), W, py(0.02) - py(0.045)); c.fillStyle = NAVY; c.fillRect(0, py(0.02), W, Hh);
      // sailed-in patina, no showroom hull
      c.globalAlpha = 0.05; for (let i = 0; i < 260; i++) { c.fillStyle = Math.random() < 0.6 ? '#ffffff' : '#003a70'; const x = Math.random() * W, y = py(0.55 * Math.random() + 0.06); c.fillRect(x, y, 20 + Math.random() * 130, 1 + Math.random() * 3); } c.globalAlpha = 1;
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
    B.box('gloss', WHITE, 0, TOP, (3.55 + H) / 2, CW * 2, 0.03, H - 3.55); B.box('gloss', '#e6eaea', 0, (TOP + SOLE) / 2, 3.55, CW * 2, TOP - SOLE, 0.02); B.box('matte', '#d5d8d3', 0, TOP + 0.017, (3.6 + H) / 2, CW * 2 - 0.12, 0.006, H - 3.72);
    // varnished outboard pad between two aluminium rails, port side
    B.box('matte', '#5b3420', -0.72, 0.62, H + 0.03, 0.26, 0.3, 0.045); for (const e of [-0.15, 0.15]) B.box('metal', ALU, -0.72 + e, 0.62, H + 0.03, 0.035, 0.36, 0.06);
    this.body.add(B.mesh());
    // registration on both bows, laid onto the curved skin
    const reg = canvasTex(1024, 256, (c, W, Hh) => { c.clearRect(0, 0, W, Hh); c.fillStyle = '#ffffff'; c.font = `600 ${Hh * 1.06}px "Barlow Condensed", "Arial Narrow", "Helvetica Neue", sans-serif`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.save(); c.translate(W / 2, Hh * 0.54); const w = c.measureText('PI-702').width; c.scale(W * 0.97 / w, 1); c.fillText('PI-702', 0, 0); c.restore(); });
    const rm = std({ map: reg, transparent: true, roughness: 0.35, polygonOffset: true, polygonOffsetFactor: -4 });
    for (const side of [1, -1]) { const rows = []; for (let i = 0; i <= 10; i++) { const r = [], xx = side > 0 ? 3.02 + i * 0.068 : 3.7 - i * 0.068; for (let j = 0; j <= 4; j++) r.push(hullAt(spec, xx, 0.62 + j * 0.045 + (xx - 3.3) * 0.02, side, 0.004)); rows.push(r); } const m = new THREE.Mesh(sheetGeo(rows, [0, 0.6, -3], (p, i, j) => [i / 10, j / 4]), rm); this.body.add(m); }
    // her name: large on the transom either side of the rudder, small on both quarters, home port below it
    const F = '"Barlow Condensed", "Arial Narrow", "Helvetica Neue", sans-serif', word = (t, w, h, weight = 700) => { const q = canvasTex(w, h, (c, W, Hh) => { c.clearRect(0, 0, W, Hh); c.fillStyle = '#fbfcfc'; c.font = `${weight} ${Hh * 1.12}px ${F}`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.save(); c.translate(W / 2, Hh * 0.55); c.scale(Math.min(1.25, W * 0.97 / c.measureText(t).width), 1); c.fillText(t, 0, 0); c.restore(); }); return std({ map: q, transparent: true, roughness: 0.35, polygonOffset: true, polygonOffsetFactor: -4 }); };
    for (const [t, x, y, w, h] of [['BLUE', -0.33, 0.345, 0.42, 0.17], ['BALLS', 0.36, 0.345, 0.5, 0.17], ['IZOLA', 0.36, 0.195, 0.26, 0.075]]) { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), word(t, 512, Math.round(512 * h / w), t === 'IZOLA' ? 600 : 700)); m.position.set(x, y, H + 0.0045); this.body.add(m); }
    const nm = word('BLUE BALLS', 1024, 128, 600); for (const side of [1, -1]) { const rows = []; for (let i = 0; i <= 10; i++) { const r = [], xx = side > 0 ? -3.62 + i * 0.082 : -2.8 - i * 0.082; for (let j = 0; j <= 3; j++) r.push(hullAt(spec, xx, 0.52 + j * 0.036, side, 0.004)); rows.push(r); } this.body.add(new THREE.Mesh(sheetGeo(rows, [0, 0.6, 3], (p, i, j) => [i / 10, j / 3]), nm)); }
    // the two round blue fenders the name is about, one off each quarter, hanging from the pushpit
    this.balls = [1, -1].map(side => { const g = new THREE.Group(), Q = new Builder(), r = 0.165; g.position.set(side * 0.99, 1.24, H + 0.02); Q.ball('gloss', '#1553b5', 0, -0.74, r * 0.95, r, 1.04, 22); Q.bar('gloss', '#f0f2f0', [0, -0.74 + r * 0.98, r * 0.95], [0, -0.74 + r * 1.28, r * 0.93], 0.04, 0.03, 12); Q.bar('rope', '#e9e8e0', [0, -0.74 + r * 1.25, r * 0.93], [0, 0, 0], 0.007, 0.007, 6); g.add(Q.mesh()); this.body.add(g); return g; });
  }

  deck(B, spec) {
    const cam = (y, b) => 0.045 * (1 - (y / b) ** 2), D = '#eef0ee';
    const fx = this.xs.filter(x => x > CAB0 + 0.05); fx.push(CAB0);
    B.sheet('matte', D, fx.map(x => { const b = skin(spec, x, 1), r = []; for (let j = -8; j <= 8; j++) { const y = b * j / 8; r.push([y, sheer(x) + cam(y, b) - 0.002, -x]); } return r; }), [0, -9, 0]);
    const ax = [CAB0, ...this.xs.filter(x => x < CAB0 - 0.05)];
    for (const s of [1, -1]) {
      B.sheet('matte', D, ax.map(x => { const b = skin(spec, x, 1), r = []; for (let j = 0; j <= 4; j++) { const y = CW + (b - CW) * j / 4; r.push([s * y, sheer(x) + 0.02 * (1 - j / 4), -x]); } return r; }), [0, -9, 0]);
      B.quad('gloss', WHITE, [s * CW, SOLE, -CAB0], [s * CW, SOLE, 3.56], [s * CW, sheer(-3.56) + 0.02, 3.56], [s * CW, sheer(CAB0) + 0.02, -CAB0], [s * 9, 0.5, 1]); B.quad('gloss', WHITE, [s * CW, 0.5, 3.56], [s * CW, 0.5, H], [s * CW, sheer(-H) + 0.02, H], [s * CW, sheer(-3.56) + 0.02, 3.56], [s * 9, 0.5, 3.8]);
      B.box('matte', '#d9dcd8', s * (CW + 0.18), sheer(-2.2) + 0.028, 2.3, 0.26, 0.012, 1.9); // non-slip
      // cockpit bench
      B.box('gloss', WHITE, s * (CW - 0.15), SOLE + 0.13, 2.0, 0.3, 0.26, 1.4);
    }
    B.box('matte', '#d5d8d3', 0, SOLE - 0.01, (3.56 - CAB0) / 2, CW * 2, 0.02, 3.56 + CAB0);
    B.box('gloss', WHITE, 0, (SOLE + 0.84) / 2, -CAB0 - 0.01, CW * 2, 0.62, 0.02);
    B.box('metal', '#8e969b', 0, SOLE + 0.03, 3.05, CW * 2 - 0.05, 0.04, 0.07); // traveller
    // coachroof: steep aft face, long low nose, blue, with an amber window each side
    const cy = x => { const k = (x - CAB0) / (CAB1 - CAB0); return 0.43 * Math.pow(S(0, 0.07, k) * 0.35 + 0.65 * Math.min(1, k / 0.02), 1) * Math.pow(1 - Math.pow(Math.max(0, k), 2.3), 0.8); };
    const cw = x => { const k = (x - CAB0) / (CAB1 - CAB0); return 0.86 * Math.pow(1 - Math.pow(Math.max(0, k), 2.6) * 0.92, 0.75); };
    this.cabTop = x => sheer(x) + 0.04 + cy(x); const rows = [];
    const cp = (x, a) => { const w = cw(x), h = cy(x), c = Math.cos(a), s = Math.sin(a); return [w * Math.sign(c) * Math.pow(Math.abs(c), 0.62), sheer(x) + 0.012 + h * Math.pow(Math.max(0, s), 0.6), -x]; };
    for (let i = 0; i <= 26; i++) { const x = CAB0 + (CAB1 - CAB0) * Math.pow(i / 26, 1.15), r = []; for (let j = 0; j <= 22; j++) r.push(cp(x, Math.PI * j / 22)); rows.push(r); }
    B.sheet('gloss', BLUE, rows, [0, -3, 0]);
    const face = rows[0]; for (let j = 0; j < 22; j++) B.quad('gloss', BLUE, face[j], [face[j][0], sheer(CAB0), -CAB0], [face[j + 1][0], sheer(CAB0), -CAB0], face[j + 1], [0, 0.9, -9]);
    B.box('matte', '#15181a', 0, 0.98, -CAB0 + 0.008, 0.56, 0.5, 0.02); B.box('gloss', '#0a6db0', 0, this.cabTop(-0.9) + 0.012, 0.85, 0.66, 0.035, 0.75);
    for (const s of [1, -1]) { const r = []; for (let i = 0; i <= 8; i++) { const x = -0.94 + 0.8 * i / 8, q = []; for (const a of [0.1, 0.22, 0.36]) { const p = cp(x, s > 0 ? a : Math.PI - a); q.push([p[0] + s * 0.006, p[1] + 0.004, p[2]]); } r.push(q); } B.sheet('gloss', '#a9824a', r, [0, 0.9, 0.5]); }
    B.tube('rope', '#e0c22e', [cp(-1.0, 0.03), cp(-0.4, 0.2), cp(0.1, 0.55), cp(0.45, 1.05), [0.14, this.cabTop(0.62) + 0.05, -0.62]].map(p => [p[0] + 0.012, p[1] + 0.018, p[2]]), 0.011, 26); // the yellow line over the cabin
    B.tube('rope', '#8d2a2a', [[-0.8, sheer(-1.4) + 0.05, 1.5], [-0.9, 1.0, 0.4], [-0.95, 1.02, -0.8], [-0.6, 1.06, -2.4]], 0.01, 26);
    B.tube('rope', '#3a4d8f', [[0.12, this.cabTop(0.5) + 0.02, -0.5], [0.3, this.cabTop(-0.1) + 0.0, 0.1], [0.28, this.cabTop(-0.6) + 0.04, 0.6]], 0.009, 14); B.tube('rope', '#c9ccd0', [[-0.12, this.cabTop(0.5) + 0.02, -0.5], [-0.26, this.cabTop(-0.1) + 0.0, 0.1], [-0.3, this.cabTop(-0.6) + 0.04, 0.6]], 0.009, 14);
  }

  keel(B) {
    // deep narrow fin, upright trailing edge, torpedo bulb
    const foil = (xl, xt, y, th) => { const r = [], n = 9; for (let i = 0; i <= n; i++) { const u = i / n, x = xl + (xt - xl) * u; r.push([th * 2.6 * (xl - xt) * (0.2969 * Math.sqrt(u) - 0.126 * u - 0.3516 * u * u + 0.2843 * u ** 3 - 0.1036 * u ** 4) * 1.92, y, -x]); } for (let i = n; i >= 0; i--) r.push([-r[i][0], y, r[i][2]]); return r; };
    const rows = []; for (let i = 0; i <= 8; i++) { const k = i / 8; rows.push(foil(0.6 - 0.16 * k, 0.07, -0.28 - 1.46 * k, 0.12)); } B.sheet('matte', NAVY, rows, 'ring');
    const bulb = []; for (let i = 0; i <= 22; i++) { const u = i / 22, x = 0.98 - 1.46 * u, r = 0.15 * Math.pow(Math.sin(Math.PI * Math.pow(u, 0.62)), 0.72) + 0.001, q = []; for (let j = 0; j <= 14; j++) { const a = Math.PI * 2 * j / 14; q.push([r * 1.12 * Math.cos(a), -1.78 + r * 0.9 * Math.sin(a), -x]); } bulb.push(q); } B.sheet('matte', NAVY, bulb, 'ring');
  }

  fittings(B, spec) {
    const dy = x => sheer(x) + 0.02, ed = x => skin(spec, x, 1) - 0.05;
    for (const s of [1, -1]) {
      // split pulpit: one hoop each side of the stem
      B.tube('metal', STEEL, [[s * (ed(3.3)), dy(3.3), -3.3], [s * (ed(3.3) - 0.01), 1.42, -3.26], [s * (ed(3.0)), 1.56, -2.98], [s * (ed(2.7) + 0.02), 1.36, -2.66], [s * ed(2.55), dy(2.55), -2.55]], 0.0135, 30);
      B.tube('metal', STEEL, [[s * ed(-3.28), dy(-3.28), 3.28], [s * ed(-3.3), 1.2, 3.33], [s * ed(-3.5), 1.4, 3.55], [s * (ed(-3.75) - 0.02), 1.3, 3.78], [s * (ed(-3.86) - 0.05), dy(-3.86), 3.9]], 0.0135, 30);
      const posts = [-1.97, 0.55, 1.75]; for (const x of posts) { B.bar('metal', STEEL, [s * ed(x), dy(x), -x], [s * (ed(x) + 0.03), dy(x) + 0.56, -x], 0.0115); B.box('metal', ALU, s * ed(x), dy(x) + 0.008, -x, 0.05, 0.016, 0.05); }
      const wire = [[s * ed(-3.33), 1.32, 3.36], ...posts.map(x => [s * (ed(x) + 0.03), dy(x) + 0.55, -x]), [s * (ed(2.72) + 0.02), 1.42, -2.7]]; for (let i = 0; i < wire.length - 1; i++) B.bar('metal', STEEL, wire[i], wire[i + 1], 0.0035, 0.0035, 4);
      // white lacing between toe rail and guard wire, forward
      const lace = []; for (let i = 0; i <= 14; i++) { const x = 0.62 + i * 0.138, k = i % 2; lace.push([s * (ed(x) + (k ? 0.025 : 0.02)), k ? dy(x) + 0.53 : dy(x) + 0.01, -x]); } for (let i = 0; i < 14; i++) B.bar('rope', '#f1f1ec', lace[i], lace[i + 1], 0.0032, 0.0032, 4);
      B.disc('gloss', WHITE, [s * (ed(1.75) + 0.01), dy(1.75) + 0.55, -1.75], [s * (ed(1.75) + 0.045), dy(1.75) + 0.55, -1.75], 0.045);
      // bolted chainplate outside the hull
      const cx = -0.45, hb = skin(spec, cx, 0.9); B.box('metal', '#aeb4b8', s * (hb + 0.012), sheer(cx) - 0.1, -cx, 0.012, 0.2, 0.12); for (const [a, b] of [[-0.03, 0.05], [0.03, 0.05], [-0.03, -0.05], [0.03, -0.05]]) B.ball('metal', '#777d81', s * (hb + 0.02), sheer(cx) - 0.1 + b, -cx + a, 0.009);
      // winches, cleats, clutch bank
      const winch = (x, y, z, r) => { B.bar('metal', '#6d757a', [x, y, z], [x, y + 0.05, z], r * 1.15, r * 1.0, 14); B.bar('metal', '#cfd4d7', [x, y + 0.05, z], [x, y + 0.13, z], r * 0.8, r, 14); B.bar('metal', '#3a3f43', [x, y + 0.13, z], [x, y + 0.14, z], r * 0.5, r * 0.5, 10); };
      winch(s * 0.86, dy(-1.6), 1.62, 0.062); winch(s * 0.42, this.cabTop(-0.95), 0.98, 0.055); B.box('matte', '#1b1e20', s * 0.3, this.cabTop(-0.6) + 0.03, 0.6, 0.18, 0.05, 0.16);
      for (const t of [0.93, 0.52, 0.05]) { const x = (t - 0.5) * L, y = ed(x) - 0.06; B.box('metal', ALU, s * y, dy(x) + 0.035, -x, 0.025, 0.018, 0.2); for (const e of [-0.04, 0.04]) B.box('metal', ALU, s * y, dy(x) + 0.014, -x + e, 0.02, 0.03, 0.02); }
    }
    // stem: white bow plate, black round fitting, a lashing down the stem
    B.box('gloss', WHITE, 0, 1.03, -3.93, 0.1, 0.05, 0.2); B.ball('matte', '#121416', 0, 0.84, -4.05, 0.085, 1.05, 14); B.bar('matte', '#2a2d30', [0, 0.84, -4.0], [0, 0.84, -4.09], 0.062, 0.062, 14); B.tube('rope', '#8f969b', [[0.03, 0.8, -4.05], [0.08, 0.6, -4.01], [0.05, 0.35, -4.0], [0.02, 0.1, -3.99]], 0.007, 14);
    B.box('metal', ALU, 0, 1.45, -0.7, 0.2, 0.03, 0.22);
  }

  rig(spec) {
    const mx = this.mx = 0.7, Q = spec.rig || { k: 1, len: 10.6, rise: 1, boom: 3.35, roach: 0.17, jibE: 3.05, jibK: 1, cloth: 'white' }, foot = this.cabTop(mx), top = sheer(mx) + Q.len, hound = sheer(mx) + 8.9 * Q.k, spar = Q.carbon ? ['gloss', '#1b1e21'] : ['metal', '#dfe3e6']; this.boomY = sheer(mx) + 0.92; const B = new Builder();
    // everything that comes down with the mast hangs in rigG, which turns about the mast foot; inside it, `up` has the boat's own axes again
    this.rigG = new THREE.Group(); this.rigG.position.set(0, foot, -mx); this.body.add(this.rigG); const up = this.rigUp = new THREE.Group(); up.position.set(0, -foot, mx); this.rigG.add(up);
    const mast = []; for (let i = 0; i <= 10; i++) { const k = i / 10, y = foot + (top - foot) * k, w = 0.062 * (1 - 0.35 * S(0.6, 1, k)), r = []; for (let j = 0; j <= 12; j++) { const a = j / 12 * Math.PI * 2; r.push([w * 0.72 * Math.cos(a), y, -mx + w * 1.15 * Math.sin(a)]); } mast.push(r); } B.sheet(...spar, mast, 'ring');
    B.box('metal', ALU, 0, top + 0.02, -mx + 0.06, 0.06, 0.03, 0.26);
    const spY = sheer(mx) + 4.7 * Q.k, cpx = -0.45, W = '#8f979c';
    for (const s of [1, -1]) {
      const tip = [s * 0.84, spY + 0.05, -mx + 0.8], cp = [s * (skin(spec, cpx, 1) + 0.02), sheer(cpx) - 0.02, -cpx]; B.bar('metal', '#d4d8db', [0, spY, -mx], tip, 0.022, 0.015); B.bar('metal', W, cp, tip, 0.0045, 0.0045, 5); B.bar('metal', W, tip, [0, hound, -mx], 0.0045, 0.0045, 5); B.bar('metal', W, [s * (skin(spec, cpx, 1) + 0.02), sheer(cpx) - 0.02, -cpx + 0.05], [0, spY - 0.1, -mx], 0.0045, 0.0045, 5); B.bar('metal', ALU, cp, [cp[0] * 0.985, cp[1] + 0.22, cp[2] - 0.03], 0.012, 0.012, 6);
    }
    B.bar('metal', W, [0, 1.02, -3.95], [0, hound, -mx - 0.04], 0.012, 0.012, 6); if (Q.top) for (const s of [1, -1]) B.bar('metal', W, [0, hound, -mx + 0.05], [s * 0.95, 0.86, 3.75], 0.004, 0.004, 5); /* a square-topped main has no room for a backstay */ else { this.split = new THREE.Vector3(0, 1.9, 3.72); /* where the backstay divides: a small block on the wire, two thin lines to the corners of the stern */ B.bar('metal', W, [0, top, -mx + 0.18], [0, 1.95, 3.72], 0.004, 0.004, 5); for (const s of [1, -1]) B.bar('rope', '#e9ebea', [0, 1.86, 3.72], [s * 0.7, 0.86, 3.92], 0.004, 0.004, 5); B.box('matte', '#1b1e20', 0, 1.9, 3.72, 0.025, 0.09, 0.05); }
    if (Q.kite) { const S = new Builder(); S.bar('gloss', '#1b1e21', [0, 0.9, -3.3], [0, 0.92, -5.7], 0.045, 0.036, 12); S.bar('metal', W, [0, 0.9, -5.65], [0, 0.3, -4.0], 0.005, 0.005, 5); this.body.add(S.mesh()); }
    for (const [y, c] of [[0.03, '#c8372d'], [-0.03, '#3355a8']]) B.bar('rope', c, [y, foot, -mx + 0.09], [y, top - 0.3, -mx + 0.07], 0.004, 0.004, 4);
    up.add(B.mesh()); this.mastTop = new THREE.Vector3(0, top, -mx);
    // wind vane
    this.vane = new THREE.Group(); this.vane.position.set(0, top + 0.12, -mx); const V = new Builder(); V.bar('matte', '#111', [0, 0, -0.22], [0, 0, 0.16], 0.006); for (const s of [1, -1]) { V.bar('matte', '#111', [0, 0, 0], [s * 0.1, 0, 0.2], 0.004); V.box('matte', '#d2232a', s * 0.1, 0.01, 0.21, 0.006, 0.05, 0.06); } V.bar('matte', '#111', [0, -0.12, 0], [0, 0, 0], 0.005); this.vane.add(V.mesh({ cast: false })); up.add(this.vane);
    // boom, swinging about the mast
    this.boom = new THREE.Group(); this.boom.position.set(0, this.boomY, -mx + 0.08); const Bm = new Builder(); const E = this.E = Q.boom;
    Bm.bar(spar[0], Q.carbon ? spar[1] : '#878f95', [0, 0, 0], [0, 0, E + 0.06], 0.052, 0.047, 12); Bm.ball('matte', '#d8dbdb', 0, 0, E + 0.06, 0.05, 1, 12); this.boom.add(Bm.mesh()); up.add(this.boom);
    const F = new Builder(), fl = []; for (let i = 0; i <= 16; i++) { const z = 0.1 + i / 16 * (E - 0.2), r = [], h = 0.17 * Math.sin(Math.PI * (0.18 + 0.75 * i / 16)) + 0.05; for (let j = 0; j <= 10; j++) { const a = Math.PI * j / 10; r.push([0.095 * Math.cos(a) * (1 + 0.16 * Math.sin(i * 2.1 + j)), 0.04 + h * Math.sin(a), z]); } fl.push(r); } F.sheet('matte', '#eceef0', fl, [0, -3, 1.5]); for (let i = 0; i < 5; i++) { const z = 0.4 + i * 0.55; F.bar('rope', '#24478f', [-0.1, 0.08, z], [0.1, 0.08, z], 0.012); F.tube('rope', '#24478f', [[-0.1, 0.0, z], [-0.09, 0.17, z], [0, 0.25, z], [0.09, 0.17, z], [0.1, 0, z]], 0.012, 12, 5); } this.flake = F.mesh(); this.boom.add(this.flake);
    // jib bundle lashed on the foredeck
    const J = new Builder(); J.tube('matte', '#d6cfb9', [[0.12, 1.12, -3.6], [0.24, 1.13, -3.0], [0.36, 1.11, -2.3], [0.3, 1.13, -1.95]], 0.085, 24, 8); for (const z of [-3.3, -2.8, -2.3]) J.tube('rope', '#c33', [[0.1, 1.04, z], [0.18, 1.2, z], [0.4, 1.18, z], [0.42, 1.04, z]], 0.01, 10, 5); this.jibBag = J.mesh(); this.body.add(this.jibBag);
    const cloth = Q.storm && Q.cloth === 'white' ? 'storm' : Q.cloth, main = sailMaterial('main', false, cloth), jib = sailMaterial('jib', false, cloth, Q.kite), J0 = Q.kite ? [5.62, 1.02] : [3.9, 1.06], J1 = [mx + 0.06, Q.kite ? top - 0.2 : hound - 0.15], jk = Q.jibK;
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
    // tiller extension: from the tiller to wherever the helmsman sits
    const X = new Builder(); X.bar('matte', '#1a1c1e', [0, 0, 0], [0, 1, 0], 0.011, 0.011, 7); this.ext = X.mesh(); this.body.add(this.ext);
    // small outboard on its pad
    this.ob = new THREE.Group(); this.ob.position.set(-0.72, 0.72, H + 0.12); const O = new Builder(); O.box('metal', '#7d8488', 0, -0.06, 0, 0.16, 0.2, 0.09); O.box('gloss', '#20252b', 0, 0.2, 0.11, 0.2, 0.26, 0.33); O.box('gloss', '#2b323a', 0, 0.34, 0.12, 0.17, 0.06, 0.28); O.box('gloss', '#c4ccd2', 0, 0.2, 0.11, 0.205, 0.035, 0.335); O.box('matte', '#2a2f34', 0, -0.35, 0.11, 0.085, 0.75, 0.14); O.box('matte', '#23282d', 0, -0.72, 0.14, 0.16, 0.015, 0.26); O.box('matte', '#23282d', 0, -0.98, 0.12, 0.02, 0.2, 0.12); O.bar('matte', '#23282d', [0, -0.86, 0.02], [0, -0.86, 0.24], 0.045, 0.035, 10); O.bar('matte', '#1a1c1e', [0, 0.12, -0.05], [0, 0.2, -0.45], 0.017); this.ob.add(O.mesh());
    this.prop = new THREE.Group(); this.prop.position.set(0, -0.86, 0.27); const P = new Builder(); for (let i = 0; i < 3; i++) { const a = i * 2.094; P.box('matte', '#15181b', Math.cos(a) * 0.065, Math.sin(a) * 0.065, 0, 0.1, 0.055, 0.012, 0.4, 0, a); } this.prop.add(P.mesh({ cast: false })); this.ob.add(this.prop); this.body.add(this.ob);
  }

  // Put the helmsman's hand on the extension. Returns nothing; call after people have been posed.
  steerHand(p, side) {
    this.rudder.updateWorldMatrix(true, false); const tip = this.body.worldToLocal(this.rudder.localToWorld(this.tillerTip.clone())), ch = this.body.worldToLocal(p.j.chest.localToWorld(new THREE.Vector3(side === 'L' ? -0.2 : 0.2, -0.02, -0.3)));
    const d = ch.sub(tip), l = Math.min(0.92, Math.max(0.3, d.length())); d.normalize(); const hand = tip.clone().addScaledVector(d, l); p.reach(side, hand); this.setExt(tip, d, l + 0.1);
  }
  restExt() { this.rudder.updateWorldMatrix(true, false); const tip = this.body.worldToLocal(this.rudder.localToWorld(this.tillerTip.clone())); this.setExt(tip, new THREE.Vector3(0.12, -0.1, 1).normalize(), 0.85); } // nobody holds it: it lies along the tiller
  setExt(tip, d, l) { this.ext.position.copy(tip); this.ext.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), d); this.ext.scale.set(1, l, 1); }

  spots(spec) { // where people can be: [x, y, z, facing, seat]
    const dk = x => sheer(x) + 0.02;
    this.spot = {
      helmS: [0.8, dk(-2.0), 2.05, -1.05, 'sit'], helmP: [-0.8, dk(-2.0), 2.05, 1.05, 'sit'],
      sideS: [0.8, dk(-1.5), 1.3, -1.35, 'sit'], sideP: [-0.8, dk(-1.5), 1.3, 1.35, 'sit'], sideS2: [0.98, dk(-0.6), 0.75, -0.25, 'kneesUp'], sideP2: [-0.98, dk(-0.6), 0.75, 0.25, 'kneesUp'],
      cabS: [0.34, this.cabTop(-0.7), 0.62, 0.1, 'kneesUp'], cabP: [-0.34, this.cabTop(-0.7), 0.62, -0.1, 'kneesUp'], fore: [0, dk(2.3) + 0.03, -2.2, 0, 'kneesUp'],
      bowS: [0.34, dk(2.9) + 0.02, -2.7, 0.5, 'stand'], bowP: [-0.34, dk(2.9) + 0.02, -2.7, -0.5, 'stand'], midS: [1.04, dk(-0.1), 0.0, 1.57, 'stand'], midP: [-1.04, dk(-0.1), 0.0, -1.57, 'stand'], sternS: [0.86, dk(-3.1), 3.1, 1.9, 'stand'], sternP: [-0.86, dk(-3.1), 3.1, -1.9, 'stand'], stem: [0.1, dk(3.3) + 0.02, -3.15, 0, 'stand'],
    };
  }

  update(sim, dt, time) {
    const s = sim.s, side = s.side; this.rudder.rotation.y = -s.rudder * -1; this.ob.rotation.y = (s.ob || 0); this.prop.rotation.z += s.gear * s.rpm / 60 / 2.08 * 6.28 * dt; const up = s.gear === 0 && !sim.engineOk || (s.main > 0.5 && s.gear === 0 && sim.sog > 1); this._t = (this._t || 0) + ((up ? 1 : 0) - (this._t || 0)) * Math.min(1, dt * 1.2); this.ob.rotation.x = -this._t * 1.05;
    this.vane.rotation.y = -s.awa; if (this.balls) for (const g of this.balls) { g.rotation.z = -this.body.rotation.z * 0.9; g.rotation.x = Math.max(-0.02, -this.body.rotation.x) + 0.02 * Math.sin(time * 1.3 + g.position.x); }
    for (const g of this.arms) { const k = s.wings || 0; g.rotation.z = g.userData.side * 2.55 * (1 - k * k * (3 - 2 * k)); }
    const st = s.main < 0.03; this.boom.rotation.y = (st ? 0 : s.boom / 57.2958) * -1; this.flake.visible = s.main < 0.55; this.flake.scale.y = Math.max(0.2, 1 - s.main * 1.4); this.jibBag.visible = s.jib < 0.3;
    this.main.update(s.main, st ? 0 : s.boom, s.mainAoa || 0, side, s.aws || 0, time); this.jib.update(s.jib, s.clew, s.jibAoa || 0, side, s.aws || 0, time);
    const a = this.boom.rotation.y, E = this.E - 0.55; const top = new THREE.Vector3(Math.sin(a) * E, this.boomY - 0.05, -this.mx + 0.08 + Math.cos(a) * E); this.sheets.forEach((m, i) => { const b = new THREE.Vector3((i ? 0.12 : -0.12), SOLE + 0.06, 3.05), d = top.clone().sub(b), l = d.length(); m.position.copy(b).addScaledVector(d, 0.5); m.scale.set(1, l, 1); m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize()); });
  }
}
