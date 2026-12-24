import * as THREE from 'three';
import { std, canvasTex } from './kit.js';

// Backlit sailcloth: sun on the far side glows through
const glow = s => { s.fragmentShader = s.fragmentShader.replace('gl_FragColor.rgb = airy(gl_FragColor.rgb);', 'vec3 wn = normalize(normal) * mat3(viewMatrix); gl_FragColor.rgb += diffuseColor.rgb * uSunGlow * max(0.0, -dot(wn, uSunDir)) * 0.5; gl_FragColor.rgb = airy(gl_FragColor.rgb);'); };
glow.key = 'glow';

export function sailMaterial(kind, plain = false) {
  const map = canvasTex(1024, 2048, (c, W, H) => {
    const main = kind === 'main'; c.fillStyle = main ? '#e6e9ea' : '#cfc9b7'; c.fillRect(0, 0, W, H);
    const X = u => u * W, Y = v => (1 - v) * H; c.lineCap = 'round';
    // fine scrim of the laminate
    c.globalAlpha = main ? 0.10 : 0.3; c.strokeStyle = main ? '#8f9aa3' : '#7d7458'; c.lineWidth = 1; for (let i = 0; i < 260; i++) { c.beginPath(); c.moveTo(0, i * 8); c.lineTo(W, i * 8 + (main ? 22 : -30)); c.stroke(); } for (let i = 0; i < 110; i++) { c.beginPath(); c.moveTo(i * 10, 0); c.lineTo(i * 10 + 24, H); c.stroke(); } c.globalAlpha = 1;
    if (plain) return;
    // load lines fanning from the corners
    c.strokeStyle = main ? 'rgba(120,132,142,.42)' : 'rgba(96,86,62,.55)'; c.lineWidth = 2; for (let i = 0; i < 13; i++) { const k = i / 12; c.beginPath(); c.moveTo(X(1), Y(0)); c.quadraticCurveTo(X(0.75 - 0.3 * k), Y(0.12 + k * 0.32), X(k < 0.5 ? 0 : (k - 0.5) * 1.6), Y(k < 0.5 ? 0.06 + k * 0.6 : 0.96)); c.stroke(); } for (let i = 0; i < 6; i++) { c.beginPath(); c.moveTo(X(0), Y(0)); c.lineTo(X(0.9), Y(0.08 + i * 0.13)); c.stroke(); }
    const tape = (v, w, col) => { c.strokeStyle = col; c.lineWidth = w; c.beginPath(); c.moveTo(X(0), Y(v + 0.012)); c.quadraticCurveTo(X(0.5), Y(v - 0.016), X(1), Y(v - 0.006)); c.stroke(); };
    const cream = main ? '#f6f7f5' : '#ebe3c8';
    if (main) {
      for (const v of [0.13, 0.29, 0.44, 0.6, 0.76]) { c.fillStyle = cream; c.fillRect(X(0.52), Y(v) - 13, X(0.48), 26); c.beginPath(); c.moveTo(X(0.5), Y(v)); c.arc(X(0.55), Y(v), 27, 0, 7); c.fill(); }
      for (const v of [0.1, 0.23]) tape(v, 24, '#f4f5f3'); for (const v of [0.262, 0.52, 0.745]) tape(v, 9, '#23489a');
      for (const u of [0.18, 0.42, 0.66]) for (const v of [0.27, 0.53]) { c.fillStyle = u > 0.5 ? '#11804a' : '#c22b2b'; c.fillRect(X(u), Y(v), 26, 4); }
    } else {
      tape(0.24, 46, cream); tape(0.232, 8, '#3a4a86'); tape(0.57, 34, cream); tape(0.56, 7, '#3a4a86'); tape(0.81, 9, '#3a4a86'); c.fillStyle = cream; c.beginPath(); c.arc(X(0.62), Y(0.24), 46, 0, 7); c.fill(); c.strokeStyle = cream; c.lineWidth = 30; c.beginPath(); c.moveTo(X(0.52), Y(0.24)); c.lineTo(X(0.5), Y(0)); c.stroke();
    }
    // corner patches and edge tapes
    c.strokeStyle = cream; c.lineWidth = 34; for (const [u, v] of [[0, 0], [1, 0]]) { c.fillStyle = main ? 'rgba(250,250,248,.75)' : 'rgba(224,214,184,.7)'; c.beginPath(); c.ellipse(X(u), Y(v), 260, 230, 0, 0, 7); c.fill(); if (!main) { c.lineWidth = 16; c.stroke(); } }
    c.fillStyle = cream; c.fillRect(0, 0, main ? 26 : 34, H); c.fillRect(W - 24, 0, 24, H); c.fillRect(0, H - 22, W, 22);
    c.fillStyle = '#1f55a5'; c.beginPath(); c.arc(X(main ? 0.09 : 0.24), Y(0.055), 24, 0, 7); c.fill();
  });
  return std({ map, side: THREE.DoubleSide, roughness: 0.55, metalness: 0 }, glow);
}
// Sail number, readable on each side
function numberTex(text) { return canvasTex(512, 512, (c, W, H) => { c.fillStyle = '#1f4fa3'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.font = '700 250px "Barlow Condensed", "Arial Narrow", sans-serif'; c.save(); c.scale(1.12, 1); text.split('\n').forEach((t, i) => c.fillText(t.split('').join('\u200a'), W / 2 / 1.12, H * (0.27 + i * 0.47))); c.restore(); }); }

export class Sail {
  constructor({ kind, tack, head, P, E, mat, number = 'SLO\n772' }) {
    Object.assign(this, { kind, tack, head, P, E }); this.nu = 12; this.nv = 22; const n = (this.nu + 1) * (this.nv + 1); this.pos = new Float32Array(n * 3); const uv = [], idx = [];
    for (let j = 0; j <= this.nv; j++) for (let i = 0; i <= this.nu; i++) uv.push(i / this.nu, j / this.nv);
    for (let j = 0; j < this.nv; j++) for (let i = 0; i < this.nu; i++) { const a = j * (this.nu + 1) + i, b = a + 1, c = a + this.nu + 1, d = c + 1; idx.push(a, b, c, b, d, c); }
    const g = this.geo = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(this.pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 5, 0), 12);
    this.mesh = new THREE.Mesh(g, mat); this.mesh.castShadow = true; this.mesh.frustumCulled = false;
    if (kind === 'main' && number) { // two patches that ride on the cloth
      const m = std({ map: numberTex(number), transparent: true, roughness: 0.6, side: THREE.FrontSide, polygonOffset: true, polygonOffsetFactor: -3 }); this.nums = [1, -1].map(s => { const q = new THREE.BufferGeometry(); q.setAttribute('position', new THREE.BufferAttribute(new Float32Array(75), 3)); const U = [], I = []; for (let j = 0; j < 5; j++) for (let i = 0; i < 5; i++) U.push(s > 0 ? 1 - i / 4 : i / 4, j / 4); for (let j = 0; j < 4; j++) for (let i = 0; i < 4; i++) { const a = j * 5 + i; s > 0 ? I.push(a, a + 5, a + 1, a + 1, a + 5, a + 6) : I.push(a, a + 1, a + 5, a + 1, a + 6, a + 5); } q.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); q.setIndex(I); const me = new THREE.Mesh(q, m); me.frustumCulled = false; this.mesh.add(me); return { me, s }; });
    }
  }
  // torn, 0 whole .. 3 in ribbons: gaps along the seams, from the leech inwards, and panels that are simply gone
  rip(l) {
    const all = this.whole ||= Array.from(this.geo.index.array); if (!l) this.geo.setIndex(all); else { const { nu, nv } = this, out = []; for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const h = Math.abs(Math.sin(j * 12.9 + i * 4.1)), u = i / nu, seam = j % 6 === 3, gone = seam && u > 1 - 0.34 * l - 0.1 * h || l > 1 && (j % 6 === 4 || j % 6 === 2) && u > 1.25 - 0.3 * l + 0.15 * h || l > 2 && u > 0.2 && h > 0.62; if (!gone) out.push(...all.slice((j * nu + i) * 6, (j * nu + i) * 6 + 6)); } this.geo.setIndex(out); }
    if (this.nums) for (const n of this.nums) n.me.visible = l < 2;
  }
  point(u, v, o) {
    const { E, kind } = this, S = o.side; let lx, ly, c;
    if (kind === 'main') { lx = this.tack[0]; ly = this.tack[1] + this.P * o.raise * v; c = E * ((1 - v) * 0.96 + 0.04 + 0.17 * Math.sin(Math.PI * Math.pow(v, 0.9))); }
    else { const k = v * o.raise; lx = this.tack[0] + (this.head[0] - this.tack[0]) * k; ly = this.tack[1] + (this.head[1] - this.tack[1]) * k; c = E * ((1 - v) * 1.0 + 0.015 - 0.05 * Math.sin(Math.PI * v)); }
    const tw = kind === 'main' ? 13 : 16, b = (Math.abs(o.ang) + tw * v * o.fill) / 57.2958, cb = Math.cos(b), sb = Math.sin(b);
    const camber = c * (kind === 'main' ? 0.105 : 0.12) * Math.sin(Math.PI * Math.pow(u, 0.72)) * o.fill, fl = (1 - o.fill) * Math.min(1, o.wind / 7), fw = c * 0.085 * fl * u * Math.sin(u * 7.5 - o.t * 13 + v * 6) + c * 0.05 * fl * u * Math.sin(u * 13 - o.t * 21 - v * 9);
    const d = camber + fw, fwd = lx - c * u * cb + d * sb, lat = -S * (c * u * sb) - S * d * cb; return [lat, ly + (kind === 'jib' ? 0.1 * u * (1 - v) : 0), -fwd];
  }
  update(raise, ang, aoa, side, wind, t) {
    this.mesh.visible = raise > 0.03; if (!this.mesh.visible) return; const o = { raise, ang, side, wind, t, fill: Math.min(1, Math.max(0.0, (aoa - 1) / 11)) }; this.fill = (this.fill ?? 0) + (o.fill - (this.fill ?? 0)) * 0.12; o.fill = this.fill;
    let k = 0; for (let j = 0; j <= this.nv; j++) for (let i = 0; i <= this.nu; i++) { const p = this.point(i / this.nu, j / this.nv, o); this.pos[k++] = p[0]; this.pos[k++] = p[1]; this.pos[k++] = p[2]; }
    this.geo.attributes.position.needsUpdate = true; this.geo.computeVertexNormals();
    if (this.nums) for (const { me, s } of this.nums) { const A = me.geometry.attributes.position, v0 = s > 0 ? 0.6 : 0.5; let q = 0; for (let j = 0; j < 5; j++) for (let i = 0; i < 5; i++) { const p = this.point(0.24 + i / 4 * 0.42, v0 + j / 4 * 0.095, o); A.array[q++] = p[0] + s * 0.012; A.array[q++] = p[1]; A.array[q++] = p[2]; } A.needsUpdate = true; me.geometry.computeVertexNormals(); }
  }
}
