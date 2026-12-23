// The water: planar reflection, wind ripples and gusts read from the same table the physics uses,
// a height-field simulation around the boat for wash and wake, and a swell outside the mole that also moves the boat.
import * as THREE from 'three';
import { AIR, AIR_GLSL } from './kit.js';
import { gustTable, GN, GUST_TILE } from './env.js';
import { openness, sheltered } from './geo.js';
import { halfBreadth } from './boats.js';

// ---- Swell, identical in JS and GLSL. [wavelength, direction offset, share]
const W = [[19, -0.22, 0.36], [12.5, 0.34, 0.27], [8.1, -0.55, 0.17], [5.3, 0.62, 0.12], [3.4, 0.08, 0.08]];
const N_SIM = 384, SPAN = 46;

const WAVE_GLSL = `
uniform float uT, uSea; uniform vec2 uWdir; uniform vec4 uShel[8]; uniform float uShelR[8];
float openness(vec2 p){ float e = 1e9; for (int i = 0; i < 8; i++) { vec2 a = uShel[i].xy, d = uShel[i].zw - a; e = min(e, distance(p, a + d * clamp(dot(p - a, d) / dot(d, d), 0.0, 1.0)) - uShelR[i]); } return smoothstep(0.0, 70.0, e); }
vec3 swell(vec2 p){ // height, dh/dx, dh/dz
  vec3 s = vec3(0.0); ${W.map(([l, o, a]) => { const k = 2 * Math.PI / l, w = Math.sqrt(9.81 * k), c = Math.cos(o), n = Math.sin(o); return `{ vec2 d = vec2(uWdir.x * ${c.toFixed(5)} - uWdir.y * ${n.toFixed(5)}, uWdir.x * ${n.toFixed(5)} + uWdir.y * ${c.toFixed(5)}); float f = dot(p, d) * ${k.toFixed(5)} - uT * ${w.toFixed(5)}; float sn = sin(f), cs = cos(f); s += ${a.toFixed(3)} * vec3(sn + 0.18 * (sn * sn - 0.5), d * ${k.toFixed(5)} * cs * (1.0 + 0.36 * sn)); }`; }).join('\n')}
  return s * uSea * (0.05 + 0.95 * openness(p));
}`;

const noiseTex = () => { // tileable slopes (rg) and foam pattern (b)
  const N = 256, h = new Float32Array(N * N), f = new Float32Array(N * N), d = new Uint8Array(N * N * 4); let s = 12345; const R = () => (s = (s * 16807) % 2147483647) / 2147483647, ws = [];
  for (let i = 0; i < 90; i++) { const a = (R() - 0.5) * 2.0, r = 3 + Math.pow(R(), 1.4) * 26, kx = Math.round(Math.cos(a) * r), ky = Math.round(Math.sin(a) * r), k = Math.hypot(kx, ky); if (k < 2) continue; ws.push([kx, ky, R() * 6.283, 1 / Math.pow(k, 1.12)]); }
  const T = new Float32Array(N); for (let i = 0; i < N; i++) T[i] = Math.sin(i / N * 6.283185); const sn = q => T[((q % N) + N) % N];
  for (const [a, b, p, w] of ws) { const o = Math.round(p / 6.283 * N); for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) h[j * N + i] += w * sn(a * i + b * j + o); }
  const cells = []; for (let i = 0; i < 260; i++) cells.push([R() * N, R() * N]); const bin = {}; cells.forEach(c => { const k = (c[0] >> 5) + ',' + (c[1] >> 5); (bin[k] ||= []).push(c); });
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) { let m = 1e9, m2 = 1e9; for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) { const bi = (i >> 5) + a, bj = (j >> 5) + b, c = bin[((bi + 8) % 8) + ',' + ((bj + 8) % 8)]; if (c) for (const q of c) { let dx = Math.abs(q[0] - i), dy = Math.abs(q[1] - j); dx = Math.min(dx, N - dx); dy = Math.min(dy, N - dy); const e = Math.hypot(dx, dy); if (e < m) { m2 = m; m = e; } else if (e < m2) m2 = e; } } f[j * N + i] = Math.max(0, 1 - (m2 - m) / 7); }
  let mx = 0; const g = (i, j) => h[((j + N) % N) * N + (i + N) % N]; for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) mx = Math.max(mx, Math.abs(g(i + 1, j) - g(i - 1, j)), Math.abs(g(i, j + 1) - g(i, j - 1)));
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) { const q = (j * N + i) * 4; d[q] = 127.5 + 127 * (g(i + 1, j) - g(i - 1, j)) / mx; d[q + 1] = 127.5 + 127 * (g(i, j + 1) - g(i, j - 1)) / mx; d[q + 2] = 255 * f[j * N + i]; d[q + 3] = 255; }
  const t = new THREE.DataTexture(d, N, N); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.generateMipmaps = true; t.anisotropy = 8; t.needsUpdate = true; return t;
};
const gustTex = () => { const d = new Uint8Array(GN * GN * 4); for (let i = 0; i < GN * GN; i++) { d[i * 4] = 127.5 + 127.5 * gustTable[i]; d[i * 4 + 3] = 255; } const t = new THREE.DataTexture(d, GN, GN); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.minFilter = t.magFilter = THREE.LinearFilter; t.needsUpdate = true; return t; };

const FS_VERT = 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }';
const SIM_FRAG = `
varying vec2 vUv; uniform sampler2D uP; uniform vec2 uShift, uO, uFlow; uniform vec4 uB, uB0; uniform vec3 uHull; uniform vec4 uProp; uniform vec3 uJet; uniform float uDt, uSpan, uSeed, uBow, uThr; uniform float uShape[9];
float h2(vec2 p){ p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
float occ(vec2 w, vec4 b){ vec2 d = w - b.xy; vec2 q = vec2(dot(d, b.zw), dot(d, vec2(-b.w, b.z))); float t = q.x / uHull.x + .5; if (t < -.05 || t > 1.05) return 0.0; float i = clamp(t, 0.0, 1.0) * 8.0; int k = int(min(i, 7.0)); float hb = mix(uShape[k], uShape[k + 1], i - float(k)) * uHull.y; return smoothstep(.16, -.2, abs(q.y) - hb) * smoothstep(-.03, .02, t) * smoothstep(1.03, .98, t); }
void main(){
  float px = 1.0 / float(${N_SIM}); vec2 uv = vUv + uShift - uFlow * uDt / uSpan; vec4 c = texture2D(uP, uv);
  if (uv.x < 0.0 || uv.y < 0.0 || uv.x > 1.0 || uv.y > 1.0) c = vec4(0.0);
  vec4 n = texture2D(uP, uv + vec2(0, px)), s = texture2D(uP, uv - vec2(0, px)), e = texture2D(uP, uv + vec2(px, 0)), w = texture2D(uP, uv - vec2(px, 0));
  float dx = uSpan * px, lap = (n.r + s.r + e.r + w.r - 4.0 * c.r) / (dx * dx);
  float v = c.g + uDt * 5.0 * lap; v *= 0.9935; float h = c.r + v * uDt; h *= 0.9985;
  vec2 W = uO + (vUv - .5) * uSpan; float o1 = occ(W, uB), o0 = occ(W, uB0); h += (o1 - o0) * uHull.z; if (o1 > .5) { h *= .9; v *= .9; }
  float foam = max(c.b * exp(-uDt / 5.5) - uDt * .012, 0.0); foam = mix(foam, (n.b + s.b + e.b + w.b) * .25, .06); float mist = mix(c.a, (n.a + s.a + e.a + w.a) * .25, .12) * exp(-uDt / 9.0);
  // propeller wash: a churning cone from the prop, blown along the jet
  vec2 r = W - uProp.xy; float al = dot(r, uJet.xy), ac = abs(dot(r, vec2(-uJet.y, uJet.x))), L = uJet.z; float cone = smoothstep(.22 + max(al, 0.0) * .22, 0.0, ac) * smoothstep(-.15, .1, al) * exp(-max(al, 0.0) / (0.5 + L * 2.2)); vec2 ng = W * 3.1 + uSeed * 17.0, ni = floor(ng), nf = fract(ng); nf = nf * nf * (3.0 - 2.0 * nf); float rn = mix(mix(h2(ni * .137), h2((ni + vec2(1, 0)) * .137), nf.x), mix(h2((ni + vec2(0, 1)) * .137), h2((ni + 1.0) * .137), nf.x), nf.y);
  foam += cone * uProp.z * uDt * 3.2 * step(.35, rn); mist += cone * uProp.z * uDt * 2.2; v += cone * uProp.z * (rn - .5) * .9;
  // bow wave and the wash along her side
  float ed = o1 * (1.0 - o1) * 4.0; vec2 bd = W - uB.xy; float fw = dot(bd, uB.zw) / uHull.x; foam += ed * uBow * uDt * (smoothstep(.1, .45, fw) + .35 * smoothstep(-.3, -.5, fw)) * step(.4, rn) * 2.6;
  // bow thruster jet
  vec2 tb = W - uB.xy - uB.zw * uHull.x * .4; float side = dot(tb, vec2(-uB.w, uB.z)) * -sign(uThr), lon = abs(dot(tb, uB.zw)); foam += abs(uThr) * smoothstep(.5 + side * .15, 0.0, lon) * smoothstep(.6, 1.2, side) * exp(-side * .5) * uDt * 3.0 * step(.4, rn);
  float edge = min(min(vUv.x, 1.0 - vUv.x), min(vUv.y, 1.0 - vUv.y)); float k = smoothstep(0.0, .06, edge); h *= mix(.9, 1.0, k); v *= mix(.9, 1.0, k); foam *= mix(.96, 1.0, k); mist *= mix(.96, 1.0, k);
  gl_FragColor = vec4(clamp(h, -.6, .6), clamp(v, -4.0, 4.0), min(foam, 1.6), min(mist, 1.5));
}`;

const VERT = `
${WAVE_GLSL}
uniform sampler2D uSim; uniform vec2 uSimO; uniform float uSpan; uniform mat4 uMir; varying vec3 vWP; varying vec4 vM; varying float vH;
void main(){ vec4 w = modelMatrix * vec4(position, 1.0); float r = length(w.xz - cameraPosition.xz); vec3 s = swell(w.xz) * smoothstep(900.0, 300.0, r); vH = s.x; w.y = s.x; vec2 q = (w.xz - uSimO) / uSpan + .5; if (q.x > 0.0 && q.y > 0.0 && q.x < 1.0 && q.y < 1.0) w.y += texture2D(uSim, q).r; vWP = w.xyz; vM = uMir * vec4(w.x, 0.0, w.z, 1.0); gl_Position = projectionMatrix * viewMatrix * w; }`;
const FRAG = `
${AIR_GLSL.replace('varying vec3 vWP;', 'varying vec3 vWP;')}
${WAVE_GLSL}
varying vec4 vM; varying float vH; uniform sampler2D uSim, uMirT, uNoise, uGust; uniform samplerCube uSky; uniform vec2 uSimO, uAdv, uMirPx; uniform float uSpan, uWind, uAmp, uSunI, uMirOn, uNight; uniform vec3 uSunCol; uniform vec4 uBoat; uniform vec2 uHullD; uniform float uShape[9]; uniform float uTime;
void main(){
  vec2 p = vWP.xz; vec3 V = cameraPosition - vWP; float L = length(V); V /= L;
  float g = texture2D(uGust, (p - uAdv) / ${GUST_TILE.toFixed(1)}).r * 2.0 - 1.0; float wnd = uWind * max(.15, 1.0 + uAmp * g); float op = openness(p);
  float rough = clamp(.018 + .0135 * wnd, 0.015, .24); // rms slope
  vec2 d = uWdir, dp = vec2(-d.y, d.x); mat2 R = mat2(d.x, dp.x, d.y, dp.y); vec2 q = R * p; // q.x runs downwind
  float fadeA = exp(-L * .012), fadeB = exp(-L * .0035);
  vec2 s1 = texture2D(uNoise, q * .29 - vec2(uT * .16, 0.0)).rg - .5, s2 = texture2D(uNoise, q.xy * vec2(.097, .083) - vec2(uT * .062, uT * .01) + .37).rg - .5, s3 = texture2D(uNoise, q * vec2(.034, .028) - vec2(uT * .026, 0.0) + .71).rg - .5, s4 = texture2D(uNoise, q * .73 - vec2(uT * .31, uT * .05) + .13).rg - .5;
  vec2 sl = (s1 * 1.5 * fadeA + s4 * 1.0 * exp(-L * .05) + s2 * 1.6 * fadeB + s3 * 1.1) * rough * 3.4; sl = vec2(dot(sl, vec2(d.x, dp.x)), dot(sl, vec2(d.y, dp.y))); // back to world
  vec3 sw = swell(p); float far = smoothstep(900.0, 250.0, L); sl += sw.yz * far;
  vec4 sim = vec4(0.0); vec2 su = (p - uSimO) / uSpan + .5; if (su.x > 0.0 && su.y > 0.0 && su.x < 1.0 && su.y < 1.0) { float px = 1.0 / float(${N_SIM}); sim = texture2D(uSim, su); float a = texture2D(uSim, su + vec2(px, 0)).r - texture2D(uSim, su - vec2(px, 0)).r, b = texture2D(uSim, su + vec2(0, px)).r - texture2D(uSim, su - vec2(0, px)).r; sl += clamp(vec2(a, b) / (2.0 * px * uSpan) * 1.25, -1.0, 1.0); }
  vec3 N = normalize(vec3(-sl.x, 1.0, -sl.y)); float hid = rough * (1.0 - fadeA * .7); // slopes too small to see widen the reflection
  float nv = max(dot(N, V), 0.02 + hid * .35); float F = .02 + .98 * pow(1.0 - nv, 5.0); F *= 1.0 - hid * 1.1;
  vec3 Rf = reflect(-V, N); Rf.y = abs(Rf.y) + hid * .55 * (1.0 - V.y); Rf = normalize(Rf);
  vec3 sky = textureLod(uSky, Rf, 1.5 + hid * 22.0).rgb;
  vec3 refl = sky;
  if (uMirOn > .5) { vec2 m = vM.xy / vM.w; vec2 off = (viewMatrix * vec4(sl.x, 0.0, sl.y, 0.0)).xy * vec2(.55, .9) * clamp(5.0 / L, .035, .32); float sp = clamp(hid * .32 + .004, .002, .05) * clamp(14.0 / L + .25, .25, 1.0); vec4 a = texture2D(uMirT, m + off), b = texture2D(uMirT, m + off * .6 + vec2(0.0, sp)), c = texture2D(uMirT, m + off * 1.4 - vec2(0.0, sp * .6)), e = texture2D(uMirT, m + off + vec2(0.0, sp * 2.2)); vec4 mr = a * .34 + b * .26 + c * .22 + e * .18; refl = mix(sky, mr.rgb / max(mr.a, .001), mr.a); }
  // sun
  vec3 H = normalize(V + uSunDir); float nh = max(dot(N, H), 0.0), al = mix(.045, rough * 1.25 + .03, 1.0 - fadeA), a2 = al * al, dn = nh * nh * (a2 - 1.0) + 1.0; float D = a2 / (3.14159 * dn * dn); float fs = .02 + .98 * pow(1.0 - max(dot(V, H), 0.0), 5.0); vec3 spec = uSunCol * uSunI * min(D * fs * .25 / max(nv, .08), 60.0) * step(0.0, uSunDir.y);
  // colour that comes back out of the water: lighter through the wave faces, milky where the prop has been
  float thin = clamp(sw.x * 1.6 / max(uSea, .05) * .35 + .25, 0.0, 1.0) * uSea; vec3 body = uScatter * (1.4 + 3.5 * thin * max(0.0, dot(-V.xz, uSunDir.xz) * .5 + .7)); float ba = clamp(.10 + .55 * smoothstep(0.02, .4, uSea) * op, 0.0, .8);
  float mist = clamp(sim.a * .8, 0.0, .75); body = mix(body, uScatter * 3.2 + vec3(.05, .13, .13) * (uSunI * .25 + .08), mist / max(mist + ba, .01)); ba = max(ba, mist);
  // foam
  vec2 wp = p + (texture2D(uNoise, p * .11 + uT * .004).rg - .5) * 1.1; float n1 = texture2D(uNoise, wp * .19).b, n2 = texture2D(uNoise, wp * .47 + .3).b, n3 = texture2D(uNoise, wp * 1.3 + .6).b, pat = n1 * .42 + n2 * .36 + n3 * .34; float fd = min(sim.b, 1.15); float fo = smoothstep(.98 - fd * .92, 1.22 - fd * .62, pat) * smoothstep(.02, .3, fd) * (.72 + .28 * n3); // lace that closes up where it is fresh
  float cap = smoothstep(7.4, 12.5, wnd) * op; if (cap > 0.0) { float cr = texture2D(uNoise, q * vec2(.045, .02) - vec2(uT * .07, 0.0)).b; fo = max(fo, cap * smoothstep(.62, .9, cr * .7 + sw.x / max(uSea, .05) * .55) * smoothstep(.25, .7, pat) * exp(-L * .004)); }
  vec3 foamC = vec3(.78, .84, .85) * (uSunI * .19 * max(uSunDir.y + .15, .1) + .22 - uNight * .12);
  vec3 col = refl * F + spec + body * ba * (1.0 - F); float A = 1.0 - (1.0 - F) * (1.0 - ba); col = mix(col, foamC, fo * .85); A = mix(A, 1.0, fo * .85);
  float hz = (1.0 - exp(-L * uHazeK * 1.6)) * .95; float sg = pow(max(dot(-V, uSunDir), 0.0), 6.0); col = mix(col, mix(uHaze, uSunGlow, sg * .55), hz); A = mix(A, 1.0, hz);
  gl_FragColor = vec4(col, A);
}`;

export class Water {
  constructor(renderer, scene, { mirror = 0.5 } = {}) {
    this.r = renderer; this.scene = scene; this.mirrorScale = mirror;
    const rt = () => new THREE.WebGLRenderTarget(N_SIM, N_SIM, { type: THREE.HalfFloatType, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, depthBuffer: false }); this.a = rt(); this.b = rt();
    const U = this.su = { uP: { value: null }, uShift: { value: new THREE.Vector2() }, uO: { value: new THREE.Vector2() }, uFlow: { value: new THREE.Vector2() }, uB: { value: new THREE.Vector4() }, uB0: { value: new THREE.Vector4() }, uHull: { value: new THREE.Vector3(8, 1.35, 0.1) }, uProp: { value: new THREE.Vector4() }, uJet: { value: new THREE.Vector3() }, uDt: { value: 1 / 60 }, uSpan: { value: SPAN }, uSeed: { value: 0 }, uBow: { value: 0 }, uThr: { value: 0 }, uShape: { value: new Array(9).fill(1) } };
    this.sim = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({ uniforms: U, vertexShader: FS_VERT, fragmentShader: SIM_FRAG, depthTest: false, depthWrite: false })); this.sim.frustumCulled = false; this.ss = new THREE.Scene(); this.ss.add(this.sim); this.oc = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
    this.mir = new THREE.WebGLRenderTarget(8, 8, { type: THREE.HalfFloatType }); this.vc = new THREE.PerspectiveCamera(); this.mm = new THREE.Matrix4();
    const u = this.u = { ...AIR, uT: { value: 0 }, uSea: { value: 0.1 }, uWdir: { value: new THREE.Vector2(0, 1) }, uSim: { value: null }, uSimO: { value: new THREE.Vector2() }, uSpan: { value: SPAN }, uMir: { value: this.mm }, uMirT: { value: this.mir.texture }, uMirPx: { value: new THREE.Vector2() }, uNoise: { value: noiseTex() }, uGust: { value: gustTex() }, uSky: { value: null }, uAdv: { value: new THREE.Vector2() }, uWind: { value: 3 }, uAmp: { value: 0.2 }, uSunI: { value: 3 }, uSunCol: { value: new THREE.Color() }, uMirOn: { value: 1 }, uNight: { value: 0 }, uBoat: { value: new THREE.Vector4() }, uHullD: { value: new THREE.Vector2(8, 1.35) }, uShape: U.uShape, uShel: { value: Array.from({ length: 8 }, () => new THREE.Vector4(1e6, 0, 1e6 + 1, 0)) }, uShelR: { value: new Array(8).fill(1) } };
    const pos = [], idx = [], S = 168, rad = [0.01]; let r = 0.55, st = 0.55; while (r < 9000) { rad.push(r); if (r > 34) st *= 1.075; r += st; } for (const q of rad) for (let i = 0; i < S; i++) { const a = i / S * Math.PI * 2; pos.push(Math.cos(a) * q, 0, Math.sin(a) * q); } for (let j = 0; j < rad.length - 1; j++) for (let i = 0; i < S; i++) { const a = j * S + i, b = j * S + (i + 1) % S, c = a + S, d = b + S; idx.push(a, b, c, b, d, c); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx);
    this.mesh = new THREE.Mesh(g, new THREE.ShaderMaterial({ uniforms: u, vertexShader: VERT, fragmentShader: FRAG, transparent: true, premultipliedAlpha: true, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, blendSrcAlpha: THREE.OneFactor, blendDstAlpha: THREE.OneMinusSrcAlphaFactor, side: THREE.DoubleSide, depthWrite: true })); this.mesh.frustumCulled = false; this.mesh.renderOrder = 5; scene.add(this.mesh);
    this.o = new THREE.Vector2(1e9, 0); this.h = 0; this.vh = 0; this.pt = 0; this.vp = 0; this.rl = 0; this.vr = 0;
  }
  setSky(sky) { const u = this.u, t = sky.t; u.uSky.value = sky.rt.texture; u.uSunI.value = t.sunI; u.uSunCol.value.set(t.sun); u.uNight.value = t.night || 0; }
  setFrame() { sheltered().slice(0, 8).forEach(([a, b, c, d, r], i) => { this.u.uShel.value[i].set(a, b, c === a && d === b ? c + 0.01 : c, d); this.u.uShelR.value[i] = r; }); } // after frame.use()
  // An invisible lid across the gunwales: it writes depth after the boat is drawn, so no sea shows inside the cockpit.
  lid(b, body) {
    const n = 24, P = [], I = [], G = t => b.freeStern + (b.freeBow - b.freeStern) * Math.pow(t, 1.5) - 0.06; for (let i = 0; i <= n; i++) { const t = 0.012 + i / n * 0.976, y = halfBreadth(b, t) * b.beam * 0.485; P.push(-y, G(t), (0.5 - t) * b.loa, y, G(t), (0.5 - t) * b.loa); if (i < n) I.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setIndex(I); const m = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ colorWrite: false, transparent: true, side: THREE.DoubleSide })); m.renderOrder = 4; m.layers.set(1); m.name = 'lid'; body.add(m); return m;
  }
  setBoat(b) { this.su.uHull.value.set(b.loa, b.beam / 2, 0.055 * Math.sqrt(b.canoe / 0.3)); this.u.uHullD.value.set(b.loa, b.beam / 2); this.su.uShape.value = this.u.uShape.value = Array.from({ length: 9 }, (_, i) => halfBreadth(b, i / 8)); }
  setWind(env) { this.sea = Math.min(0.62, 0.02 + 0.0175 * Math.pow(env.mean, 1.34)); this.u.uSea.value = this.sea; const d = env.from * Math.PI / 180; this.u.uWdir.value.set(-Math.sin(d), Math.cos(d)); this.u.uWind.value = env.mean; this.u.uAmp.value = env.amp; }
  clear() { for (const t of [this.a, this.b]) { this.r.setRenderTarget(t); this.r.clear(); } this.r.setRenderTarget(null); this.o.set(1e9, 0); this.h = this.vh = this.pt = this.vp = this.rl = this.vr = 0; }
  height(x, z, t) { let s = 0; const d = this.u.uWdir.value; for (const [l, o, a] of W) { const k = 2 * Math.PI / l, w = Math.sqrt(9.81 * k), c = Math.cos(o), n = Math.sin(o), f = (x * (d.x * c - d.y * n) + z * (d.x * n + d.y * c)) * k - t * w, sn = Math.sin(f); s += a * (sn + 0.18 * (sn * sn - 0.5)); } return s * this.sea * (0.05 + 0.95 * openness(x, z)); }
  // how the swell moves the boat: heave, pitch and roll, each with its own natural period
  ride(sim, dt, t) {
    const L = sim.b.loa * 0.36, B = sim.b.beam * 0.36, H = (a, b) => { const p = sim.toWorld(a, b); return this.height(p[0], p[1], t); }, f = H(L, 0), a = H(-L, 0), s = H(0, B), p = H(0, -B), m = (f + a + s + p) / 4;
    const w = 26 / Math.sqrt(sim.b.loa), k = (x, v, tgt, om, z) => { v += ((tgt - x) * om * om - 2 * z * om * v) * dt; return [x + v * dt, v]; }; dt = Math.min(dt, 0.04);
    [this.h, this.vh] = k(this.h, this.vh, m, w * 0.45, 0.45); [this.pt, this.vp] = k(this.pt, this.vp, Math.atan2(f - a, 2 * L), w * 0.42, 0.35); [this.rl, this.vr] = k(this.rl, this.vr, Math.atan2(p - s, 2 * B) * 0.7, 2.2, 0.3); return this;
  }
  step(sim, dt, env) {
    const U = this.su, s = sim.s, c = Math.sin(s.h), n = -Math.cos(s.h), px = SPAN / N_SIM, ox = Math.round(s.x / px) * px, oz = Math.round(s.z / px) * px; if (Math.abs(ox - this.o.x) > SPAN) { this.clear(); this.o.set(ox, oz); U.uB.value.set(s.x, s.z, c, n); }
    U.uB0.value.copy(U.uB.value); U.uB.value.set(s.x, s.z, c, n); U.uShift.value.set((ox - this.o.x) / SPAN, (oz - this.o.y) / SPAN); this.o.set(ox, oz); U.uO.value.copy(this.o); const f = env.streamAt(s.x, s.z); U.uFlow.value.set(f[0], f[1]); U.uDt.value = Math.min(dt, 1 / 40); U.uSeed.value = Math.floor(performance.now() / 90) % 97;
    const b = sim.b, T = sim.F.thrust || 0, ob = b.outboard ? s.ob || 0 : 0, side = b.outboard ? b.propY : 0, P = sim.toWorld(b.propX - (b.outboard ? 0.35 : 0.2), side), dir = (T > 0 ? -1 : 1), a = s.h + (b.outboard ? -ob * 1 : -s.rudder * (T > 0 ? 0.6 : 0)); const w = Math.min(1, Math.pow(Math.abs(T) / (b.mass * 0.32), 0.7)); const pp = T < 0 ? sim.toWorld(b.propX + 0.5, side) : P; U.uProp.value.set(pp[0], pp[1], Math.abs(T) > 5 ? w : 0, 0); U.uJet.value.set(Math.sin(a) * dir, -Math.cos(a) * dir, 0.6 + w * 1.6);
    U.uBow.value = Math.max(0, Math.min(1.3, (Math.abs(s.stw) - 1.15) * 0.55)); U.uThr.value = b.thruster ? s.thr : 0;
    const q = this.r, old = q.getRenderTarget(); for (let i = 0; i < 1; i++) { U.uP.value = this.a.texture; q.setRenderTarget(this.b); q.render(this.ss, this.oc);[this.a, this.b] = [this.b, this.a]; U.uShift.value.set(0, 0); } q.setRenderTarget(old); this.u.uSim.value = this.a.texture; this.u.uSimO.value.copy(this.o); this.u.uBoat.value.set(s.x, s.z, c, n);
  }
  frame(t, env) { this.u.uT.value = t; this.u.uAdv.value.set(env.adv[0], env.adv[1]); }
  // Mirror pass: the scene seen from below the surface, clipped at the waterline
  reflect(cam, w, h, keep = false) { // keep: last frame's mirror picture still does
    this.mesh.position.set(Math.round(cam.position.x), 0, Math.round(cam.position.z)); const on = this.mirrorScale > 0 && cam.position.y > 0.05; this.u.uMirOn.value = on ? 1 : 0; if (!on || keep) return;
    const rw = Math.max(8, Math.round(w * this.mirrorScale)), rh = Math.max(8, Math.round(h * this.mirrorScale)); if (this.mir.width !== rw || this.mir.height !== rh) this.mir.setSize(rw, rh);
    const v = this.vc; cam.updateMatrixWorld(); v.fov = cam.fov; v.aspect = cam.aspect; v.near = cam.near; v.far = cam.far; v.projectionMatrix.copy(cam.projectionMatrix); v.layers.set(0); v.layers.enable(2); // 2: light versions made for the mirror
    const p = cam.position.clone(); p.y = -p.y; const fwd = new THREE.Vector3(0, 0, -1).applyQuaternion(cam.quaternion), up = new THREE.Vector3(0, 1, 0).applyQuaternion(cam.quaternion); fwd.y = -fwd.y; up.y = -up.y; v.position.copy(p); v.up.copy(up); v.lookAt(p.clone().add(fwd)); v.updateMatrixWorld(); v.matrixWorldInverse.copy(v.matrixWorld).invert();
    this.mm.set(0.5, 0, 0, 0.5, 0, 0.5, 0, 0.5, 0, 0, 0.5, 0.5, 0, 0, 0, 1).multiply(v.projectionMatrix).multiply(v.matrixWorldInverse);
    const pl = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0.0).applyMatrix4(v.matrixWorldInverse), c = new THREE.Vector4(pl.normal.x, pl.normal.y, pl.normal.z, pl.constant), P = v.projectionMatrix, e = P.elements, q = new THREE.Vector4((Math.sign(c.x) + e[8]) / e[0], (Math.sign(c.y) + e[9]) / e[5], -1, (1 + e[10]) / e[14]); c.multiplyScalar(2 / c.dot(q)); e[2] = c.x; e[6] = c.y; e[10] = c.z + 1 - 0.0005; e[14] = c.w; v.projectionMatrixInverse.copy(P).invert();
    const r = this.r, au = r.shadowMap.autoUpdate, old = r.getRenderTarget(); const bg = this.scene.background; this.scene.background = null; this.mesh.visible = false; r.shadowMap.autoUpdate = false; r.setRenderTarget(this.mir); r.setClearColor(0x000000, 0); r.clear(); r.render(this.scene, v); r.setRenderTarget(old); r.shadowMap.autoUpdate = au; this.mesh.visible = true; this.scene.background = bg;
  }
}
