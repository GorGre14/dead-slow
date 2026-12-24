// What the weather throws about: rain, spray torn off the crests, waves bursting on the rocks, lightning and its thunder.
import * as THREE from 'three';
import { AIR } from './kit.js';

const RAIN = 7000, BOX = [26, 17, 26], POOL = 1500, R = Math.random, clamp = (v, a = 0, b = 1) => v < a ? a : v > b ? b : v;
const HAZE = 'uniform vec3 uHaze; uniform float uHazeK;';

export class Weather {
  constructor(scene, { still = false } = {}) { // still: no flashes that light up the whole screen
    this.still = still; const G = this.group = new THREE.Group(); G.name = 'weather'; scene.add(G); this.rainK = 0; this.next = 6; this.fl = 0; this.acc = 0; this.burst = 0; this.thunder = [];
    this.makeRain(G); this.makeSpray(G); this.makeBolt(G); this.o = {};
  }
  // ---- rain: a box of streaks that wraps around the camera
  makeRain(G) {
    const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([-1, 0, 0, 1, 0, 0, -1, 1, 0, 1, 1, 0], 3)); g.setIndex([0, 1, 2, 1, 3, 2]); const s = new Float32Array(RAIN * 4); for (let i = 0; i < s.length; i++) s[i] = R(); g.setAttribute('seed', new THREE.InstancedBufferAttribute(s, 4)); g.instanceCount = 0;
    const u = this.ru = { uV: { value: new THREE.Vector3(0, -9, 0) }, uOff: { value: new THREE.Vector3() }, uCol: { value: new THREE.Color() }, uA: { value: 1 } };
    this.rain = new THREE.Mesh(g, new THREE.ShaderMaterial({ uniforms: u, transparent: true, depthWrite: false, side: THREE.DoubleSide,
      vertexShader: `attribute vec4 seed; uniform vec3 uV, uOff; varying float vA; varying vec2 vQ; const vec3 B = vec3(${BOX.map(v => v.toFixed(1)).join(', ')});
        void main(){ vec3 p = mod(seed.xyz * B + uOff * (.85 + .3 * seed.w) - cameraPosition, B) - B * .5; float L = length(p); vec3 v = normalize(uV), w = normalize(cross(v, p)); vec3 q = p + v * (position.y - .5) * (.24 + .3 * seed.w) + w * position.x * (.0014 + .0006 * L); vA = smoothstep(.6, 2.2, L) * smoothstep(12.5, 6.0, L); vQ = position.xy; gl_Position = projectionMatrix * viewMatrix * vec4(q + cameraPosition, 1.0); }`,
      fragmentShader: 'uniform vec3 uCol; uniform float uA; varying float vA; varying vec2 vQ; void main(){ gl_FragColor = vec4(uCol, uA * vA * (1.0 - vQ.x * vQ.x) * vQ.y * (1.6 - vQ.y)); }' }));
    this.rain.frustumCulled = false; this.rain.renderOrder = 9; this.rain.layers.set(1); this.rain.visible = false; G.add(this.rain);
  }
  // ---- spray: one pool of soft drops and mist
  makeSpray(G) {
    const P = this.p = { x: new Float32Array(POOL * 3), v: new Float32Array(POOL * 3), a: new Float32Array(POOL * 3), life: new Float32Array(POOL), T: new Float32Array(POOL).fill(1), g: new Float32Array(POOL), s: new Float32Array(POOL), k: new Float32Array(POOL), n: 0 }; const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(P.x, 3)); g.setAttribute('a', new THREE.BufferAttribute(P.a, 3));
    const u = this.su = { uH: { value: 800 }, uCol: { value: new THREE.Color() }, uHaze: AIR.uHaze, uHazeK: AIR.uHazeK };
    this.spray = new THREE.Points(g, new THREE.ShaderMaterial({ uniforms: u, transparent: true, depthWrite: false,
      vertexShader: 'attribute vec3 a; uniform float uH; varying vec3 vA; varying float vL; void main(){ vec4 m = viewMatrix * vec4(position, 1.0); vL = -m.z; vA = a; gl_Position = projectionMatrix * m; gl_PointSize = a.y > 0.0 ? clamp(a.x * uH * projectionMatrix[1][1] / max(vL, .3), 1.0, 220.0) : 0.0; if (a.y <= 0.0) gl_Position = vec4(2.0, 2.0, 2.0, 1.0); }',
      fragmentShader: `${HAZE} uniform vec3 uCol; varying vec3 vA; varying float vL; float h(vec2 p){ return fract(sin(dot(p, vec2(12.99, 78.23))) * 43758.5); } float n(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(h(i), h(i + vec2(1, 0)), f.x), mix(h(i + vec2(0, 1)), h(i + 1.), f.x), f.y); }
        void main(){ vec2 q = gl_PointCoord * 2.0 - 1.0; float r = dot(q, q); if (r > 1.0) discard; float s = n(q * 3.0 + vA.z * 40.0) * .6 + n(q * 7.0 + vA.z * 90.0) * .4; float al = vA.y * smoothstep(1.0, .1, r + (s - .5) * 1.1) * smoothstep(.2, 1.4, vL); gl_FragColor = vec4(mix(uCol, uHaze, 1.0 - exp(-vL * uHazeK * 1.2)), al); }` }));
    this.spray.frustumCulled = false; this.spray.renderOrder = 8; this.spray.layers.set(1); G.add(this.spray);
  }
  drop(x, y, z, vx, vy, vz, size, life, alpha, grav = 9.8) { const P = this.p, i = P.n; P.n = (i + 1) % POOL; const j = i * 3; P.x[j] = x; P.x[j + 1] = y; P.x[j + 2] = z; P.v[j] = vx; P.v[j + 1] = vy; P.v[j + 2] = vz; P.a[j] = size; P.a[j + 1] = alpha; P.a[j + 2] = R(); P.s[i] = size; P.k[i] = alpha; P.life[i] = P.T[i] = life; P.g[i] = grav; }
  // ---- lightning: a forked ribbon a kilometre or two off
  makeBolt(G) { const g = new THREE.BufferGeometry(); this.bp = new Float32Array(150 * 12); g.setAttribute('position', new THREE.BufferAttribute(this.bp, 3)); const I = []; for (let i = 0; i < 150; i++) I.push(i * 4, i * 4 + 1, i * 4 + 2, i * 4 + 1, i * 4 + 3, i * 4 + 2); g.setIndex(I); this.bolt = new THREE.Mesh(g, new THREE.ShaderMaterial({ uniforms: { k: { value: 0 } }, transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, vertexShader: 'void main(){ gl_Position = projectionMatrix * viewMatrix * vec4(position, 1.0); }', fragmentShader: 'uniform float k; void main(){ gl_FragColor = vec4(vec3(7.0, 8.0, 11.0) * k, 1.0); }' })); this.bolt.frustumCulled = false; this.bolt.visible = false; this.bolt.renderOrder = 1; G.add(this.bolt); }
  strike(cam) {
    const a = R() * 6.283, D = 900 + R() * 2600, X = cam.position.x + Math.sin(a) * D, Z = cam.position.z - Math.cos(a) * D, cx = Math.cos(a), cz = Math.sin(a), H = 1100, p = this.bp; let n = 0;
    const seg = (u0, y0, u1, y1, w) => { if (n >= 150) return; const j = n++ * 12; for (const [k, u, y] of [[0, u0, y0], [6, u1, y1]]) for (const s of [0, 1]) { p[j + k + s * 3] = X + cx * (u + (s - 0.5) * w); p[j + k + s * 3 + 1] = y; p[j + k + s * 3 + 2] = Z + cz * (u + (s - 0.5) * w); } };
    const run = (u, y, end, drift, w, depth) => { while (y > end && n < 150) { const h = 18 + R() * 34, v = u + drift * h + (R() - 0.5) * h * 1.5, b = Math.max(end, y - h); seg(u, y, v, b, w); u = v; y = b; if (depth < 2 && R() < 0.13) run(u, y, y - 120 - R() * 300, (R() < 0.5 ? -1 : 1) * (0.5 + R() * 0.7), w * 0.45, depth + 1); } };
    run(0, H, 0, (R() - 0.5) * 0.4, 1.6 + D * 0.0011, 0); p.fill(0, n * 12); this.bolt.geometry.attributes.position.needsUpdate = true; this.age = 0; this.D = D; this.thunder.push([D / 340, clamp(1.25 - D / 4200, 0.25, 1), [X, 300, Z]]);
  }

  // a new round: which sky, which wind
  set(sky, env) { const t = sky.t; this.sky = sky; this.env = env; this.rainK = t.rain || 0; this.bolts = t.bolts || 0; this.rain.visible = this.rainK > 0; this.rain.geometry.instanceCount = Math.round(RAIN * this.rainK); this.ru.uCol.value.set(t.low).multiplyScalar(0.9); this.ru.uA.value = 0.2 + 0.08 * this.rainK; const lum = Math.min(1, 0.22 + 0.19 * t.sunI * Math.max(0.1, sky.dir.y + 0.15)); this.su.uCol.value.setRGB(0.86, 0.91, 0.93).multiply(new THREE.Color(t.haze).lerp(new THREE.Color(1, 1, 1), t.night ? 0.12 : 0.6)).multiplyScalar(lum * 1.25); this.next = 3 + R() * 6; this.age = 9; this.thunder.length = 0; this.p.life.fill(0); this.p.a.fill(0); this.spray.geometry.attributes.a.needsUpdate = true; this.bolt.visible = false; sky.flash(0); }

  update(dt, t, { cam, water, sound, height = 800 }) {
    this.rain.visible = this.rainK > 0 && !this.dry; this.spray.visible = !this.dry; // no rain below the surface
    if (!this.env || !(dt > 0)) return; const env = this.env, C = cam.position, w = env.windAt(C.x, C.z, this._w || (this._w = [0, 0])), U = Math.hypot(w[0], w[1]), P = this.p, sea = water.waves, o = this.o; this.su.uH.value = height * 0.5; dt = Math.min(dt, 0.1);
    if (this.rainK) { const V = this.ru.uV.value.set(w[0] * 0.8, -8.5, w[1] * 0.8), O = this.ru.uOff.value; O.addScaledVector(V, dt); }
    // spindrift: look at random places near the camera, and where a crest is about to break the wind takes the top off
    if (U > 8.5 && sea) { this.acc += dt * 260 * clamp((U - 8.5) / 9); for (; this.acc > 1; this.acc--) { const a = R() * 6.283, r = 3 + 62 * Math.sqrt(R()), x = C.x + Math.cos(a) * r, z = C.z + Math.sin(a) * r; if (sea.exposure(x, z) < 0.25) continue; sea.sample(x, z, t, o); if (o.fold < sea.slope * sea.q * 1.35 || o.h < 0) continue; const s = 0.35 + R() * 0.8; for (let i = 0; i < 2; i++) this.drop(x + R() - 0.5, o.h + 0.12, z + R() - 0.5, w[0] * (0.4 + 0.35 * R()) + o.vx, 0.5 + R() * 1.4, w[1] * (0.4 + 0.35 * R()) + o.vz, i ? s * 1.7 : s, 0.7 + R() * 0.9, i ? 0.13 : 0.24, 2.6); } }
    // above a full gale the wind lifts the surface itself and the sea smokes, in sheets that run downwind
    const M = Math.max(U, env.mean * 0.9); if (M > 17 && sea) { this.smoke = (this.smoke || 0) + dt * 190 * clamp((M - 15) / 11); for (; this.smoke > 1; this.smoke--) { const a = R() * 6.283, r = 6 + 75 * Math.sqrt(R()), x = C.x + Math.cos(a) * r - w[0] * 0.6, z = C.z + Math.sin(a) * r - w[1] * 0.6; if (sea.exposure(x, z) < 0.12) continue; const v = 0.6 + R() * 0.3; this.drop(x, sea.height(x, z, t) + 0.25, z, w[0] * v, 0.35 + R() * 0.5, w[1] * v, 1.6 + R() * 2.6, 0.9 + R() * 1.1, 0.2, 0.35); } }
    // surf: a wave that reaches the shore goes up in the air
    const K = water.rocks; if (K.length && sea) { this.burst += dt * Math.min(60, K.length) * 0.9; for (; this.burst > 1; this.burst--) { const q = K[R() * K.length | 0], d = Math.hypot(q[0] - C.x, q[1] - C.z); if (d > 170) continue; const hs = sea.hsAt(q[0], q[1]); if (hs < 0.3) continue; const h = sea.height(q[0], q[1], t); if (h < hs * 0.22) continue; const e = clamp(hs * 0.35 + h * 0.5, 0.12, 1.8), n = 7 + 11 * e | 0; for (let i = 0; i < n; i++) { const v = (3.4 + 6.6 * R()) * Math.sqrt(e), a = R() * 6.283; this.drop(q[0] + (R() - 0.5) * 2.6, h * 0.5, q[1] + (R() - 0.5) * 2.6, Math.cos(a) * 1.3 + w[0] * 0.18, v, Math.sin(a) * 1.3 + w[1] * 0.18, (0.7 + R() * 2.2) * (0.5 + e * 0.6), 0.7 + v * 0.2, 0.6, 9.8); } } }
    let live = 0; const X = P.x, V = P.v, A = P.a, k = Math.exp(-dt * 0.9); for (let i = 0; i < POOL; i++) { if (P.life[i] <= 0) continue; const j = i * 3; P.life[i] -= dt; live++; if (P.life[i] <= 0) { A[j + 1] = 0; continue; } V[j] = w[0] * 0.8 + (V[j] - w[0] * 0.8) * k; V[j + 2] = w[1] * 0.8 + (V[j + 2] - w[1] * 0.8) * k; V[j + 1] -= P.g[i] * dt; X[j] += V[j] * dt; X[j + 1] += V[j + 1] * dt; X[j + 2] += V[j + 2] * dt; const u = P.life[i] / P.T[i]; A[j] = P.s[i] * (1.9 - 0.9 * u); A[j + 1] = P.k[i] * Math.min(1, u * 1.6) * Math.min(1, (1 - u) * 8 + 0.3); if (X[j + 1] < -2.5) P.life[i] = 0.001; }
    this.spray.visible = live > 0 && !this.dry; if (live || this.wasLive) { this.spray.geometry.attributes.position.needsUpdate = true; this.spray.geometry.attributes.a.needsUpdate = true; } this.wasLive = live;
    // lightning
    if (this.bolts) { this.next -= dt; if (this.next < 0) { this.next = 5 + R() * 15; this.strike(cam); } } this.age = (this.age ?? 9) + dt; const g = this.age, f = g > 0.9 ? 0 : g < 0.07 ? 1 : g < 0.13 ? 0.25 : g < 0.2 ? 0.85 : Math.max(0, 0.6 * (1 - (g - 0.2) / 0.7)); this.bolt.visible = f > 0.02 && g < 0.45; this.bolt.material.uniforms.k.value = f; const lit = f * clamp(1.3 - (this.D || 0) / 4500, 0.35, 1) * (this.still ? 0.12 : 1); this.sky.flash(lit); water.u.uFlash.value = lit;
    for (let i = this.thunder.length - 1; i >= 0; i--) { const q = this.thunder[i]; q[0] -= dt; if (q[0] <= 0) { this.thunder.splice(i, 1); sound?.from(q[2], () => sound.thunder(q[1]), 0, 9); } }
  }
}
