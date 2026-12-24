// What a party leaves in the air and on the water: droplets, smoke, foam where somebody went in. And the things people hold.
import * as THREE from 'three';
import { Builder, std, canvasTex } from './kit.js';

const N = 1400, RINGS = 20, rnd = (a, b) => a + Math.random() * (b - a);

// One cloud of soft round points for everything that flies. Smoke drifts with the wind, drops fall.
export class Puffs {
  constructor(group) {
    this.pos = new Float32Array(N * 3); this.look = new Float32Array(N * 4); this.v = new Float32Array(N * 3); this.p = Array.from({ length: N }, () => ({ life: 0 })); this.i = 0; this.live = 0;
    const g = this.g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(this.pos, 3).setUsage(THREE.DynamicDrawUsage)); g.setAttribute('look', new THREE.BufferAttribute(this.look, 4).setUsage(THREE.DynamicDrawUsage)); // size, alpha, 0 smoke .. 1 water, stretch
    this.mat = new THREE.ShaderMaterial({ uniforms: { uH: { value: 720 }, uLit: { value: 1 } }, transparent: true, depthWrite: false,
      vertexShader: 'attribute vec4 look; uniform float uH; varying vec4 vL; void main(){ vL = look; vec4 m = modelViewMatrix * vec4(position, 1.); vL.y *= mix(1., smoothstep(.15, 1.1, -m.z), look.z); /* drops right in front of an eye would be white plates */ gl_Position = projectionMatrix * m; gl_PointSize = clamp(look.x * projectionMatrix[1][1] * uH / max(-m.z, .1), 0., 260.); }',
      fragmentShader: 'uniform float uLit; varying vec4 vL; void main(){ vec2 q = gl_PointCoord * 2. - 1.; float d = dot(q, q); if (d > 1. || vL.y < .004) discard; float soft = mix((1. - d) * (1. - d), smoothstep(1., .55, d), vL.z), hi = vL.z * smoothstep(.35, .0, length(q - vec2(-.25, -.35))); gl_FragColor = vec4(mix(vec3(.8, .82, .86), vec3(.74, .84, .88), vL.z) * uLit + hi * .5 * uLit, vL.y * soft); }' });
    const m = this.mesh = new THREE.Points(g, this.mat); m.frustumCulled = false; m.renderOrder = 9; m.layers.set(1); m.onBeforeRender = r => { this.mat.uniforms.uH.value = (r.getRenderTarget() || r.domElement).height; }; group.add(m);
  }
  add(x, y, z, vx, vy, vz, o) { const k = this.i = (this.i + 1) % N, q = this.p[k], i = k * 3; this.pos[i] = x; this.pos[i + 1] = y; this.pos[i + 2] = z; this.v[i] = vx; this.v[i + 1] = vy; this.v[i + 2] = vz; q.life = q.T = o.T; q.r = o.r; q.grow = o.grow || 0; q.a = o.a ?? 1; q.wet = o.wet ? 1 : 0; q.floor = o.floor ?? -1e9; }
  // a body going in: a crown of water thrown up and outwards. k = 1 is a proper cannonball
  splash(x, y, z, k = 1, vx = 0, vz = 0) {
    const n = Math.round(230 * Math.min(1.6, k)); for (let i = 0; i < n; i++) { const a = rnd(0, 6.283), up = Math.random(), out = rnd(0.4, 2.3) * (1.15 - up * 0.7) * Math.sqrt(k), r = 0.32 * Math.sqrt(k); this.add(x + Math.cos(a) * r, y + 0.02, z + Math.sin(a) * r, Math.cos(a) * out + vx * 0.3, (1.3 + up * up * 4.4) * Math.sqrt(k), Math.sin(a) * out + vz * 0.3, { T: rnd(0.8, 1.7), r: 0.004 + 0.013 * Math.random() ** 2, a: 0.7, wet: true, floor: y - 0.05 }); }
    for (let i = 0; i < 16 * k; i++) { const a = rnd(0, 6.283), o = rnd(0.2, 1.1); this.add(x, y + 0.1, z, Math.cos(a) * o, rnd(0.8, 2.4) * Math.sqrt(k), Math.sin(a) * o, { T: rnd(0.5, 1.0), r: 0.12, grow: 0.5, a: 0.32, wet: true, floor: y - 0.3 }); }
  }
  spray(x, y, z, dx, dz, n = 8, k = 1) { for (let i = 0; i < n; i++) { const s = rnd(1.2, 3.4) * k, w = rnd(-0.45, 0.45); this.add(x, y, z, (dx - dz * w) * s, rnd(1.0, 2.6) * k, (dz + dx * w) * s, { T: rnd(0.5, 1.1), r: rnd(0.004, 0.011), a: 0.7, wet: true, floor: y - 0.12 }); } }
  smoke(x, y, z, vx, vy, vz, k = 1) { this.add(x, y, z, vx + rnd(-0.03, 0.03), vy + rnd(0, 0.05), vz + rnd(-0.03, 0.03), { T: rnd(1.4, 2.6) * (0.6 + 0.4 * k), r: 0.012 + 0.016 * k, grow: 0.085 + 0.05 * k, a: 0.03 + 0.37 * k }); }
  update(dt, wind, lit) {
    this.mat.uniforms.uLit.value = lit; let live = 0; for (let k = 0; k < N; k++) { const q = this.p[k], i = k * 3, l = k * 4; if (q.life <= 0) { this.look[l + 1] = 0; continue; } live++; q.life -= dt; const u = Math.max(0, q.life / q.T), v = this.v;
      if (q.wet) { v[i + 1] -= 9.81 * dt; if (this.pos[i + 1] < q.floor) q.life = 0; } else { const f = Math.min(1, dt * 2.2); v[i] += (wind[0] * 0.55 - v[i]) * f; v[i + 2] += (wind[1] * 0.55 - v[i + 2]) * f; v[i + 1] += (0.22 - v[i + 1]) * f; } // smoke is soon carried off
      this.pos[i] += v[i] * dt; this.pos[i + 1] += v[i + 1] * dt; this.pos[i + 2] += v[i + 2] * dt; this.look[l] = q.r + q.grow * (q.T - q.life); this.look[l + 1] = q.a * (q.wet ? Math.min(1, u * 3) : u * u * Math.min(1, (1 - u) * 9)); this.look[l + 2] = q.wet; }
    this.mesh.visible = live > 0 || this.live > 0; this.live = live; if (this.mesh.visible) this.g.attributes.position.needsUpdate = this.g.attributes.look.needsUpdate = true;
  }
  dispose() { this.g.dispose(); this.mat.dispose(); }
}

// White water that spreads, breaks up into lace and goes
export class Foam {
  constructor(group) {
    this.geo = new THREE.PlaneGeometry(2, 2).rotateX(-Math.PI / 2); this.all = Array.from({ length: RINGS }, () => { const m = new THREE.Mesh(this.geo, new THREE.ShaderMaterial({ uniforms: { u: { value: 1 }, k: { value: 1 }, s: { value: 0 }, lit: { value: 1 } }, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -8, polygonOffsetUnits: -8,
      vertexShader: 'varying vec2 q; void main(){ q = position.xz; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
      fragmentShader: 'varying vec2 q; uniform float u, k, s, lit; float h(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7)) + s) * 43758.5453); } float n(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(h(i), h(i + vec2(1, 0)), f.x), mix(h(i + vec2(0, 1)), h(i + 1.), f.x), f.y); } void main(){ float r = length(q); if (r > 1.) discard; float p = n(q * 7. + s) * .5 + n(q * 15. + s) * .32 + n(q * 31.) * .18, ring = smoothstep(.22, .0, abs(r - .74 - .16 * (n(q * 3. + s) - .5))), mid = smoothstep(.75, .1, r) * (1. - u); float f = max(ring * .62, mid * 1.05) * (1. - u * .45); float a = smoothstep(1. - f, 1.35 - f * .7, p + .2) * (1. - u) * k; gl_FragColor = vec4(vec3(.72, .8, .82) * lit, clamp(a, 0., .8)); }' }));
      m.visible = false; m.renderOrder = 6; m.layers.set(1); m.userData = { t: 9, T: 1 }; group.add(m); return m; }); this.i = 0;
  }
  add(x, z, r = 1.4, k = 1, T = 3.6) { const m = this.all[this.i = (this.i + 1) % RINGS]; m.position.set(x, 0, z); m.userData = { t: 0, T, r }; m.material.uniforms.k.value = k; m.material.uniforms.s.value = rnd(0, 40); m.visible = true; }
  update(dt, height, lit, flow) { for (const m of this.all) { if (!m.visible) continue; const o = m.userData, u = (o.t += dt) / o.T; if (u >= 1) { m.visible = false; continue; } m.position.x += flow[0] * dt; m.position.z += flow[1] * dt; const s = o.r * (0.3 + 0.7 * Math.pow(u, 0.45)); m.scale.set(s, 1, s); m.position.y = height(m.position.x, m.position.z) + 0.035; m.material.uniforms.u.value = u; m.material.uniforms.lit.value = lit; } }
  dispose() { this.geo.dispose(); for (const m of this.all) m.material.dispose(); }
}

// ---- things to hold. +y is up, the origin near where the fingers close, userData.grip says exactly where; top: how far above it the rim is, r: how wide it is there
let GLASS = null; const lathe = (pts, mat) => { const m = new THREE.Mesh(new THREE.LatheGeometry(pts.map(p => new THREE.Vector2(...p)), 20), mat); m.castShadow = false; return m; };
const glassMats = () => GLASS ||= { clear: std({ color: '#eef6f8', roughness: 0.05, transparent: true, opacity: 0.16, side: THREE.DoubleSide, depthWrite: false, envMapIntensity: 1.6 }), wine: std({ side: THREE.DoubleSide, color: '#6a0a20', roughness: 0.12, envMapIntensity: 1.2 }), vodka: std({ side: THREE.DoubleSide, color: '#dfeef2', roughness: 0.04, transparent: true, opacity: 0.34, depthWrite: false, envMapIntensity: 1.8 }), spritz: std({ side: THREE.DoubleSide, color: '#f0661a', roughness: 0.12, envMapIntensity: 1.2 }) };
// how the hand takes it (grips.js): how thick it is there and how far up
const GRIP = { wine: { how: 'stem', r: 0.0045, y: -0.034 }, spritz: { how: 'round', r: 0.032, y: 0.0 }, beer: { how: 'round', r: 0.0315, y: -0.012 }, cig: { how: 'cig', r: 0.004, y: -0.012 }, vape: { how: 'round', r: 0.0107, y: -0.008 }, vodka: { how: 'round', r: 0.0145, y: 0.155 }, bottle: { how: 'round', r: 0.0148, y: 0.165 }, water: { how: 'round', r: 0.0325, y: -0.01 } };
export function held(kind) {
  const G = new THREE.Group(), B = new Builder(); G.userData.kind = kind; let top = 0.1, r = 0.03;
  if (kind === 'wine') { const M = glassMats(); G.add(lathe([[0.001, -0.075], [0.032, -0.074], [0.03, -0.071], [0.004, -0.066], [0.0035, -0.01], [0.012, 0], [0.034, 0.022], [0.04, 0.045], [0.036, 0.075], [0.031, 0.098]], M.clear), lathe([[0.001, 0.004], [0.012, 0.005], [0.031, 0.024], [0.0365, 0.042], [0.0005, 0.0425]], M.wine)); top = 0.098; r = 0.031; }
  else if (kind === 'spritz') { const M = glassMats(); G.add(lathe([[0.001, -0.05], [0.029, -0.049], [0.034, 0.07]], M.clear), lathe([[0.001, -0.046], [0.027, -0.045], [0.031, 0.045], [0.0005, 0.0455]], M.spritz)); B.disc('matte', '#f59a2a', [0.02, 0.058, -0.004], [0.02, 0.058, 0.002], 0.021, 14); B.bar('gloss', '#f4f4f0', [-0.012, -0.03, 0.004], [-0.022, 0.12, 0.012], 0.0028, 0.0028, 6); top = 0.07; r = 0.034; }
  else if (kind === 'beer') { B.bar('gloss', '#5a2f0e', [0, -0.075, 0], [0, 0.045, 0], 0.0305, 0.0305, 16); B.bar('gloss', '#5a2f0e', [0, 0.045, 0], [0, 0.085, 0], 0.0305, 0.0135, 16); B.bar('gloss', '#5a2f0e', [0, 0.085, 0], [0, 0.135, 0], 0.0135, 0.0125, 14); B.bar('matte', '#f3ecd8', [0, -0.05, 0], [0, 0.025, 0], 0.0311, 0.0311, 16); B.bar('matte', '#1553b5', [0, -0.03, 0], [0, 0.004, 0], 0.0315, 0.0315, 16); top = 0.135; r = 0.012; }
  else if (kind === 'cig') { B.bar('matte', '#d79a55', [0, -0.026, 0], [0, -0.002, 0], 0.0041, 0.0041, 8); B.bar('matte', '#f7f6f2', [0, -0.002, 0], [0, 0.052, 0], 0.004, 0.004, 8); B.bar('matte', '#8f8c88', [0, 0.052, 0], [0, 0.057, 0], 0.0039, 0.003, 8); const e = new THREE.Mesh(new THREE.SphereGeometry(0.0043, 8, 6), new THREE.MeshBasicMaterial({ color: '#ff5a1c' })); e.position.y = 0.0535; G.add(e); G.userData.ember = e; top = 0.057; r = 0; }
  else if (kind === 'vape') { B.cap('gloss', '#19a7a0', [0, -0.045, 0], [0, 0.03, 0], 0.0105, 14); B.cap('gloss', '#e5508f', [0, -0.047, 0], [0, -0.018, 0], 0.0107, 14); B.bar('gloss', '#17191c', [0, 0.034, 0], [0, 0.058, 0], 0.0085, 0.0048, 14); const e = new THREE.Mesh(new THREE.SphereGeometry(0.0032, 8, 6), new THREE.MeshBasicMaterial({ color: '#123' })); e.position.set(0, 0.022, -0.0092); G.add(e); G.userData.ember = e; top = 0.058; r = 0.002; }
  else if (kind === 'vodka' || kind === 'bottle') { G.add(bottle(kind)); top = kind === 'vodka' ? 0.222 : 0.235; r = 0.013; } // drunk from the neck
  else if (kind === 'water') { const M = glassMats(); G.add(lathe([[0.001, -0.1], [0.03, -0.099], [0.032, -0.09], [0.032, 0.055], [0.028, 0.075], [0.014, 0.1], [0.013, 0.13], [0.0125, 0.142]], M.clear)); B.bar('matte', '#2f8fd0', [0, 0.0, 0], [0, 0.05, 0], 0.0326, 0.0326, 18); top = 0.142; r = 0.0125; }
  if (Object.keys(B.parts).length) G.add(B.mesh({ cast: kind === 'beer' })); G.userData.top = top; G.userData.r = r; G.userData.grip = GRIP[kind]; G.visible = false; return G;
}
// Bottles, both invented: BURJA vodka in clear glass, a red refosk in green. The origin is a third of the way up; hands take them by the neck
const label = (kind, a, b, c) => canvasTex(256, 128, (x, w, h) => { x.fillStyle = a; x.fillRect(0, 0, w, h); x.fillStyle = b; x.fillRect(0, 8, w, 5); x.fillRect(0, h - 13, w, 5); x.textAlign = 'center'; for (const u of [w * 0.25, w * 0.75]) { x.fillStyle = b; x.font = '700 40px "Barlow Condensed", sans-serif'; x.fillText(kind, u, 66); x.font = '600 18px "Barlow Condensed", sans-serif'; x.fillStyle = c; x.fillText(kind === 'BURJA' ? 'VODKA' : 'ISTRA', u, 94); } });
let TAG = null; const tags = () => TAG ||= { vodka: std({ map: label('BURJA', '#f3f6f8', '#1553b5', '#c4161c'), roughness: 0.7 }), bottle: std({ map: label('REFOŠK', '#efe6cf', '#7c1024', '#3a2c20'), roughness: 0.8 }) };
export function bottle(kind) {
  const G = new THREE.Group(), M = glassMats(), v = kind === 'vodka', wrap = (r, y, h) => { const m = new THREE.Mesh(new THREE.CylinderGeometry(r, r, h, 24, 1, true), tags()[kind]); m.position.y = y; m.castShadow = false; G.add(m); };
  if (v) { G.add(lathe([[0.001, -0.085], [0.039, -0.084], [0.041, -0.078], [0.041, 0.075], [0.034, 0.098], [0.0145, 0.112], [0.0135, 0.21], [0.016, 0.212], [0.016, 0.222]], M.clear), lathe([[0.001, -0.08], [0.0385, -0.078], [0.0385, 0.035], [0.0005, 0.0355]], M.vodka)); wrap(0.0415, -0.012, 0.082); }
  else { const B = new Builder(), C = '#16301c'; B.bar('gloss', C, [0, -0.1, 0], [0, 0.085, 0], 0.037, 0.037, 18); B.bar('gloss', C, [0, 0.085, 0], [0, 0.125, 0], 0.037, 0.0145, 18); B.bar('gloss', C, [0, 0.125, 0], [0, 0.235, 0], 0.0145, 0.0135, 14); B.bar('matte', '#7c1024', [0, 0.17, 0], [0, 0.22, 0], 0.015, 0.0145, 14); G.add(B.mesh()); wrap(0.0376, -0.02, 0.085); }
  return G;
}
// what is left of the shopping: a crate with the next bottles
export function crate() {
  const G = new THREE.Group(), B = new Builder(), C = '#c23b22'; B.box('matte', C, 0, 0.012, 0, 0.4, 0.024, 0.28); for (const s of [-1, 1]) { B.box('matte', C, 0, 0.09, s * 0.133, 0.4, 0.05, 0.014); B.box('matte', C, 0, 0.17, s * 0.133, 0.4, 0.03, 0.014); B.box('matte', C, s * 0.193, 0.1, 0, 0.014, 0.17, 0.28); for (const e of [-1, 1]) B.box('matte', C, s * 0.19, 0.095, e * 0.13, 0.024, 0.18, 0.024); } G.add(B.mesh());
  [[-0.13, -0.065, 'vodka'], [0, -0.065, 'bottle'], [0.13, -0.065, 'vodka'], [-0.13, 0.065, 'bottle'], [0.0, 0.065, 'bottle']].forEach(([x, z, k]) => { const b = bottle(k); b.position.set(x, k === 'vodka' ? 0.11 : 0.125, z); G.add(b); }); return G;
}
// A proper loudspeaker, far too big for the boat: two woofers and a horn in a black box as high as a table. Faces +z; the cones and the light rings follow the kick drum
export function speaker(k = 1) {
  const G = new THREE.Group(), B = new Builder(), cones = [], w = 0.4, h = 0.94, d = 0.34, F = d / 2; B.box('matte', '#141619', 0, h / 2, 0, w, h, d); B.box('matte', '#23272b', 0, h / 2, F - 0.004, w - 0.05, h - 0.05, 0.012);
  for (const s of [-1, 1]) { for (const y of [0.025, h - 0.025]) for (const z of [-1, 1]) B.box('metal', '#aeb5ba', s * (w / 2 - 0.022), y, z * (F - 0.022), 0.05, 0.056, 0.05); B.box('matte', '#0a0b0c', s * (w / 2 + 0.002), h * 0.66, 0, 0.006, 0.045, 0.15); B.tube('metal', '#8d9599', [[s * (w / 2 + 0.004), h * 0.66, -0.06], [s * (w / 2 + 0.028), h * 0.66, -0.04], [s * (w / 2 + 0.028), h * 0.66, 0.04], [s * (w / 2 + 0.004), h * 0.66, 0.06]], 0.007, 14, 6); }
  B.sheet('matte', '#0b0c0e', [0.9, 0.35].map((q, i) => [[-0.15, 0.065], [0.15, 0.065], [0.15, -0.065], [-0.15, -0.065], [-0.15, 0.065]].map(([x, y]) => [x * q, h - 0.115 + y * q, F + 0.004 - i * 0.02]))); B.box('metal', '#c9a227', 0, h - 0.115, F - 0.01, 0.1, 0.045, 0.008); B.box('gloss', '#2b7fd0', 0, 0.045, F + 0.004, 0.12, 0.022, 0.006);
  const glow = new THREE.MeshBasicMaterial({ color: '#2b9fff' }), ring = new THREE.TorusGeometry(0.153, 0.005, 8, 40); for (const y of [0.235, 0.575]) {
    const C = new Builder(), R = [[0.15, 0.004], [0.14, 0.013], [0.125, 0.006], [0.055, -0.034], [0.0, -0.034]].map(([r, z]) => Array.from({ length: 29 }, (_, i) => [r * Math.cos(i / 28 * 2 * Math.PI), r * Math.sin(i / 28 * 2 * Math.PI), z])); C.sheet('matte', '#2a2e33', R.slice(0, 3)); C.sheet('matte', '#3c4248', R.slice(2)); C.ball('gloss', '#2b7fd0', 0, 0, -0.03, 0.05, 0.62, 14); const m = C.mesh({ cast: false }); m.position.set(0, y, F + 0.008); m.userData.z = F + 0.008; cones.push(m); const q = new THREE.Mesh(ring, glow); q.position.set(0, y, F + 0.006); G.add(m, q); }
  G.add(B.mesh()); G.scale.setScalar(k); G.userData = { cones, glow }; return G;
}
// four rungs and two rails, hung over the stern while somebody is swimming
export function ladder(h) { const B = new Builder(), w = 0.15, C = '#cfd4d8'; for (const s of [-1, 1]) B.tube('metal', C, [[s * w, -0.85, 0.06], [s * w, h - 0.06, 0.06], [s * w, h + 0.1, 0.02], [s * w, h + 0.1, -0.12], [s * w, h, -0.18]], 0.0125, 24); for (let y = -0.8; y < h - 0.05; y += 0.27) B.box('metal', C, 0, y, 0.06, w * 2, 0.022, 0.055); return B.mesh(); }
