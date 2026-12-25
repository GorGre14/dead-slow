import * as THREE from 'three';
import { std, canvasTex } from './kit.js';
import { stickers } from './tales.js';

// Backlit sailcloth: sun on the far side glows through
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
    const main = kind === 'main'; if (DYE[cloth]) { paint(c, W, H, cloth, main); if (!kite && !plain) stickers(c, W, H, main); return; } c.fillStyle = main ? '#e9ecee' : kite ? '#f0e6cc' : '#ddd3b8'; c.fillRect(0, 0, W, H);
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
      for (const v of [0.262, 0.52, 0.752]) tape(v, 10, blue); stickers(c, W, H, true);
    } else if (kite) {
      // panels that fan out from the three corners
      const seam = 'rgba(190,122,52,.6)'; fan(0, 0, 900, 6, 0.12, 1.5, seam, 3); fan(1, 0, 900, 6, Math.PI - 1.5, Math.PI - 0.12, seam, 3); fan(0.5, 1, 900, 6, -Math.PI * 0.72, -Math.PI * 0.28, seam, 3); for (const v of [0.22, 0.4, 0.56, 0.74]) tape(v, 4, seam);
    } else {
      for (const v of [0.23, 0.475, 0.74]) { tape(v + 0.018, 26, cream); tape(v, 9, blue); } c.strokeStyle = cream; c.lineWidth = 26; c.beginPath(); c.moveTo(X(0.52), Y(0.235)); c.lineTo(X(0.5), Y(0)); c.stroke();
      dot(0.17, 0.18, 34, '#c79b4b'); dot(0.17, 0.18, 28, '#cfe0ea'); stickers(c, W, H, false); // the window the helmsman looks through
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
  constructor({ kind, tack, head, P, E, mat, number = 'SLO\n772', ink = '#1f4fa3', roach = 0.17, top = 0, kite = false }) { // roach: how round the back edge is, top: width of a square head, kite: a balloon that flies free of the stay
    Object.assign(this, { kind, tack, head, P, E, roach, top, kite }); this.nu = 12; this.nv = 22; const n = (this.nu + 1) * (this.nv + 1); this.pos = new Float32Array(n * 3); const uv = [], idx = [];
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
    const all = this.whole ||= Array.from(this.geo.index.array); if (!l) this.geo.setIndex(all); else { const { nu, nv } = this, out = []; for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const h = Math.abs(Math.sin(j * 12.9 + i * 4.1)), u = i / nu, seam = j % 6 === 3, gone = seam && u > 1 - 0.34 * l - 0.1 * h || l > 1 && (j % 6 === 4 || j % 6 === 2) && u > 1.25 - 0.3 * l + 0.15 * h || l > 2 && u > 0.2 && h > 0.62; if (!gone) out.push(...all.slice((j * nu + i) * 6, (j * nu + i) * 6 + 6)); } this.geo.setIndex(out); }
    if (this.nums) for (const n of this.nums) n.me.visible = l < 2;
  }
  point(u, v, o) {
    const { E, kind } = this, S = o.side; let lx, ly, c;
    if (kind === 'main') { lx = this.tack[0]; ly = this.tack[1] + this.P * o.raise * v; c = E * ((1 - v) * (0.96 - this.top) + 0.04 + this.top + this.roach * Math.sin(Math.PI * Math.pow(v, 0.9))); }
    else if (this.kite) { const k = v * o.raise; lx = this.tack[0] + (this.head[0] - this.tack[0]) * k + 0.75 * Math.sin(Math.PI * v) * o.fill; ly = this.tack[1] + (this.head[1] - this.tack[1]) * k; c = E * ((1 - v) * 0.94 + 0.03 + 0.34 * Math.sin(Math.PI * Math.pow(v, 0.85))); }
    else { const k = v * o.raise; lx = this.tack[0] + (this.head[0] - this.tack[0]) * k; ly = this.tack[1] + (this.head[1] - this.tack[1]) * k; c = E * ((1 - v) * 1.0 + 0.015 - 0.05 * Math.sin(Math.PI * v)); }
    const tw = kind === 'main' ? 13 : 16, b = (Math.abs(o.ang) + tw * v * o.fill) / 57.2958, cb = Math.cos(b), sb = Math.sin(b);
    const camber = c * (kind === 'main' ? 0.105 : this.kite ? 0.27 : 0.12) * Math.sin(Math.PI * Math.pow(u, 0.72)) * o.fill, fl = (1 - o.fill) * Math.min(1, o.wind / 7), fw = c * 0.085 * fl * u * Math.sin(u * 7.5 - o.t * 13 + v * 6) + c * 0.05 * fl * u * Math.sin(u * 13 - o.t * 21 - v * 9);
    const d = camber + fw, fwd = lx - c * u * cb + d * sb, lat = -S * (c * u * sb) - S * d * cb; return [lat, ly + (kind === 'jib' ? 0.1 * u * (1 - v) : 0), -fwd];
  }
  at(u, v, o) { const { nu, nv, pos } = this, a = u * nu, b = v * nv, i = Math.min(nu - 1, a | 0), j = Math.min(nv - 1, b | 0), f = a - i, g = b - j, w = nu + 1, r = []; for (let k = 0; k < 3; k++) { const q = (x, y) => pos[(y * w + x) * 3 + k]; r.push((q(i, j) * (1 - f) + q(i + 1, j) * f) * (1 - g) + (q(i, j + 1) * (1 - f) + q(i + 1, j + 1) * f) * g); } return o.set(...r); }
  normal(u, v, o) { const A = this.geo.attributes.normal.array, i = (Math.round(v * this.nv) * (this.nu + 1) + Math.round(u * this.nu)) * 3; o.set(A[i], A[i + 1], A[i + 2]); return o.x < 0 ? o.negate() : o; }
  update(raise, ang, aoa, side, wind, t) {
    this.mesh.visible = raise > 0.03; if (!this.mesh.visible) return; const o = { raise, ang, side, wind, t, fill: Math.min(1, Math.max(0.0, (aoa - 1) / 11)) }; this.fill = (this.fill ?? 0) + (o.fill - (this.fill ?? 0)) * 0.12; o.fill = this.fill;
    let k = 0; for (let j = 0; j <= this.nv; j++) for (let i = 0; i <= this.nu; i++) { const p = this.point(i / this.nu, j / this.nv, o); this.pos[k++] = p[0]; this.pos[k++] = p[1]; this.pos[k++] = p[2]; }
    this.geo.attributes.position.needsUpdate = true; this.geo.computeVertexNormals();
    if (this.nums) for (const { me, s } of this.nums) { const A = me.geometry.attributes.position, v0 = this.kite ? (s > 0 ? 0.6 : 0.49) : s > 0 ? 0.555 : 0.405, u0 = this.kite ? 0.3 : 0.48; let q = 0; for (let j = 0; j < 5; j++) for (let i = 0; i < 5; i++) { const p = this.point(u0 + i / 4 * 0.42, v0 + j / 4 * 0.095, o); A.array[q++] = p[0] + s * 0.012; A.array[q++] = p[1]; A.array[q++] = p[2]; } A.needsUpdate = true; me.geometry.computeVertexNormals(); }
  }
}
