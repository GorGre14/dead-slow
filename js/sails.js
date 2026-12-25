import * as THREE from 'three';
import { std, canvasTex } from './kit.js';
import { loose } from './trim.js';

// Backlit sailcloth: sun on the far side glows through
const clamp = (v, a, b) => v < a ? a : v > b ? b : v, ease = (a, b, v) => { v = clamp((v - a) / (b - a), 0, 1); return v * v * (3 - 2 * v); };
const PLAIN = { main: { twist: 10, depth: 0.115, draft: 0.45 }, jib: { twist: 12, depth: 0.115, draft: 0.38 } }; // for a model without a wind of its own
const glow = s => { s.fragmentShader = s.fragmentShader.replace('gl_FragColor.rgb = airy(gl_FragColor.rgb);', 'vec3 wn = normalize(normal) * mat3(viewMatrix); gl_FragColor.rgb += diffuseColor.rgb * uSunGlow * max(0.0, -dot(wn, uSunDir)) * 0.5; gl_FragColor.rgb = airy(gl_FragColor.rgb);'); };
glow.key = 'glow';

// Colours from the workshop: [main, jib, seams], and what is painted on them. Drawn in round units, r = 1 is one metre on the cloth
const DYE = { storm: ['#ee6a1f', '#ee6a1f', '#ffd9b8'], balls: ['#f1f4f5', '#f1f4f5', '#1553b5'], hell: ['#f0347f', '#ff6aa6', '#ffe34d'], sunset: ['#ff8a2b', '#ff8a2b', '#ffe9c9'], pirate: ['#17191d', '#17191d', '#8d9299'] };
function paint(c, W, H, name, main) {
  const D = DYE[name], at = (u, v, m, f) => { c.save(); c.translate(u * W, (1 - v) * H); c.scale(W / 2.4 * m, H / 8.8 * m); f(); c.restore(); }, disc = (x, y, r, ry = r) => { c.beginPath(); c.ellipse(x, y, r, ry, 0, 0, 7); c.fill(); }; c.fillStyle = D[main ? 0 : 1]; c.fillRect(0, 0, W, H);
  if (name === 'balls') { for (const [u, v] of main ? [[0.36, 0.33], [0.66, 0.33]] : [[0.5, 0.3]]) at(u, v, main ? 0.34 : 0.55, () => { const g = c.createRadialGradient(-0.35, -0.4, 0.05, 0, 0, 1); g.addColorStop(0, '#5fa4f0'); g.addColorStop(0.5, '#1b62cb'); g.addColorStop(1, '#0d3b8c'); c.fillStyle = g; disc(0, 0, 1); }); }
  else if (name === 'sunset') { const L = ['#7a1f5c', '#b32a5b', '#e2464a', '#f46a35', '#ff8d2b', '#ffad33', '#ffcb4d', '#ffe07a']; L.forEach((q, i) => { c.fillStyle = q; c.beginPath(); const y = v => (1 - v) * H, a = i / L.length, b = (i + 1) / L.length; c.moveTo(0, y(a) + 2); c.quadraticCurveTo(W / 2, y(a) + 90, W, y(a) + 2); c.lineTo(W, y(b)); c.quadraticCurveTo(W / 2, y(b) + 90, 0, y(b)); c.fill(); }); if (main) at(0.5, 0.42, 0.62, () => { c.fillStyle = '#fff3c4'; disc(0, 0, 1); c.fillStyle = '#e2464a'; for (const y of [0.25, 0.5, 0.75]) c.fillRect(-1, y, 2, 0.1); }); }
  else if (name === 'pirate') at(main ? 0.5 : 0.48, main ? 0.38 : 0.34, main ? 0.62 : 0.5, () => { c.strokeStyle = c.fillStyle = '#f3f1e8'; c.lineCap = 'round'; c.lineWidth = 0.17; for (const s of [1, -1]) { c.beginPath(); c.moveTo(-s, 0.45); c.lineTo(s, 1.3); c.stroke(); for (const [x, y] of [[-s, 0.45], [s, 1.3]]) { disc(x, y - 0.09, 0.14); disc(x + Math.sign(x) * 0.07, y + 0.08, 0.14); } } disc(0, 0, 0.72, 0.68); c.fillRect(-0.4, 0.35, 0.8, 0.52); c.fillStyle = '#17191d'; for (const s of [1, -1]) disc(s * 0.29, 0.06, 0.2, 0.23); c.beginPath(); c.moveTo(0, 0.28); c.lineTo(-0.1, 0.48); c.lineTo(0.1, 0.48); c.fill(); for (const x of [-0.22, -0.07, 0.08, 0.23]) c.fillRect(x - 0.012, 0.62, 0.03, 0.25); });
  c.strokeStyle = D[2]; c.globalAlpha = name === 'pirate' ? 0.35 : 0.6; c.lineWidth = 3; for (const v of [0.13, 0.29, 0.44, 0.6, 0.76, 0.9]) { c.beginPath(); c.moveTo(0, (1 - v) * H - 20); c.quadraticCurveTo(W / 2, (1 - v) * H + 26, W, (1 - v) * H); c.stroke(); } c.globalAlpha = 1;
  c.lineWidth = 30; c.beginPath(); c.moveTo(W, H); c.lineTo(W, 0); c.stroke(); c.lineWidth = 22; c.beginPath(); c.moveTo(0, H - 8); c.lineTo(W, H - 8); c.stroke();
}
export function sailMaterial(kind, plain = false, cloth = 'white', kite = false) { // white: the sails the real boat has
  const map = canvasTex(1024, 2048, (c, W, H) => {
    const main = kind === 'main'; if (DYE[cloth]) return paint(c, W, H, cloth, main); c.fillStyle = main ? '#e9ecee' : kite ? '#f0e6cc' : '#ddd3b8'; c.fillRect(0, 0, W, H);
    const X = u => u * W, Y = v => (1 - v) * H; c.lineCap = 'round';
    // fine scrim of the laminate
    c.globalAlpha = main ? 0.10 : 0.3; c.strokeStyle = main ? '#8f9aa3' : '#7d7458'; c.lineWidth = 1; for (let i = 0; i < 260; i++) { c.beginPath(); c.moveTo(0, i * 8); c.lineTo(W, i * 8 + (main ? 22 : -30)); c.stroke(); } for (let i = 0; i < 110; i++) { c.beginPath(); c.moveTo(i * 10, 0); c.lineTo(i * 10 + 24, H); c.stroke(); } c.globalAlpha = 1;
    if (plain) return;
    // load lines fanning from the corners
    c.strokeStyle = main ? 'rgba(120,132,142,.42)' : 'rgba(96,86,62,.55)'; c.lineWidth = 2; for (let i = 0; i < 13; i++) { const k = i / 12; c.beginPath(); c.moveTo(X(1), Y(0)); c.quadraticCurveTo(X(0.75 - 0.3 * k), Y(0.12 + k * 0.32), X(k < 0.5 ? 0 : (k - 0.5) * 1.6), Y(k < 0.5 ? 0.06 + k * 0.6 : 0.96)); c.stroke(); } for (let i = 0; i < 6; i++) { c.beginPath(); c.moveTo(X(0), Y(0)); c.lineTo(X(0.9), Y(0.08 + i * 0.13)); c.stroke(); }
    const tape = (v, w, col) => { c.strokeStyle = col; c.lineWidth = w; c.beginPath(); c.moveTo(X(0), Y(v + 0.012)); c.quadraticCurveTo(X(0.5), Y(v - 0.016), X(1), Y(v - 0.006)); c.stroke(); };
    const cream = main ? '#f6f7f5' : '#efe6cb', blue = '#23408f', dot = (u, v, r, col) => { c.fillStyle = col; c.beginPath(); c.ellipse(X(u), Y(v), r * (main ? 2 : 1.5), r, 0, 0, 7); c.fill(); }, fan = (u, v, r, n, a0, a1, col, w = 2) => { c.strokeStyle = col; c.lineWidth = w; for (let i = 0; i <= n; i++) { const a = a0 + (a1 - a0) * i / n; c.beginPath(); c.moveTo(X(u), Y(v)); c.lineTo(X(u) + Math.cos(a) * r * 1.8, Y(v) - Math.sin(a) * r); c.stroke(); } }, patch = (u, v, r, col) => { c.fillStyle = col; c.beginPath(); c.ellipse(X(u), Y(v), r * 1.8, r, 0, 0, 7); c.fill(); };
    if (main) {
      // two reefs: a clear band with eyelets, and a stiff patch where each one pulls at the leech
      for (const v of [0.125, 0.29]) { tape(v, 26, 'rgba(250,251,250,.9)'); for (const u of [0.14, 0.32, 0.5, 0.68, 0.84]) dot(u, v - 0.004, 3, '#7e868c'); patch(0, v, 60, 'rgba(250,251,250,.8)'); patch(1, v + 0.005, 125, 'rgba(250,251,250,.8)'); fan(1, v + 0.005, 125, 7, Math.PI * 0.6, Math.PI * 1.4, 'rgba(120,130,140,.5)'); }
      // five battens running in from the leech, a little downhill
      for (const v of [0.17, 0.35, 0.56, 0.7, 0.85]) { const l = 0.4 + 0.12 * v; for (const [w, col] of [[26, 'rgba(120,130,138,.35)'], [21, '#fafbf9']]) { c.strokeStyle = col; c.lineWidth = w; c.beginPath(); c.moveTo(X(1), Y(v + 0.012)); c.lineTo(X(1 - l), Y(v - 0.012)); c.stroke(); } dot(1 - l, v - 0.012, 17, '#fafbf9'); }
      for (const v of [0.262, 0.52, 0.752]) { tape(v, 10, blue); for (const u of [0.2, 0.47, 0.7]) { const y = v - 0.024; dot(u, y, 6, '#b3202c'); c.strokeStyle = '#c4303a'; c.lineWidth = 3; c.beginPath(); c.moveTo(X(u), Y(y)); c.lineTo(X(u + 0.055), Y(y) - 8); c.stroke(); } }
    } else if (kite) {
      // panels that fan out from the three corners
      const seam = 'rgba(190,122,52,.6)'; fan(0, 0, 900, 6, 0.12, 1.5, seam, 3); fan(1, 0, 900, 6, Math.PI - 1.5, Math.PI - 0.12, seam, 3); fan(0.5, 1, 900, 6, -Math.PI * 0.72, -Math.PI * 0.28, seam, 3); for (const v of [0.22, 0.4, 0.56, 0.74]) tape(v, 4, seam);
    } else {
      for (const v of [0.23, 0.475, 0.74]) { tape(v + 0.018, 26, cream); tape(v, 9, blue); } c.strokeStyle = cream; c.lineWidth = 26; c.beginPath(); c.moveTo(X(0.52), Y(0.235)); c.lineTo(X(0.5), Y(0)); c.stroke();
      for (const [u, v] of [[0.1, 0.212], [0.3, 0.208], [0.46, 0.204]]) for (const d of [0, 0.008]) dot(u, v - d, 6, blue);
      dot(0.17, 0.18, 34, '#c79b4b'); dot(0.17, 0.18, 28, '#cfe0ea'); // the window the helmsman looks through
      dot(0.88, 0.25, 24, 'rgba(214,178,98,.75)'); c.save(); c.translate(X(0.68), Y(0.262)); c.scale(1.7, 1); c.fillStyle = blue; c.font = '700 44px "Barlow Condensed", "Arial Narrow", sans-serif'; c.textAlign = 'center'; c.fillText('H1', 0, 0); c.restore();
    }
    // corner patches and edge tapes
    for (const [u, v, a0, a1] of [[0, 0, 0, 1.57], [1, 0, 1.57, 3.14], [0.5, 1, -2.4, -0.7]]) { patch(u, v, main ? 165 : 150, main ? 'rgba(250,250,248,.75)' : 'rgba(228,208,158,.75)'); fan(u, v, main ? 165 : 150, 6, a0, a1, main ? 'rgba(120,130,140,.45)' : 'rgba(150,112,52,.55)'); }
    c.fillStyle = cream; c.fillRect(0, 0, main ? 26 : 34, H); c.fillRect(W - 24, 0, 24, H); c.fillRect(0, H - 22, W, 22);
    if (!kite) { const u = main ? 0.09 : 0.2, v = 0.055; dot(u, v, 22, '#1f55a5'); c.fillStyle = '#fff'; c.fillRect(X(u) - 40, Y(v) - 2, 80, 4); } // the sailmaker's badge
  });
  return std({ map, side: THREE.DoubleSide, roughness: 0.55, metalness: 0 }, glow);
}
// Sail number, readable on each side
function numberTex(text, ink) { return canvasTex(512, 512, (c, W, H) => { c.fillStyle = ink; c.textAlign = 'center'; c.textBaseline = 'middle'; c.font = '700 235px "Barlow Condensed", "Arial Narrow", sans-serif'; const L = text.split('\n').map(s => s.split('').join('\u200a')), k = Math.min(1.35, 480 / Math.max(...L.map(s => c.measureText(s).width))); L.forEach((s, i) => { c.save(); c.translate(W / 2, H * (0.27 + i * 0.47)); c.scale(k, 1); c.fillText(s, 0, 0); c.restore(); }); }); }

export class Sail {
  constructor({ kind, tack, head, P, E, mat, number = 'SLO\n772', ink = '#1f4fa3', roach = 0.17, top = 0, kite = false, J = 0 }) { // roach: how round the back edge is, top: width of a square head, kite: a balloon that flies free of the stay, J: from the front corner to the mast
    Object.assign(this, { kind, tack, head, P, E, roach, top, kite }); this.nu = 14; this.nv = 22; this.over = J ? E / J : 1; this.cut = kite ? 0.23 : 0.115; this.rows = Array.from({ length: this.nv + 1 }, () => ({ c: 0, d: 0 })); this.probe = Array.from({ length: 5 }, () => ({ aoa: 0, luff: 0, stall: 0, V: 0 })); const n = (this.nu + 1) * (this.nv + 1); this.pos = new Float32Array(n * 3); const uv = [], idx = [];
    for (let j = 0; j <= this.nv; j++) for (let i = 0; i <= this.nu; i++) uv.push(i / this.nu, j / this.nv);
    for (let j = 0; j < this.nv; j++) for (let i = 0; i < this.nu; i++) { const a = j * (this.nu + 1) + i, b = a + 1, c = a + this.nu + 1, d = c + 1; idx.push(a, b, c, b, d, c); }
    const g = this.geo = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(this.pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 5, 0), 12);
    this.mesh = new THREE.Mesh(g, mat); this.mesh.castShadow = true; this.mesh.frustumCulled = false;
    if ((kind === 'main' || kite) && number) { // two patches that ride on the cloth
      const m = std({ map: numberTex(number, ink), transparent: true, roughness: 0.6, side: THREE.FrontSide, polygonOffset: true, polygonOffsetFactor: -3 }); this.nums = [1, -1].map(s => { const q = new THREE.BufferGeometry(); q.setAttribute('position', new THREE.BufferAttribute(new Float32Array(75), 3)); const U = [], I = []; for (let j = 0; j < 5; j++) for (let i = 0; i < 5; i++) U.push(s > 0 ? 1 - i / 4 : i / 4, j / 4); for (let j = 0; j < 4; j++) for (let i = 0; i < 4; i++) { const a = j * 5 + i; s > 0 ? I.push(a, a + 5, a + 1, a + 1, a + 5, a + 6) : I.push(a, a + 1, a + 5, a + 1, a + 6, a + 5); } q.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); q.setIndex(I); const me = new THREE.Mesh(q, m); me.frustumCulled = false; this.mesh.add(me); return { me, s }; });
    }
  }
  // torn, 0 whole .. 3 in ribbons: gaps along the seams, from the leech inwards, and panels that are simply gone
  rip(l) {
    this.torn = l;
    const all = this.whole ||= Array.from(this.geo.index.array); if (!l) this.geo.setIndex(all); else { const { nu, nv } = this, out = []; for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const h = Math.abs(Math.sin(j * 12.9 + i * 4.1)), u = i / nu, seam = j % 6 === 3, gone = seam && u > 1 - 0.34 * l - 0.1 * h || l > 1 && (j % 6 === 4 || j % 6 === 2) && u > 1.25 - 0.3 * l + 0.15 * h || l > 2 && u > 0.2 && h > 0.62; if (!gone) out.push(...all.slice((j * nu + i) * 6, (j * nu + i) * 6 + 6)); } this.geo.setIndex(out); }
    if (this.nums) for (const n of this.nums) n.me.visible = l < 2;
  }
  // Where a spot on the cloth is in this frame, u 0 front edge .. 1 back edge, v 0 foot .. 1 head. Call after update()
  at(u, v, out = [0, 0, 0]) {
    const { nu, nv, pos: P } = this, x = clamp(u, 0, 1) * nu, y = clamp(v, 0, 1) * nv, i = Math.min(nu - 1, x | 0), j = Math.min(nv - 1, y | 0), a = x - i, b = y - j, k = (j * (nu + 1) + i) * 3, l = k + (nu + 1) * 3;
    for (let n = 0; n < 3; n++) out[n] = (P[k + n] * (1 - a) + P[k + 3 + n] * a) * (1 - b) + (P[l + n] * (1 - a) + P[l + 3 + n] * a) * b; return out;
  }
  // and which way it faces there: the side that looks to starboard
  normal(u, v, out = [0, 0, 0]) {
    const N = this.geo.attributes.normal.array, i = Math.round(clamp(u, 0, 1) * this.nu), j = Math.round(clamp(v, 0, 1) * this.nv), k = (j * (this.nu + 1) + i) * 3; out[0] = -N[k]; out[1] = -N[k + 1]; out[2] = -N[k + 2]; return out;
  }

  // sim: what the wind does (sim.flow, js/aero.js) and how the sail is cut (sim.shape, js/trim.js). raise 0..1, ang: the foot off the centreline in degrees, + to port, the way the boom goes with the wind from starboard
  update(sim, raise, ang, t) {
    const dt = this.t == null ? 0 : clamp(t - this.t, 0, 0.05), cold = this.t == null || Math.abs(t - this.t) > 1.5; this.t = t; this.mesh.visible = raise > 0.03; if (!this.mesh.visible) { this.t = null; return; }
    const { kind, kite, nu, nv, rows } = this, main = kind === 'main', s = sim.s, h = sim.shape?.[kind] || PLAIN[kind], F = sim.flow, side = s.side || 1, near = Math.abs(s.awa || 0) * 57.2958;
    // what the wind does at a few heights, in between it is interpolated
    let V = 0, luff = 0; for (let i = 0; i < 5; i++) { const o = this.probe[i]; if (F) F.at(kind, i / 4, o); else { o.aoa = s[kind + 'Aoa'] ?? 14; o.luff = 0; o.stall = 0; o.V = s.aws || 0; } V += o.V / 5; luff += loose(o.luff, o.aoa) / 5; }
    // The gennaker goes round the front of its own stay in a gybe, never through the mast. Other sails go where the foot goes
    if (kite) { let a = cold ? ang : this.ang ?? ang; if (cold) this.turn = 0; else if (!this.turn && a * ang < 0 && Math.abs(a) > 15 && Math.abs(ang) > 4) this.turn = Math.sign(a); if (this.turn) { a += this.turn * 115 * dt; if (a * this.turn >= 360 - Math.abs(ang) || a * ang > 0 && Math.abs(a) <= 180) { if (Math.abs(a) > 180) a -= this.turn * 360; this.turn = 0; } } else a += (ang - a) * Math.min(1, dt * 5); this.ang = ang = a; }
    // A loose sail waves like a flag: the wave runs aft with the wind, so a small sail in a strong wind shakes fast
    this.ph = ((this.ph || 0) + dt * 6.2832 * clamp(0.42 * V / (this.E * 0.62), 0.25, 3.6)) % 628.3185; const ph = this.ph, loud = Math.min(1, V / 6.5);
    // a main let out behind a hard jib gets the jib's wind on the back of its front edge
    const slot = main && s.jib > 0.6 && F && near < 75 ? ease(1, 13, Math.abs(ang) - Math.abs(s.clew)) * (1 - (F.jib?.luff || 0)) * Math.min(1, V / 4) * 0.55 : 0;
    const sway = (s.p || 0) * 5, lean = 2.2 * Math.sin(s.roll || 0), soft = main ? 0.9 : kite ? 1.7 : 0.7, w = clamp(V * 1.6 / (this.E * 0.5), 3, 11), deep = kite ? ease(110, 150, near) : 0;
    const crush = main || kite || this.over <= 1 ? 1 : 1 / this.over + (1 - 1 / this.over) * ease(5, 14, Math.abs(ang)); // a big genoa bunches up in front of the mast on its way across
    const P = this.pos; let k = 0;
    for (let j = 0; j <= nv; j++) {
      const v = j / nv, q = v * 4, i0 = Math.min(3, q | 0), f = q - i0, a = this.probe[i0], b = this.probe[i0 + 1], mix = n => a[n] + (b[n] - a[n]) * f, R = rows[j]; const aoa = mix('aoa'); let l = loose(mix('luff'), aoa); const st = mix('stall'), U = mix('V');
      // which way it bellies and how full: wind against the weight of the cloth, and a bit of swing. Battens hold the last shape until the wind really turns
      const air = side * Math.sign(aoa) * (1 - l) * Math.min(1, Math.abs(aoa) / 5), roll = sway * (0.3 + v), push = 0.8 * U * U * air + 0.8 * roll * Math.abs(roll) - lean + (main ? 0.7 * Math.sign(R.c || side) : 0), want = push / (Math.abs(push) + soft);
      if (cold) { R.c = want; R.d = 0; } else { const near = (rows[Math.max(0, j - 1)].c + rows[Math.min(nv, j + 1)].c) / 2; /* the cloth above and below pulls along */ R.d += ((want - R.c + 1.6 * (near - R.c)) * w * w - 1.4 * w * R.d) * dt; R.c = clamp(R.c + R.d * dt, -1.25, 1.25); } const c = R.c, C = Math.min(1, Math.abs(c));
      // front edge, length of the cloth from front to back, and how that lies across the boat
      let lx, ly, len, x0 = 0; const y = v * raise;
      if (main) { lx = this.tack[0]; ly = this.tack[1] + this.P * y; len = this.E * ((1 - v) * (0.96 - this.top) + 0.04 + this.top + this.roach * Math.sin(Math.PI * Math.pow(v, 0.9))); }
      else { lx = this.tack[0] + (this.head[0] - this.tack[0]) * y; ly = this.tack[1] + (this.head[1] - this.tack[1]) * y; if (kite) { const e = Math.sin(Math.PI * v) * C; len = this.E * ((1 - v) * 0.94 + 0.03 + 0.34 * Math.sin(Math.PI * Math.pow(v, 0.85))); lx += 0.75 * e; x0 = Math.sign(c) * e * (1.1 * deep - 0.35); } else len = this.E * (1.015 - v - 0.05 * Math.sin(Math.PI * v)); }
      const fold = kite ? 0.72 + 0.28 * C : crush, dep = h.depth * (main ? 0.92 + 0.2 * v * (1 - v) * 4 : 1) * c, g = (ang + h.twist * v * c) / 57.2958, cb = Math.cos(g), sb = Math.sin(g);
      // luffing starts as a dent behind the front edge and spreads aft until all of it shakes
      if (l < 0.02) l = 0; const flag = ease(0.3, 0.95, l), slack = main ? ease(0, 0.18, v) : 0.3 + 0.7 * ease(0, 0.35, v), dent = Math.max(l * (1 - 0.6 * flag), slot * (1 - ease(0.45, 0.8, v)) * (1 - 0.6 * v)), dx = kite ? 0.14 + 0.5 * l : 0.24 + 0.5 * dent, dd = -Math.sign(c) * (h.depth * C * 1.25 + 0.012) * dent * (0.72 + 0.28 * Math.sin(ph * 1.7 + v * 5));
      const amp = (main ? 0.085 : kite ? 0.12 : 0.14) * flag * loud * slack, amp2 = (main ? 0.03 : 0.06) * flag * loud * slack, hum = st * 0.011 * loud * slack, buzz = 0.0035 * loud * (1 - flag) * C * slack, cr = crush < 1 && !main ? (1 - crush) * 0.45 : 0, p = h.draft, ds = len * (1 + 2.67 * this.cut * this.cut) / nu, sag = kite ? (1 - C) * 0.42 * (1 - v) : 0, up = main ? 0 : kite ? 0 : 0.1 + 0.014 * Math.max(0, h.twist - 8);
      let along = 0, was = 0;
      for (let i = 0; i <= nu; i++) {
        const u = i / nu; let d = dep * (u < p ? u * (2 * p - u) / (p * p) : (1 - 2 * p + 2 * p * u - u * u) / ((1 - p) * (1 - p)));
        if (dent > 0 && u < dx) { const z = Math.sin(Math.PI * u / dx); d += dd * z * z; }
        if (flag > 0) d += u * (0.35 + 0.65 * u) * (amp * Math.sin(u * 5.6 - ph + v * 3.2) + amp2 * Math.sin(u * 11 - ph * 2.3 - v * 7));
        d += u * hum * Math.sin(ph * 0.7 + v * 4 + u * 2) + buzz * u ** 6 * Math.sin(ph * 6 + v * 21); if (cr) d += cr * 0.22 * Math.sin(u * 12 + v * 2) * u;
        d *= len; if (i) { const e = d - was; along += Math.sqrt(Math.max(ds * ds - e * e, ds * ds * 0.06)) * fold; } was = d; // the cloth does not stretch: what goes into the belly comes off the length
        P[k++] = -along * sb - d * cb + x0 * (1 - u); P[k++] = ly + up * u * (1 - v) - sag * along; P[k++] = -(lx - along * cb + d * sb);
      }
    }
    this.fill = Math.abs(rows[nv >> 1].c) * (1 - luff); this.shake = ease(0.3, 0.95, luff) * loud;
    this.geo.attributes.position.needsUpdate = true; this.geo.computeVertexNormals();
    if (this.nums) for (const { me, s } of this.nums) { const A = me.geometry.attributes.position, v0 = kite ? (s > 0 ? 0.6 : 0.49) : s > 0 ? 0.555 : 0.405, u0 = kite ? 0.3 : 0.48, p = this._p ||= [0, 0, 0], n = this._n ||= [0, 0, 0]; let q = 0; for (let j = 0; j < 5; j++) for (let i = 0; i < 5; i++) { const u = u0 + i / 4 * 0.42, v = v0 + j / 4 * 0.095; this.at(u, v, p); this.normal(u, v, n); for (let m = 0; m < 3; m++) A.array[q++] = p[m] + s * 0.012 * n[m]; } A.needsUpdate = true; me.geometry.computeVertexNormals(); }
  }
}
