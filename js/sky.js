// Time of day: sun, sky dome, clouds and haze. The dome is drawn once into a cube map that also lights the scene.
import * as THREE from 'three';
import { AIR } from './kit.js';
import { DEV } from './device.js';

export const TIMES = {
  morning: { az: 98, el: 17, sun: '#ffe2ba', sunI: 3.3, top: '#3f78bd', mid: '#a9c8dd', low: '#e9dcc6', glow: '#ffdca6', haze: '#a9c1d2', hazeK: 0.0004, env: 0.66, exp: 1.04, cloud: 0.34, cloudLit: '#fff3e2', cloudSh: '#aab6c6', scat: [0.006, 0.075, 0.085], abs: [0.42, 0.12, 0.11] },
  midday: { az: 192, el: 56, sun: '#fff5e4', sunI: 3.9, top: '#1f62b5', mid: '#7fb2dc', low: '#cfe2ea', glow: '#fff4dc', haze: '#93bbd9', hazeK: 0.00027, env: 0.7, exp: 0.95, cloud: 0.3, cloudLit: '#ffffff', cloudSh: '#b4c3d3', scat: [0.004, 0.105, 0.12], abs: [0.4, 0.09, 0.075] },
  golden: { az: 262, el: 13, sun: '#ffc27c', sunI: 3.5, top: '#3a6ba6', mid: '#b9c3c4', low: '#f6cf9a', glow: '#ffc886', haze: '#c9b7a6', hazeK: 0.0004, env: 0.62, exp: 1.06, cloud: 0.42, cloudLit: '#ffe3bd', cloudSh: '#a59aa6', scat: [0.008, 0.07, 0.078], abs: [0.42, 0.13, 0.12] },
  overcast: { az: 205, el: 42, sun: '#e9edf0', sunI: 1.15, top: '#8697a6', mid: '#aab7c0', low: '#c6ced2', glow: '#d4dadd', haze: '#a3b0b8', hazeK: 0.0009, env: 0.95, exp: 0.92, cloud: 1.0, cloudLit: '#d3dade', cloudSh: '#8b98a3', scat: [0.008, 0.06, 0.064], abs: [0.44, 0.15, 0.14] },
  burja: { az: 232, el: 33, sun: '#fff1d8', sunI: 3.9, top: '#1553a8', mid: '#79aedb', low: '#d3e4ec', glow: '#fff0d0', haze: '#a4c4dc', hazeK: 0.00017, env: 0.68, exp: 0.96, cloud: 0.16, bank: 1, thick: 1.3, cloudLit: '#ffffff', cloudSh: '#93a5ba', scat: [0.004, 0.085, 0.108], abs: [0.4, 0.09, 0.075] },
  rain: { az: 215, el: 38, sun: '#dfe5ea', sunI: 0.75, top: '#6f7d89', mid: '#8b98a1', low: '#a9b3b8', glow: '#bcc4c8', haze: '#8f9ba3', hazeK: 0.0017, env: 0.9, exp: 0.98, cloud: 1.0, thick: 1.5, cloudLit: '#b9c2c8', cloudSh: '#66727d', scat: [0.008, 0.05, 0.055], abs: [0.46, 0.17, 0.16], rain: 0.55 },
  storm: { az: 236, el: 24, sun: '#d5dfe2', sunI: 0.6, top: '#2f3b46', mid: '#4d5b64', low: '#a7aea4', glow: '#c3c2a8', haze: '#66737a', hazeK: 0.0017, env: 0.92, exp: 1.5, cloud: 1.0, thick: 2.6, cloudLit: '#8b979d', cloudSh: '#252f39', scat: [0.011, 0.033, 0.034], abs: [0.5, 0.2, 0.19], rain: 1, bolts: 1 },
  sunrise: { az: 66, el: 6, sun: '#ffb070', sunI: 2.7, top: '#2f5b9a', mid: '#a9b4c9', low: '#ffc48c', glow: '#ffb070', haze: '#b9aeb8', hazeK: 0.0005, env: 0.7, exp: 1.12, cloud: 0.42, cloudLit: '#ffc9a0', cloudSh: '#8d8da6', scat: [0.006, 0.05, 0.06], abs: [0.42, 0.14, 0.12] },
  dusk: { az: 284, el: 3.2, sun: '#ff9a5a', sunI: 1.5, top: '#1d3767', mid: '#7a86a5', low: '#f0a36a', glow: '#ff9d5c', haze: '#6d6b85', hazeK: 0.0006, env: 0.6, exp: 1.25, cloud: 0.55, cloudLit: '#f5a878', cloudSh: '#4c526b', scat: [0.002, 0.012, 0.019], abs: [0.45, 0.16, 0.14], night: 1 },
  night: { az: 158, el: 31, sun: '#b9cdf2', sunI: 0.62, top: '#050b1c', mid: '#101d38', low: '#26344f', glow: '#3d5078', haze: '#17233a', hazeK: 0.0005, env: 0.85, exp: 1.5, cloud: 0.26, cloudLit: '#33415f', cloudSh: '#111a2d', scat: [0.0006, 0.004, 0.007], abs: [0.45, 0.16, 0.14], night: 1, stars: 1 },
};
export const sunVector = (t, rot = 0) => { const a = (t.az - rot) * Math.PI / 180, e = t.el * Math.PI / 180; return new THREE.Vector3(Math.sin(a) * Math.cos(e), Math.sin(e), -Math.cos(a) * Math.cos(e)); };

// Tileable noise for the clouds: billows (r) and the finer wisps that eat into their edges (g)
const cloudNoise = () => {
  const N = 48, d = new Uint8Array(N * N * N * 2); let q = 9173; const R = () => (q = (q * 16807) % 2147483647) / 2147483647, lat = P => { const L = new Float32Array(P * P * P); for (let i = 0; i < L.length; i++) L[i] = R(); return L; }, cell = P => { const L = new Float32Array(P * P * P * 3); for (let i = 0; i < L.length; i++) L[i] = R(); return L; };
  const val = (L, P, x, y, z) => { x *= P; y *= P; z *= P; const i = x | 0, j = y | 0, k = z | 0; let a = x - i, b = y - j, c = z - k; a = a * a * (3 - 2 * a); b = b * b * (3 - 2 * b); c = c * c * (3 - 2 * c); const i1 = (i + 1) % P, A = (j % P) * P, B = ((j + 1) % P) * P, C = (k % P) * P * P, D = ((k + 1) % P) * P * P, m = (u, v, t) => u + (v - u) * t; return m(m(m(L[i + A + C], L[i1 + A + C], a), m(L[i + B + C], L[i1 + B + C], a), b), m(m(L[i + A + D], L[i1 + A + D], a), m(L[i + B + D], L[i1 + B + D], a), b), c); };
  // the cells once more with a rim of their neighbours from the other side, so that looking around needs no wrapping
  const rim = (L, P) => { const Q = P + 2, o = new Float32Array(Q * Q * Q * 3); let n = 0; for (let c = -1; c <= P; c++) for (let b = -1; b <= P; b++) for (let a = -1; a <= P; a++) { const k = ((a + P) % P + ((b + P) % P) * P + ((c + P) % P) * P * P) * 3; o[n++] = L[k]; o[n++] = L[k + 1]; o[n++] = L[k + 2]; } return o; };
  const wor = (L, P, x, y, z) => { x *= P; y *= P; z *= P; const i = x | 0, j = y | 0, k = z | 0, Q = P + 2; let m = 9; for (let c = 0; c < 3; c++) for (let b = 0; b < 3; b++) { let o = (i + (j + b) * Q + (k + c) * Q * Q) * 3; for (let a = 0; a < 3; a++, o += 3) { const u = i + a - 1 + L[o] - x, v = j + b - 1 + L[o + 1] - y, w = k + c - 1 + L[o + 2] - z, e = u * u + v * v + w * w; if (e < m) m = e; } } return 1 - Math.min(1, Math.sqrt(m)); };
  const V = [4, 8, 16].map(P => [lat(P), P]), W = [4, 9].map(P => [rim(cell(P), P), P]), F = [rim(cell(12), 12), 12]; let o = 0;
  for (let k = 0; k < N; k++) for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) { const x = i / N, y = j / N, z = k / N, v = val(...V[0], x, y, z) * 0.55 + val(...V[1], x, y, z) * 0.29 + val(...V[2], x, y, z) * 0.16, w = wor(...W[0], x, y, z) * 0.62 + wor(...W[1], x, y, z) * 0.38; d[o++] = 255 * Math.min(1, Math.max(0, v * 0.55 + w * 0.6 - 0.05)); d[o++] = 255 * Math.min(1, wor(...F, x, y, z) * 0.6 + val(...V[2], x, y, z) * 0.4); }
  const t = new THREE.Data3DTexture(d, N, N, N); t.format = THREE.RGFormat; t.wrapS = t.wrapT = t.wrapR = THREE.RepeatWrapping; t.minFilter = t.magFilter = THREE.LinearFilter; t.unpackAlignment = 1; t.needsUpdate = true; return t;
};

const FRAG = `
precision highp sampler3D; varying vec3 vD; uniform vec3 top, mid, low, glow, sunC, lit, sh, sunD, haze; uniform float cover, sunI, stars, thick, rain; uniform vec3 bank; uniform sampler3D uN;
float h2(vec2 p){ p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
float n2(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.-2.*f); return mix(mix(h2(i), h2(i+vec2(1,0)), f.x), mix(h2(i+vec2(0,1)), h2(i+vec2(1,1)), f.x), f.y); }
float fbm(vec2 p){ float s = 0., a = .5; mat2 m = mat2(1.6,1.2,-1.2,1.6); for (int i = 0; i < 6; i++) { s += a * n2(p); p = m * p; a *= .5; } return s; }
// Clouds are marched through once, when the sky is made. Kilometres; flat bases, billowing tops.
const float BASE = 1.1; float TOP(){ return BASE + .75 + thick * .55; }
float dens(vec3 p, bool fine){
  float h = (p.y - BASE) / (TOP() - BASE); if (h < 0. || h > 1.) return 0.;
  float big = texture(uN, vec3(p.xz * .043, .31)).r, a = texture(uN, p * vec3(.16, .21, .16) + vec3(.13, 0., .57)).r, solid = step(.99, cover);
  float c = mix(cover * .95 + (big - .5) * .9, .92 + (big - .5) * .5, solid); c = max(c, bank.z * smoothstep(7., 13., dot(p.xz, bank.xy)) * clamp(.35 + 1.1 * big - .3 * smoothstep(.3, .75, h) * (1. - a), .5, 1.)); // the wall of cloud that sits on the Karst edge when the burja blows
  float prof = smoothstep(0., .1, h) * smoothstep(1., mix(.25, .5, c), h), v = a * prof - (1. - c) * .62 - .12;
  if (fine && v > 0.) v -= (1. - texture(uN, p * .83 + .2).g) * .2 * (1. - smoothstep(.0, .5, v)); return clamp(v * 5., 0., 1.);
}
void main(){
  vec3 d = normalize(vD); float y = max(d.y, 0.0), c = max(dot(d, sunD), 0.0), full = step(.99, cover);
  vec3 col = mix(low, mid, smoothstep(0.0, 0.16, y)); col = mix(col, top, pow(smoothstep(0.02, 0.85, y), 0.62));
  float side = pow(max(dot(normalize(vec2(d.x, d.z) + 1e-5), normalize(vec2(sunD.x, sunD.z))) * .5 + .5, 0.0), 2.0);
  col = mix(col, mix(mid, col, .55), (1.0 - side) * (1.0 - smoothstep(0.0, .35, y)));
  col += glow * (pow(c, 5.0) * .16 + pow(c, 40.0) * .35) * (1.0 - .8 * full);
  if (stars > 0. && d.y > 0.) { vec2 g = d.xz / (1. + d.y) * 260.; vec2 i = floor(g); float r = h2(i), m = pow(h2(i + 7.), 5.); vec2 o = fract(g) - .3 - .4 * vec2(h2(i + 3.), h2(i + 5.)); col += vec3(.85, .9, 1.) * step(.9, r) * exp(-dot(o, o) * 70.) * (.08 + 1.3 * m) * smoothstep(.02, .3, d.y) * stars; }
  float disc = stars > 0. ? smoothstep(.99988, .99991, c) * .05 : smoothstep(.99993, .99997, c); col += sunC * disc * 90.0 * (1. - full) * step(0., d.y);
  if (d.y > 0.0) {
    vec2 q = d.xz / (d.y + .16); float ci = smoothstep(.45, .9, fbm(q * vec2(.35, 2.2) + 20.)) * .28 * (1. - full); col = mix(col, lit, ci * smoothstep(.02, .2, y));
    float R = 900., b = R * d.y, t0 = sqrt(b * b + 2. * R * BASE + BASE * BASE) - b, t1 = sqrt(b * b + 2. * R * TOP() + TOP() * TOP()) - b; t1 = min(t1, t0 + 9.); // a curved ceiling, so that clouds come down to the horizon
    if (t0 < 70.) {
      const int N = 40; float st = (t1 - t0) / float(N), T = 1., t = t0 + st * h2(gl_FragCoord.xy * .37 + d.xz), fog = 0., wt = 0.; vec3 acc = vec3(0.); float cs = dot(d, sunD), hg = mix(.75 / pow(1.5625 - 1.5 * cs, 1.5) * .3, 1., .55);
      vec3 sd = normalize(vec3(sunD.x, max(sunD.y, .12), sunD.z));
      for (int i = 0; i < N; i++, t += st) { vec3 p = d * t; p.y += dot(p.xz, p.xz) / (2. * R); float v = dens(p, true); if (v < .01) continue;
        float s = 0.; for (int k = 1; k < 5; k++) s += dens(p + sd * .11 * float(k * k) * .6, false) * .13 * float(k); float up = (p.y - BASE) / (TOP() - BASE);
        float sun = (exp(-s * 6.) * .75 + exp(-s * 1.4) * .3) * hg; vec3 amb = mix(sh, mix(sh, lit, .55), smoothstep(0., .9, up)); vec3 L = mix(amb, lit * 1.12, clamp(sun, 0., 1.4) * (1. - full * .72));
        if (full > .5) L *= .62 + .85 * smoothstep(.25, .8, texture(uN, vec3(p.xz * .075, .77)).r); // the lumpy underside of an overcast
        float a = 1. - exp(-v * st * mix(9., 6., full)); acc += T * a * L; fog += T * a * t; wt += T * a; T *= 1. - a; if (T < .02) break; }
      if (wt > .001) { acc += glow * pow(c, 8.0) * .5 * wt * T; float f = 1. - exp(-max(fog / wt - 4., 0.) * mix(.035, .05, full)); vec3 far = mix(low, mid, smoothstep(0., .12, y)); col = mix(col * T + acc, mix(col * T + far * wt, col, .0), f); }
    }
    if (rain > 0.) { float az = atan(d.z, d.x), cu = smoothstep(.38, .72, fbm(vec2(az * 2.6 + 3., .5))), str = fbm(vec2(az * 60. + d.y * 14., 2.)); col = mix(col, mix(sh, haze, .45) * (.85 + .3 * str), cu * rain * .8 * smoothstep(.24, .02, y)); } // curtains of rain under the cloud
  }
  col = mix(mix(haze, low, .45 * (1. - .5 * rain)), col, smoothstep(-.005, .07, d.y)); if (d.y < 0.0) col = haze * mix(1.0, .35, smoothstep(0.0, -.4, d.y));
  gl_FragColor = vec4(col, 1.0);
}`;

export class Sky {
  constructor(renderer, scene, { size = 1024 } = {}) {
    this.r = renderer; this.scene = scene; const C = () => ({ value: new THREE.Color() });
    this.u = { top: C(), mid: C(), low: C(), glow: C(), sunC: C(), lit: C(), sh: C(), haze: C(), sunD: { value: new THREE.Vector3() }, cover: { value: 0 }, sunI: { value: 1 }, stars: { value: 0 }, thick: { value: 1 }, rain: { value: 0 }, bank: { value: new THREE.Vector3() }, uN: { value: cloudNoise() } };
    const m = new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, toneMapped: false, uniforms: this.u, vertexShader: 'varying vec3 vD; void main(){ vD = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }', fragmentShader: FRAG });
    this.dome = new THREE.Scene(); this.dome.add(new THREE.Mesh(new THREE.SphereGeometry(10, 48, 32), m));
    this.rt = new THREE.WebGLCubeRenderTarget(size, { type: THREE.HalfFloatType, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter }); this.cam = new THREE.CubeCamera(0.1, 50, this.rt); this.pm = new THREE.PMREMGenerator(renderer);
    this.sun = new THREE.DirectionalLight('#fff', 3); this.sun.castShadow = true; const s = this.sun.shadow; s.mapSize.set(2048, 2048); s.bias = -0.0003; s.normalBias = 0.035; s.camera.near = 1; s.camera.far = 260; scene.add(this.sun, this.sun.target); this.fill = new THREE.HemisphereLight('#bcd3ee', '#7b7768', 0.35); scene.add(this.fill);
  }
  set(name, rot = 0) { // rot: how far the local frame is turned from true north
    if (this.name === name && this.rot === rot) return; this.name = name; this.rot = rot; const t = this.t = TIMES[name], u = this.u; u.top.value.set(t.top); u.mid.value.set(t.mid); u.low.value.set(t.low); u.glow.value.set(t.glow); u.sunC.value.set(t.sun); u.lit.value.set(t.cloudLit); u.sh.value.set(t.cloudSh); u.haze.value.set(t.haze); u.cover.value = t.cloud; u.sunI.value = t.sunI; u.stars.value = t.stars || 0; u.thick.value = t.thick || 1; u.rain.value = t.rain || 0; { const a = (55 - rot) * Math.PI / 180; u.bank.value.set(Math.sin(a), -Math.cos(a), t.bank || 0); } const d = sunVector(t, rot); u.sunD.value.copy(d); this.dir = d;
    this.cam.update(this.r, this.dome); this.scene.background = this.rt.texture; const old = this.env; { let c = this.rt; if (DEV.phone) { c = new THREE.WebGLCubeRenderTarget(256, { type: THREE.HalfFloatType, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter }); new THREE.CubeCamera(0.1, 50, c).update(this.r, this.dome); } /* what shines on things needs no more, and takes 6 MB instead of 25 */ this.env = this.pm.fromCubemap(c.texture); if (c !== this.rt) c.dispose(); } this.scene.environment = this.env.texture; this.scene.environmentIntensity = t.env; if (old) old.dispose();
    AIR.uHaze.value.set(t.haze); AIR.uHazeK.value = t.hazeK; AIR.uSunGlow.value.set(t.glow); AIR.uSunDir.value.copy(d); AIR.uScatter.value.setRGB(...t.scat); AIR.uAbs.value.set(...t.abs);
    this.sun.color.set(t.sun); this.sun.intensity = t.sunI; this.fill.intensity = 0.25 + (t.night ? 0.2 : 0);
  }
  // lightning: v 0..1 lights the clouds, the haze and everything under them for a moment
  flash(v) { if (v === this.fl) return; this.fl = v; const t = this.t; this.scene.backgroundIntensity = 1 + v * 1.5; this.scene.environmentIntensity = t.env * (1 + v * 2.2); this.fill.intensity = 0.25 + (t.night ? 0.2 : 0) + v * 2.2; }
  // keep the shadow box around the boat, snapped to texels so edges do not crawl
  follow(x, z, half) {
    const s = this.sun.shadow, c = s.camera; if (this.half !== half) { this.half = half; c.left = c.bottom = -half; c.right = c.top = half; c.updateProjectionMatrix(); }
    const st = half * 2 / s.mapSize.x * 8; x = Math.round(x / st) * st; z = Math.round(z / st) * st; this.sun.target.position.set(x, 0, z); this.sun.position.set(x, 0, z).addScaledVector(this.dir, 120); if (this.dir.y < 0.12) this.sun.position.y += 6;
  }
}
