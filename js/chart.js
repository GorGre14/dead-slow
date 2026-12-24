// The real coast drawn as a chart, always north up: the menu sheet, the plotter beside the helm, and the replay.
// Everything that does not move is painted once into an offscreen canvas in world metres; the live redraw only adds boats and lines.
import { COASTS, ISLES, PIERS, JETTIES, SHELTER, GRID, dem, houses } from './geo.js';
import { hullOutline } from './boats.js';

export const DAY = { deep: '#ffffff', mid: '#dcecf5', shallow: '#b3d8ec', land: '#f4e0a4', built: '#d3b26a', relief: '#dfc47f', edge: '#22333d', soft: '#5d737e', ink: '#0f212b', mag: '#a3246f', onmag: '#ffffff', ok: '#0b7a4d', bad: '#c62d22', boat: '#0b6fb8', other: '#c3ced4', line: '#c25f16', white: '#ffffff' };
export const NIGHT = { deep: '#0c1820', mid: '#122936', shallow: '#1a3d50', land: '#39341f', built: '#6b5c33', relief: '#4a4327', edge: '#a9bcc6', soft: '#9db0ba', ink: '#e6eef2', mag: '#f07fc0', onmag: '#1d0a15', ok: '#62d99e', bad: '#ff8a7a', boat: '#58b4f2', other: '#3d5260', line: '#ffa45c', white: '#e6eef2' };
export const isDark = () => { const t = document.documentElement.dataset.theme; return t ? t === 'dark' : matchMedia('(prefers-color-scheme: dark)').matches; };

const UI_FONT = 'Archivo, Arial, sans-serif', SEA_FONT = '"Libre Caslon Text", Georgia, serif';
const KX = 111320 * Math.cos(45.535 * Math.PI / 180), KY = 111132, D = Math.PI / 180;
// Lights and buoys as charted
const LIGHTS = [[293.9, -163.1, 'g'], [175.8, -228.3, 'g'], [323.2, -268.1, 'r'], [401.2, -476.3, 'r'], [471.2, -732.2, 'w'], [-6767.7, 531, 'w'], [-6522.8, 978.3, 'r'], [-6484.5, 985.3, 'g'], [5754.1, -1464.7, 'g'], [5627.8, -1488, 'r'], [5953.9, -1717.3, 'g'], [5899.6, -1725.3, 'r']];
const BUOYS = [[129.3, -241.6, 'r'], [140.3, -198.3, 'r'], [282.6, -228.6, 'r'], [224.3, -179.5, 'g'], [126.9, -159.6, 'g'], [-6719, 759.4, 'y']];
const LAMP = { r: '#d5302a', g: '#0b8a4d', w: '#e9b61c', y: '#e9b61c' };
// [name, second name, x, z, from this scale (px per metre), to, align]
const TOWNS = [['Koper', 'Capodistria', 7500, -900, 0, 9, 'right'], ['Izola', 'Isola', 900, 180, 0, 9, 'left'], ['Strunjan', '', -2500, 640, 0, 9, 'center'], ['Piran', 'Pirano', -5900, 1180, 0, 9, 'left'], ['Portorož', '', -4300, 1960, 0, 9, 'left'], ['Ankaran', '', 7300, -4950, 0, 9, 'right']];
const SEAS = [['Koprski zaliv', 2900, -3250, 14]];
export const HARBOURS = {
  izola: { name: 'Izola', x: 300, z: -210, r: 560 }, piran: { name: 'Piran', x: -6560, z: 1010, r: 620 }, strunjan: { name: 'Strunjan', x: -3150, z: -520, r: 1000 },
  koper: { name: 'Koper', x: 5830, z: -1540, r: 330 }, portoroz: { name: 'Portorož', x: -4205, z: 3200, r: 330 }, bay: { name: 'The whole coast', x: -300, z: -900, r: 0 },
};

const trace = (p, pts, close) => { pts.forEach((q, i) => i ? p.lineTo(q[0], q[1]) : p.moveTo(q[0], q[1])); if (close) p.closePath(); };
let G = null; // paths in world metres, built on first use
function paths() {
  if (G) return G; G = {}; const land = G.land = new Path2D(), coast = G.coast = new Path2D();
  const [a, b] = COASTS; trace(land, [[11489, -7634], ...a, [a[a.length - 1][0], 9000], [16000, 9000], [16000, -7634]], true); trace(coast, [[11489, -7634], ...a]);
  if (b) { trace(land, [...b, [-16000, b[b.length - 1][1]], [-16000, 6393], [-5247, 6393]], true); trace(coast, b); }
  G.isles = new Path2D(); for (const i of ISLES) trace(G.isles, i.pts, true); G.jetties = new Path2D(); for (const j of JETTIES) trace(G.jetties, j);
  G.blocks = new Map(); for (const [x, z, w, d, an] of houses()) { const k = Math.floor(x / 800) + ',' + Math.floor(z / 800); let q = G.blocks.get(k); if (!q) G.blocks.set(k, q = { p: new Path2D(), x: Math.floor(x / 800) * 800 + 400, z: Math.floor(z / 800) * 800 + 400 }); const c = Math.cos(an), s = Math.sin(an), W = w / 2, H = d / 2; trace(q.p, [[-W, -H], [W, -H], [W, H], [-W, H]].map(([u, v]) => [x + u * c - v * s, z + u * s + v * c]), true); }
  return G;
}
function relief() { // height lines every 40 m, by marching squares on a coarse grid
  if (G.relief) return G.relief; const p = G.relief = new Path2D(), st = 100, nx = Math.floor((GRID.nx - 1) / 2), nz = Math.floor((GRID.nz - 1) / 2), h = new Float32Array((nx + 1) * (nz + 1)); for (let j = 0; j <= nz; j++) for (let i = 0; i <= nx; i++) h[j * (nx + 1) + i] = dem(GRID.x0 + i * st, GRID.z0 + j * st);
  for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) { const a = h[j * (nx + 1) + i], b = h[j * (nx + 1) + i + 1], c = h[(j + 1) * (nx + 1) + i + 1], d = h[(j + 1) * (nx + 1) + i], lo = Math.min(a, b, c, d), hi = Math.max(a, b, c, d); for (let L = Math.ceil(Math.max(lo, 1) / 40) * 40; L <= hi; L += 40) { const X = GRID.x0 + i * st, Z = GRID.z0 + j * st, e = [], t = (u, v) => (L - u) / (v - u); if (a < L !== b < L) e.push([X + st * t(a, b), Z]); if (b < L !== c < L) e.push([X + st, Z + st * t(b, c)]); if (d < L !== c < L) e.push([X + st * t(d, c), Z + st]); if (a < L !== d < L) e.push([X, Z + st * t(a, d)]); for (let n = 0; n + 1 < e.length; n += 2) { p.moveTo(...e[n]); p.lineTo(...e[n + 1]); } } }
  return p;
}
const NOFRAME = { rot: 0, x: 0, z: 0, c: 1, s: 0, world: (x, z) => [x, z], local: (x, z) => [x, z] }, frameOf = H => (H && H.frame) || NOFRAME;
const outline = b => b._pl || (b._pl = hullOutline({ sternW: 0.85, maxAt: 0.42, bowPow: 2.2, ...b, rudOver: 0 }, 6));
const hullPath = (p, o, x, z, h) => { const S = Math.sin(h), C = Math.cos(h); for (let i = 0; i < o.length; i++) { const a = o[i][0], b = o[i][1]; i ? p.lineTo(x + S * a + C * b, z - C * a + S * b) : p.moveTo(x + S * a + C * b, z - C * a + S * b); } p.closePath(); };

// The still part of any chart. v: { x, z (world centre), k (px per metre), w, h (css px), d (device ratio) }
function paint(c, p, v, H, { names = true, contours = false } = {}) {
  const g = paths(), { k, w, h, d } = v, W = m => m / k, rx = w / 2 / k, rz = h / 2 / k, base = () => c.setTransform(d * k, 0, 0, d * k, d * (w / 2 - v.x * k), d * (h / 2 - v.z * k)); base();
  c.fillStyle = p.deep; c.fillRect(v.x - rx, v.z - rz, rx * 2, rz * 2); c.lineJoin = c.lineCap = 'round';
  const big = k < 0.25; c.strokeStyle = p.mid; if (!big) for (const [x0, z0, x1, z1, r] of SHELTER) { c.lineWidth = r * 2 + 24; c.beginPath(); c.moveTo(x0, z0); c.lineTo(x1, z1 + 0.01); c.stroke(); }
  for (const [m, col] of big ? [[620, p.mid], [210, p.shallow]] : [[110, p.mid], [22, p.shallow]]) { c.strokeStyle = col; c.lineWidth = m * 2; c.stroke(g.coast); if (!big) { c.lineWidth = m; c.stroke(g.isles); } }
  c.fillStyle = p.land; c.fill(g.land); if (contours) { c.lineWidth = W(0.8); c.strokeStyle = p.relief; c.stroke(relief()); }
  c.fillStyle = p.built; c.globalAlpha = big ? 0.75 : 1; for (const q of g.blocks.values()) if (Math.abs(q.x - v.x) < rx + 420 && Math.abs(q.z - v.z) < rz + 420) c.fill(q.p); c.globalAlpha = 1;
  c.fillStyle = p.built; c.fill(g.isles); c.strokeStyle = p.edge; c.lineWidth = W(big ? 0.7 : 1); c.stroke(g.isles); c.lineWidth = W(big ? 1.1 : 1.3); c.stroke(g.coast);
  if (k > 0.05) { // piers, then the boats that lie on them
    c.lineCap = 'butt'; const P = (H && H.piers) || PIERS.map(q => ({ pts: q.pts, w: 2.2 })); for (const [e, col] of [[1.4, p.edge], [0, p.built]]) { c.strokeStyle = col; for (const q of P) { c.lineWidth = Math.max(q.w || 2, W(1.1)) + W(e); c.beginPath(); trace(c, q.pts); c.stroke(); } if (!e) { c.lineWidth = W(1.2); c.stroke(g.jetties); } }
    if (H) {
      const F = frameOf(H); if (k > 0.4 && H.fleet) { const q = new Path2D(); for (const b of H.fleet) if (Math.abs(b.x - v.x) < rx + 10 && Math.abs(b.z - v.z) < rz + 10) hullPath(q, outline(b), b.x, b.z, b.h * D); c.fillStyle = p.other; c.fill(q); c.strokeStyle = p.edge; c.lineWidth = W(0.7); c.stroke(q); }
      c.transform(F.c, F.s, -F.s, F.c, F.x, F.z); const q = new Path2D(); for (const r of H.pontoons || []) q.rect(r.x0, r.z0, r.x1 - r.x0, r.z1 - r.z0); for (const f of H.fingers || []) q.rect(f.x - f.w / 2, Math.min(f.z0, f.z1), f.w, Math.abs(f.z1 - f.z0)); c.lineWidth = W(1.4); c.strokeStyle = p.edge; c.stroke(q); c.fillStyle = p.built; c.fill(q);
      if (k > 0.4) { const n = new Path2D(); for (const b of H.boats || []) if (!b.moving) hullPath(n, b.spec ? outline(b.spec) : outline(b), b.x, b.z, b.h * D); c.fillStyle = p.other; c.fill(n); c.lineWidth = W(0.8); c.strokeStyle = p.edge; c.stroke(n); } base();
    }
  }
  // symbols and names keep their size on paper
  c.setTransform(d, 0, 0, d, 0, 0); const X = x => w / 2 + (x - v.x) * k, Z = z => h / 2 + (z - v.z) * k, on = (x, y) => x > -40 && y > -20 && x < w + 40 && y < h + 20;
  if (k > 0.03) { for (const [x, z, col] of LIGHTS) if (on(X(x), Z(z)) && (k > 0.12 || col === 'w')) light(c, p, X(x), Z(z), LAMP[col]); if (k > 0.12) for (const [x, z, col] of BUOYS) dot(c, p, X(x), Z(z), LAMP[col], 3.4); }
  if (names) { c.textBaseline = 'middle'; for (const [n, m, x, z, , , al] of TOWNS) { if (!on(X(x), Z(z)) || k > 0.6) continue; label(c, n, X(x), Z(z), { col: p.ink, font: `600 14px ${UI_FONT}`, align: al, halo: p.land }); if (m && k > 0.026) label(c, m, X(x), Z(z) + 15, { col: p.soft, font: `400 13px ${UI_FONT}`, align: al, halo: p.land }); } if (k < 0.2) for (const [n, x, z, s] of SEAS) if (on(X(x), Z(z))) label(c, n, X(x), Z(z), { col: p.soft, font: `italic 400 ${s}px ${SEA_FONT}`, align: 'center' }); }
}
const label = (c, s, x, y, { col, font, align = 'left', halo }) => { c.font = font; c.textAlign = align; if (halo) { c.lineWidth = 3; c.strokeStyle = halo; c.lineJoin = 'round'; c.strokeText(s, x, y); } c.fillStyle = col; c.fillText(s, x, y); };
const dot = (c, p, x, y, col, r = 3) => { c.beginPath(); c.arc(x, y, r, 0, 7); c.fillStyle = col; c.fill(); c.lineWidth = 1; c.strokeStyle = p.edge; c.stroke(); };
const light = (c, p, x, y, col) => { c.save(); c.translate(x, y); c.rotate(0.7); c.beginPath(); c.moveTo(0, -1); c.quadraticCurveTo(-5.4, -13, 0, -17); c.quadraticCurveTo(5.4, -13, 0, -1); c.fillStyle = p.mag; c.fill(); c.restore(); dot(c, p, x, y, col, 2.6); };

export class Chart {
  constructor(cv) { this.cv = cv; this.c = cv.getContext('2d'); this.pal = isDark() ? NIGHT : DAY; this.layer = null; this.hits = []; }
  size() { const r = this.cv, d = Math.min(2, devicePixelRatio || 1), w = r.clientWidth, h = r.clientHeight; if (w < 8 || h < 8) return false; const W = Math.round(w * d), H = Math.round(h * d); if (r.width !== W || r.height !== H) { r.width = W; r.height = H; this.layer = null; } this.d = d; this.w = w; this.h = h; return true; }
  // The still layer is larger than the window, so it is repainted only when the boat leaves the middle of it
  still(x, z, k, H, opt = {}, over = 2) {
    const L = this.layer, slackX = this.w * (over - 1) / 2 / k, slackZ = this.h * (over - 1) / 2 / k; if (L && L.k === k && L.H === H && L.pal === this.pal && Math.abs(x - L.x) <= slackX + 1e-6 && Math.abs(z - L.z) <= slackZ + 1e-6) return L;
    const cv = L ? L.cv : document.createElement('canvas'), w = this.w * over, h = this.h * over, d = this.d; if (cv.width !== Math.round(w * d) || cv.height !== Math.round(h * d)) { cv.width = Math.round(w * d); cv.height = Math.round(h * d); } const t = performance.now(); paint(cv.getContext('2d'), this.pal, { x, z, k, w, h, d }, H, opt); this.paintMs = performance.now() - t; return this.layer = { cv, x, z, k, H, pal: this.pal, w, h };
  }
  blit(x, z, k, L) { const c = this.c, d = this.d; c.setTransform(1, 0, 0, 1, 0, 0); c.drawImage(L.cv, Math.round((this.w / 2 - L.w / 2 + (L.x - x) * k) * d), Math.round((this.h / 2 - L.h / 2 + (L.z - z) * k) * d)); c.setTransform(d, 0, 0, d, 0, 0); this.v = { x, z, k }; }
  P(x, z) { const v = this.v; return [this.w / 2 + (x - v.x) * v.k, this.h / 2 + (z - v.z) * v.k]; }
  line(pts, F) { const c = this.c; c.beginPath(); for (let i = 0; i < pts.length; i++) { const w = F ? F.world(pts[i][0], pts[i][1]) : pts[i], q = this.P(w[0], w[1]); i ? c.lineTo(q[0], q[1]) : c.moveTo(q[0], q[1]); } }
  ship(b, F, x, z, h, fill, stroke, lw = 1) { const c = this.c, w = F.world(x, z), [px, py] = this.P(w[0], w[1]), k = Math.max(this.v.k, 15 / b.loa), S = Math.sin(h + F.rot * D) * k, C = Math.cos(h + F.rot * D) * k, o = outline(b); c.beginPath(); for (let i = 0; i < o.length; i++) { const X = px + S * o[i][0] + C * o[i][1], Y = py - C * o[i][0] + S * o[i][1]; i ? c.lineTo(X, Y) : c.moveTo(X, Y); } c.closePath(); if (fill) { c.fillStyle = fill; c.fill(); } if (stroke) { c.strokeStyle = stroke; c.lineWidth = lw; c.stroke(); } }

  // ---- the menu sheet: the coast from Koper to Piran, with the chosen harbour enlarged over the open sea
  // pins: [{ id, n, harbour, x, z, title, stars }]
  sheet(pins, sel, harbour) {
    if (!this.size()) return; const c = this.c, p = this.pal, w = this.w, h = this.h, X0 = -8100, X1 = 7900, k = w / (X1 - X0), cx = (X0 + X1) / 2, cz = 2650 - h / 2 / k;
    this.blit(cx, cz, k, this.still(cx, cz, k, null, { contours: true, names: true }, 1)); this.neat(cx, cz, k);
    this.hits = []; const HB = HARBOURS[harbour] || HARBOURS.izola, groups = {}; for (const q of pins) (groups[q.harbour] ||= []).push(q);
    // each harbour: a magenta ring with its exercise numbers
    for (const id in groups) { if (id === 'bay') continue; const q = HARBOURS[id], [x, y] = this.P(q.x, q.z), ns = groups[id].map(a => a.n), s = ns.length > 2 ? `${ns[0]} to ${ns[ns.length - 1]}` : ns.join(', '), on = id === harbour; c.beginPath(); c.arc(x, y, on ? 15 : 12, 0, 7); c.lineWidth = on ? 2.5 : 1.6; c.strokeStyle = p.mag; c.stroke(); label(c, s, x, y - 25, { col: p.mag, font: `700 14px ${UI_FONT}`, align: 'center', halo: p.deep }); this.hits.push({ harbour: id, x, y, r: 26 }); }
    // the enlargement
    const whole = !HB.r, iw = whole ? w - 30 : Math.min(w * 0.46, 330), ih = whole ? h - 30 : Math.min(this.P(0, -900)[1] - 48, iw * 0.8), ix = 15, iy = 15, ik = whole ? k : Math.min(iw, ih * 1.25) / (HB.r * 2) * 1.12, key = `${harbour}|${iw}|${ih}|${p === DAY}`;
    if (!whole && this.insetKey !== key) { this.insetKey = key; const cv = this.inset ||= document.createElement('canvas'); cv.width = Math.round(iw * this.d); cv.height = Math.round(ih * this.d); paint(cv.getContext('2d'), p, { x: HB.x, z: HB.z, k: ik, w: iw, h: ih, d: this.d }, null, { names: false, contours: ik < 0.2 }); }
    const [tx, ty] = this.P(HB.x, HB.z); if (!whole) { c.beginPath(); c.moveTo(Math.min(ix + iw - 20, Math.max(ix + 20, tx)), iy + ih); c.lineTo(tx, ty - 34); c.lineWidth = 1.2; c.strokeStyle = p.mag; c.stroke();
    c.drawImage(this.inset, ix, iy, iw, ih); c.lineWidth = 1; c.strokeStyle = p.edge; c.strokeRect(ix + 0.5, iy + 0.5, iw - 1, ih - 1); c.lineWidth = 2; c.strokeRect(ix - 3, iy - 3, iw + 6, ih + 6); label(c, HB.name, ix + 9, iy + ih - 14, { col: p.ink, font: `700 15px ${UI_FONT}`, halo: p.land }); }
    const gl = whole ? w * 0.2 : ix + iw + 8, gr = this.P(4150, 0)[0] - 6; label(c, 'Tržaški zaliv', (gl + gr) / 2, whole ? h * 0.22 : this.P(0, -5300)[1], { col: p.soft, font: `italic ${whole ? 21 : Math.max(13, Math.min(18, (gr - gl) / 6.9))}px ${SEA_FONT}`, align: 'center' });
    const Q = (groups[harbour] || []).map(q => { const o = this.P(q.x, q.z); return { ...q, tx: whole ? o[0] : ix + iw / 2 + (q.x - HB.x) * ik, ty: whole ? o[1] : iy + ih / 2 + (q.z - HB.z) * ik }; }), R = 13, cl = (v, a, b) => Math.min(b, Math.max(a, v)); for (const q of Q) { q.px = q.tx; q.py = q.ty; }
    for (let it = 0; it < 90; it++) { for (let i = 0; i < Q.length; i++) for (let j = i + 1; j < Q.length; j++) { const a = Q[i], b = Q[j]; let dx = b.px - a.px, dy = b.py - a.py, e = Math.hypot(dx, dy); if (e < R * 2 + 5) { if (e < 0.4) { dx = Math.cos(i * 2.4 + j); dy = Math.sin(i * 2.4 + j); e = 1; } const m = (R * 2 + 6 - e) / 2 / e; a.px -= dx * m; a.py -= dy * m; b.px += dx * m; b.py += dy * m; } } for (const q of Q) { q.px = cl(q.px, ix + R + 4, ix + iw - R - 4); q.py = cl(q.py, iy + R + 4, iy + ih - R - 4); } }
    for (const on of [false, true]) for (const q of Q) { if ((q.id === sel) !== on) continue; if (Math.hypot(q.tx - q.px, q.ty - q.py) > R) { c.beginPath(); c.moveTo(cl(q.tx, ix, ix + iw), cl(q.ty, iy, iy + ih)); c.lineTo(q.px, q.py); c.strokeStyle = p.mag; c.lineWidth = 1.2; c.stroke(); } c.beginPath(); c.arc(q.px, q.py, on ? R + 3 : R, 0, 7); c.fillStyle = on ? p.mag : p.deep; c.fill(); c.lineWidth = 2; c.strokeStyle = p.mag; c.stroke(); c.textBaseline = 'middle'; label(c, String(q.n), q.px, q.py + 0.5, { col: on ? p.onmag : p.mag, font: `700 14px ${UI_FONT}`, align: 'center' }); this.hits.unshift({ id: q.id, x: q.px, y: q.py, r: 22 }); }
  }
  neat(cx, cz, k) { // graduated border, one minute of arc per bar
    const c = this.c, p = this.pal, w = this.w, h = this.h, m = 1 / 60; c.fillStyle = p.deep; c.fillRect(0, 0, w, 6); c.fillRect(0, 0, 6, h); c.fillRect(w - 6, 0, 6, h); c.fillStyle = p.edge; const lo = i => w / 2 + ((i * m - 13.65) * KX - cx) * k, la = i => h / 2 + (-(i * m - 45.535) * KY - cz) * k;
    for (let i = Math.floor((13.65 + (cx - w / 2 / k) / KX) * 60); lo(i) < w; i++) if (i % 2 === 0) c.fillRect(Math.max(6, lo(i)), 1.5, Math.min(w - 6, lo(i + 1)) - Math.max(6, lo(i)), 3.5); for (let i = Math.floor((45.535 - (cz + h / 2 / k) / KY) * 60); la(i) > 0; i++) if (i % 2 === 0) { const y0 = Math.max(6, la(i + 1)), y1 = Math.min(h, la(i)); if (y1 > y0) { c.fillRect(1.5, y0, 3.5, y1 - y0); c.fillRect(w - 5, y0, 3.5, y1 - y0); } } c.lineWidth = 1; c.strokeStyle = p.edge; c.beginPath(); c.moveTo(6.5, h); c.lineTo(6.5, 6.5); c.lineTo(w - 6.5, 6.5); c.lineTo(w - 6.5, h); c.stroke(); c.fillStyle = p.edge; c.fillRect(0, h - 1, w, 1);
  }
  pick(x, y) { let b = null; for (const q of this.hits) { const d = Math.hypot(q.x - x, q.y - y); if (d < q.r && (!b || d < b.d - 4)) b = { d, q }; } return b && b.q; }

  // ---- the plotter. o: { range (metres from the boat to the edge), ghost, done }
  live(R, o) {
    if (!this.size()) return; const c = this.c, p = this.pal, w = this.w, h = this.h, sim = R.sim, s = sim.s, b = R.b, H = R.H, F = frameOf(H), rng = o.range, k = Math.min(w, h) / (rng * 2), [X, Z] = F.world(s.x, s.z);
    this.blit(X, Z, k, this.still(X, Z, k, H, { contours: rng > 900 })); const at = (x, z) => { const q = F.world(x, z); return this.P(q[0], q[1]); };
    for (const q of H.buoys || []) { const a = at(q.x, q.z); dot(c, p, a[0], a[1], q.taken ? p.ok : '#e0702a', 3); } for (const q of H.marks || []) { const a = at(q.x, q.z); dot(c, p, a[0], a[1], q.color, 5); }
    const T = R.track, n = T.length; if (n > 1) { const st = Math.max(1, Math.floor(rng / 220)); c.beginPath(); for (let i = Math.max(0, n - 220 * st), f = 1; i < n; i += st) { const a = at(T[i][1], T[i][2]); f ? c.moveTo(a[0], a[1]) : c.lineTo(a[0], a[1]); f = 0; } c.strokeStyle = p.soft; c.lineWidth = 1.3; c.stroke(); }
    const g = R.goal.g, me = [w / 2, h / 2]; if (!R.done && !o.done) {
      c.setLineDash([5, 4]); c.lineWidth = 2; if (g.type === 'berth') this.ship(b, F, g.x, g.z, g.h * D, null, R.goal.items[0]?.ok ? p.ok : p.mag, 2.2);
      else if (g.type === 'leave') { const q = at(g.x, g.z); c.beginPath(); c.arc(q[0], q[1], Math.max(5, g.r * k), 0, 7); c.strokeStyle = R.goal.items[1]?.ok ? p.ok : p.mag; c.stroke(); }
      else if (g.type === 'buoy') { const q = at(g.x, g.z); c.beginPath(); c.arc(q[0], q[1], 9, 0, 7); c.strokeStyle = p.mag; c.stroke(); }
      else if (g.type === 'course') { const t = R.goal.target; if (t && t.x != null) { c.strokeStyle = p.mag; let q; if (t.kind === 'gate') { this.line([[t.x, t.z], t.to], F); c.stroke(); q = at((t.x + t.to[0]) / 2, (t.z + t.to[1]) / 2); } else { q = at(t.x, t.z); c.beginPath(); c.arc(q[0], q[1], Math.max(6, t.r * k), 0, 7); c.stroke(); } c.lineWidth = 1.4; c.beginPath(); c.moveTo(...me); c.lineTo(q[0], q[1]); c.stroke(); } }
      c.setLineDash([]);
    }
    if (o.ghost && rng < 260) { c.globalAlpha = 0.85; for (const i of [3, 7, 11]) { const q = o.ghost[i]; if (q) this.ship(b, F, q[0], q[1], q[2], null, p.boat, i === 11 ? 2 : 1.1); } c.globalAlpha = 1; }
    c.strokeStyle = p.line; c.lineWidth = 1.8; for (const l of sim.lines) { this.line([sim.toWorld(l.bp[0], l.bp[1]), l.shore], F); c.stroke(); } if (sim.anchor) { this.line([sim.toWorld(sim.cl.stem[0], 0), [sim.anchor.x, sim.anchor.z]], F); c.strokeStyle = p.soft; c.stroke(); const a = at(sim.anchor.x, sim.anchor.z); dot(c, p, a[0], a[1], p.mag, 3.4); }
    this.ship(b, F, s.x, s.z, s.h, p.boat, p.edge, 1.3);
    if (rng >= 260) { const S = Math.sin(s.h + F.rot * D), C = Math.cos(s.h + F.rot * D); c.beginPath(); c.moveTo(me[0] + S * 9, me[1] - C * 9); c.lineTo(me[0] + S * 34, me[1] - C * 34); c.strokeStyle = p.edge; c.lineWidth = 1.2; c.stroke(); }
    // sideways drift of bow and stern in knots
    if (rng < 90) for (const e of [1, -1]) { const v = sim.velAt(e * b.loa * 0.45, 0), S = Math.sin(s.h), C = Math.cos(s.h), l = (v[0] * C + v[1] * S) / 0.5144; if (Math.abs(l) < 0.08) continue; const q = sim.toWorld(e * b.loa * 0.45, Math.sign(l) * b.beam * 0.55), a = at(q[0], q[1]), A = s.h + F.rot * D, ux = Math.cos(A) * Math.sign(l), uy = Math.sin(A) * Math.sign(l), L = Math.min(w * 0.24, 9 + Math.abs(l) * 28), x = a[0] + ux * 4, y = a[1] + uy * 4; c.strokeStyle = c.fillStyle = Math.abs(l) > 0.9 ? p.bad : p.ink; c.lineWidth = 2.4; c.beginPath(); c.moveTo(x, y); c.lineTo(x + ux * L, y + uy * L); c.stroke(); c.beginPath(); c.moveTo(x + ux * (L + 6), y + uy * (L + 6)); c.lineTo(x + ux * (L - 2) - uy * 5, y + uy * (L - 2) + ux * 5); c.lineTo(x + ux * (L - 2) + uy * 5, y + uy * (L - 2) - ux * 5); c.fill(); }
    // wind on the rim, blowing towards the boat, and a scale bar
    const wd = (R.env.dirNow() + F.rot) * D, r = Math.min(w, h) / 2 - 15; c.save(); c.translate(w / 2 + Math.sin(wd) * r, h / 2 - Math.cos(wd) * r); c.rotate(wd + Math.PI); c.beginPath(); c.moveTo(0, -12); c.lineTo(8, 9); c.lineTo(0, 4); c.lineTo(-8, 9); c.closePath(); c.fillStyle = p.ink; c.fill(); c.lineWidth = 2; c.strokeStyle = p.deep; c.stroke(); c.restore();
    const goal = rng * 0.55, u = [5, 10, 20, 50, 100, 200, 500, 1000, 1852, 3704, 9260].reduce((a, q) => q <= goal ? q : a, 5), len = u * k, y = h - 9, x = 10; c.lineWidth = 4; c.strokeStyle = p.deep; c.beginPath(); c.moveTo(x, y); c.lineTo(x + len, y); c.stroke(); c.lineWidth = 2; c.strokeStyle = p.ink; c.beginPath(); c.moveTo(x, y - 5); c.lineTo(x, y); c.lineTo(x + len, y); c.lineTo(x + len, y - 5); c.stroke(); c.textBaseline = 'middle'; label(c, u >= 1852 ? `${u / 1852} M` : `${u} m`, x + 3, y - 12, { col: p.ink, font: `600 13px ${UI_FONT}`, halo: p.deep });
  }

  // ---- the track after the event. upto 0..1
  replay(R, upto = 1) {
    if (!this.size()) return; const c = this.c, p = this.pal, T = R.track, w = this.w, h = this.h, F = frameOf(R.H); if (T.length < 1) return;
    if (this.rf !== R || this.rn !== T.length || this.rw !== w) { let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9; const inc = (x, z, r) => { const q = F.world(x, z); x0 = Math.min(x0, q[0] - r); x1 = Math.max(x1, q[0] + r); z0 = Math.min(z0, q[1] - r); z1 = Math.max(z1, q[1] + r); }; for (const q of T) inc(q[1], q[2], R.b.loa * 0.9); this.rv = [(x0 + x1) / 2, (z0 + z1) / 2, Math.min(w / (x1 - x0), h / (z1 - z0), 14)]; this.rf = R; this.rn = T.length; this.rw = w; this.layer = null; }
    const [x, z, k] = this.rv; this.blit(x, z, k, this.still(x, z, k, R.H, { contours: k < 0.2 }, 1)); const at = (a, b) => { const q = F.world(a, b); return this.P(q[0], q[1]); }; for (const q of R.H.marks || []) dot(c, p, ...at(q.x, q.z), q.color, 5);
    const n = Math.max(1, Math.ceil(T.length * upto)); this.line(T.slice(0, n).map(q => [q[1], q[2]]), F); c.strokeStyle = p.mag; c.lineWidth = 2; c.stroke(); const every = Math.max(1, Math.round(T.length / 12)); if (k > 1.5) for (let i = 0; i < n; i += every) this.ship(R.b, F, T[i][1], T[i][2], T[i][3], null, p.boat, 1); const q = T[n - 1]; this.ship(R.b, F, q[1], q[2], q[3], p.boat, p.edge, 1.2);
    for (const e of R.sim.hits) if (e.x != null && (e.hull || e.v > 0.25) && e.time <= q[0]) { const a = at(e.x, e.z); c.beginPath(); c.arc(a[0], a[1], e.hull ? 8 : 5, 0, 7); c.lineWidth = 2.4; c.strokeStyle = e.hull ? p.bad : p.line; c.stroke(); }
  }
}
