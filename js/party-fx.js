// What a party leaves in the air and on the water: droplets, smoke, foam where somebody went in. And the things people hold.
import * as THREE from 'three';
import { Builder, std } from './kit.js';

const N = 1400, RINGS = 20, rnd = (a, b) => a + Math.random() * (b - a);

// One cloud of soft round points for everything that flies. Smoke drifts with the wind, drops fall.
export class Puffs {
  constructor(group) {
    this.pos = new Float32Array(N * 3); this.look = new Float32Array(N * 4); this.v = new Float32Array(N * 3); this.p = Array.from({ length: N }, () => ({ life: 0 })); this.i = 0; this.live = 0;
    const g = this.g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(this.pos, 3).setUsage(THREE.DynamicDrawUsage)); g.setAttribute('look', new THREE.BufferAttribute(this.look, 4).setUsage(THREE.DynamicDrawUsage)); // size, alpha, 0 smoke .. 1 water, stretch
    this.mat = new THREE.ShaderMaterial({ uniforms: { uH: { value: 720 }, uLit: { value: 1 } }, transparent: true, depthWrite: false,
      vertexShader: 'attribute vec4 look; uniform float uH; varying vec4 vL; void main(){ vL = look; vec4 m = modelViewMatrix * vec4(position, 1.); gl_Position = projectionMatrix * m; gl_PointSize = clamp(look.x * projectionMatrix[1][1] * uH / max(-m.z, .1), 0., 260.); }',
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

// ---- things to hold. The origin is where the fingers close, +y is up; top: how far above it the rim is, r: how wide it is there
let GLASS = null; const lathe = (pts, mat) => { const m = new THREE.Mesh(new THREE.LatheGeometry(pts.map(p => new THREE.Vector2(...p)), 20), mat); m.castShadow = false; return m; };
const glassMats = () => GLASS ||= { clear: std({ color: '#eef6f8', roughness: 0.05, transparent: true, opacity: 0.16, side: THREE.DoubleSide, depthWrite: false, envMapIntensity: 1.6 }), wine: std({ side: THREE.DoubleSide, color: '#6a0a20', roughness: 0.12, envMapIntensity: 1.2 }), spritz: std({ side: THREE.DoubleSide, color: '#f0661a', roughness: 0.12, envMapIntensity: 1.2 }) };
export function held(kind) {
  const G = new THREE.Group(), B = new Builder(); G.userData.kind = kind; let top = 0.1, r = 0.03;
  if (kind === 'wine') { const M = glassMats(); G.add(lathe([[0.001, -0.075], [0.032, -0.074], [0.03, -0.071], [0.004, -0.066], [0.0035, -0.01], [0.012, 0], [0.034, 0.022], [0.04, 0.045], [0.036, 0.075], [0.031, 0.098]], M.clear), lathe([[0.001, 0.004], [0.012, 0.005], [0.031, 0.024], [0.0365, 0.042], [0.0005, 0.0425]], M.wine)); top = 0.098; r = 0.031; }
  else if (kind === 'spritz') { const M = glassMats(); G.add(lathe([[0.001, -0.05], [0.029, -0.049], [0.034, 0.07]], M.clear), lathe([[0.001, -0.046], [0.027, -0.045], [0.031, 0.045], [0.0005, 0.0455]], M.spritz)); B.disc('matte', '#f59a2a', [0.02, 0.058, -0.004], [0.02, 0.058, 0.002], 0.021, 14); B.bar('gloss', '#f4f4f0', [-0.012, -0.03, 0.004], [-0.022, 0.12, 0.012], 0.0028, 0.0028, 6); top = 0.07; r = 0.034; }
  else if (kind === 'beer') { B.bar('gloss', '#5a2f0e', [0, -0.075, 0], [0, 0.045, 0], 0.0305, 0.0305, 16); B.bar('gloss', '#5a2f0e', [0, 0.045, 0], [0, 0.085, 0], 0.0305, 0.0135, 16); B.bar('gloss', '#5a2f0e', [0, 0.085, 0], [0, 0.135, 0], 0.0135, 0.0125, 14); B.bar('matte', '#f3ecd8', [0, -0.05, 0], [0, 0.025, 0], 0.0311, 0.0311, 16); B.bar('matte', '#1553b5', [0, -0.03, 0], [0, 0.004, 0], 0.0315, 0.0315, 16); top = 0.135; r = 0.012; }
  else if (kind === 'cig') { B.bar('matte', '#d79a55', [0, -0.026, 0], [0, -0.002, 0], 0.0041, 0.0041, 8); B.bar('matte', '#f7f6f2', [0, -0.002, 0], [0, 0.052, 0], 0.004, 0.004, 8); B.bar('matte', '#8f8c88', [0, 0.052, 0], [0, 0.057, 0], 0.0039, 0.003, 8); const e = new THREE.Mesh(new THREE.SphereGeometry(0.0043, 8, 6), new THREE.MeshBasicMaterial({ color: '#ff5a1c' })); e.position.y = 0.0535; G.add(e); G.userData.ember = e; top = 0.057; r = 0; }
  if (Object.keys(B.parts).length) G.add(B.mesh({ cast: kind === 'beer' })); G.userData.top = top; G.userData.r = r; G.visible = false; return G;
}
// the loudspeaker on the coachroof, its cones moving with the kick drum
export function speaker() {
  const G = new THREE.Group(), B = new Builder(), cones = []; B.cap('matte', '#17191c', [-0.13, 0.085, 0], [0.13, 0.085, 0], 0.082, 14); B.tube('matte', '#2b7fd0', [[-0.12, 0.16, 0], [-0.08, 0.215, 0], [0.08, 0.215, 0], [0.12, 0.16, 0]], 0.009, 18, 6); G.add(B.mesh());
  for (const s of [-1, 1]) { const C = new Builder(); C.disc('metal', '#8d9599', [0, 0, -0.004], [0, 0, 0.004], 0.056, 20); C.disc('matte', '#26292d', [0, 0, 0], [0, 0, 0.009], 0.048, 20); C.ball('gloss', '#2b7fd0', 0, 0, 0.008, 0.017, 1, 10); const m = C.mesh({ cast: false }); m.position.set(s * 0.085, 0.085, 0.078); cones.push(m); G.add(m); } G.userData.cones = cones; return G;
}
export function wineBottle() { const B = new Builder(); B.bar('gloss', '#16301c', [0, 0, 0], [0, 0.19, 0], 0.037, 0.037, 16); B.bar('gloss', '#16301c', [0, 0.19, 0], [0, 0.23, 0], 0.037, 0.014, 16); B.bar('gloss', '#16301c', [0, 0.23, 0], [0, 0.3, 0], 0.014, 0.014, 12); B.bar('matte', '#efe6cf', [0, 0.05, 0], [0, 0.14, 0], 0.0377, 0.0377, 16); B.bar('matte', '#7c1024', [0, 0.11, 0], [0, 0.125, 0], 0.038, 0.038, 16); return B.mesh(); }
// four rungs and two rails, hung over the stern while somebody is swimming
export function ladder(h) { const B = new Builder(), w = 0.15, C = '#cfd4d8'; for (const s of [-1, 1]) B.tube('metal', C, [[s * w, -0.85, 0.06], [s * w, h - 0.06, 0.06], [s * w, h + 0.1, 0.02], [s * w, h + 0.1, -0.12], [s * w, h, -0.18]], 0.0125, 24); for (let y = -0.8; y < h - 0.05; y += 0.27) B.box('metal', C, 0, y, 0.06, w * 2, 0.022, 0.055); return B.mesh(); }
