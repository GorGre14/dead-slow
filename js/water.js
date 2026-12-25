// The water: planar reflection, wind ripples and gusts read from the same table the physics uses,
// a height-field simulation around the boat for wash and wake, and the waves of sea.js: peaked, breaking, lit through their crests.
import * as THREE from 'three';
import { AIR, AIR_GLSL } from './kit.js';
import { gustTable, GN, GUST_TILE } from './env.js';
import { shore } from './geo.js';
import { NW, MAX_SHEL, SEA_GLSL, shelters } from './sea.js';
import { halfBreadth } from './boats.js';
import { Wedge } from './cull.js';
import { DEV } from './device.js';

const N_SIM = 384, SPAN = 46;

const SHORE_N = 128, SHORE_ST = 3; // distance to the shore around the camera, for the surf

const noiseTex = () => { // tileable slopes (rg) and foam pattern (b)
  const N = 256, h = new Float32Array(N * N), f = new Float32Array(N * N), d = new Uint16Array(N * N * 4), H = THREE.DataUtils.toHalfFloat; let s = 12345; const R = () => (s = (s * 16807) % 2147483647) / 2147483647, ws = [];
  for (let i = 0; i < 90; i++) { const a = (R() - 0.5) * 2.0, r = 3 + Math.pow(R(), 1.4) * 26, kx = Math.round(Math.cos(a) * r), ky = Math.round(Math.sin(a) * r), k = Math.hypot(kx, ky); if (k < 2) continue; ws.push([kx, ky, R() * 6.283, 1 / Math.pow(k, 1.12)]); }
  const T = new Float32Array(N); for (let i = 0; i < N; i++) T[i] = Math.sin(i / N * 6.283185); const sn = q => T[q & N - 1];
  for (const [a, b, p, w] of ws) { const o = Math.round(p / 6.283 * N); for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) h[j * N + i] += w * sn(a * i + b * j + o); }
  const cells = []; for (let i = 0; i < 260; i++) cells.push([R() * N, R() * N]); const bin = {}; cells.forEach(c => { const k = (c[0] >> 5) + ',' + (c[1] >> 5); (bin[k] ||= []).push(c); });
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) { let m = 1e9, m2 = 1e9; for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) { const bi = (i >> 5) + a, bj = (j >> 5) + b, c = bin[((bi + 8) % 8) + ',' + ((bj + 8) % 8)]; if (c) for (const q of c) { let dx = Math.abs(q[0] - i), dy = Math.abs(q[1] - j); dx = Math.min(dx, N - dx); dy = Math.min(dy, N - dy); const e = dx * dx + dy * dy; if (e < m) { m2 = m; m = e; } else if (e < m2) m2 = e; } } f[j * N + i] = Math.max(0, 1 - (Math.sqrt(m2) - Math.sqrt(m)) / 7); }
  let mx = 0; const g = (i, j) => h[((j + N) % N) * N + (i + N) % N]; for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) mx = Math.max(mx, Math.abs(g(i + 1, j) - g(i - 1, j)), Math.abs(g(i, j + 1) - g(i, j - 1)));
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) { const q = (j * N + i) * 4; d[q] = H(0.5 + 0.5 * (g(i + 1, j) - g(i - 1, j)) / mx); d[q + 1] = H(0.5 + 0.5 * (g(i, j + 1) - g(i, j - 1)) / mx); d[q + 2] = H(f[j * N + i]); d[q + 3] = H(1); }
  const t = new THREE.DataTexture(d, N, N, THREE.RGBAFormat, THREE.HalfFloatType); /* eight bits show as steps on a flat calm */ t.wrapS = t.wrapT = THREE.RepeatWrapping; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.generateMipmaps = true; t.anisotropy = 8; t.needsUpdate = true; return t;
};
const gustTex = () => { const d = new Uint8Array(GN * GN * 4); for (let i = 0; i < GN * GN; i++) { d[i * 4] = 127.5 + 127.5 * gustTable[i]; d[i * 4 + 3] = 255; } const t = new THREE.DataTexture(d, GN, GN); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.minFilter = t.magFilter = THREE.LinearFilter; t.needsUpdate = true; return t; };

const FS_VERT = 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }';
const SIM_FRAG = `
varying vec2 vUv; uniform sampler2D uP; uniform vec2 uShift, uO, uFlow; uniform vec4 uB, uB0; uniform vec3 uHull; uniform vec4 uProp; uniform vec3 uJet; uniform float uDt, uSpan, uSeed, uBow, uThr; uniform float uShape[9]; uniform vec4 uSpl[4];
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
  for (int i = 0; i < 4; i++) { float q = distance(W, uSpl[i].xy) / max(uSpl[i].z, .05), a = uSpl[i].w; if (a > 0.0 && q < 2.5) { v -= a * 2.2 * (1.0 - q * q) * exp(-q * q * 1.6); foam += a * .9 * smoothstep(1.3, .3, q) * step(.25, rn); mist += a * .5 * smoothstep(1.4, .2, q); } } // somebody jumped in
  float edge = min(min(vUv.x, 1.0 - vUv.x), min(vUv.y, 1.0 - vUv.y)); float k = smoothstep(0.0, .06, edge); h *= mix(.9, 1.0, k); v *= mix(.9, 1.0, k); foam *= mix(.96, 1.0, k); mist *= mix(.96, 1.0, k);
  gl_FragColor = vec4(clamp(h, -.6, .6), clamp(v, -4.0, 4.0), min(foam, 1.6), min(mist, 1.5));
}`;

const VERT = `
${SEA_GLSL}
uniform sampler2D uSim; uniform vec2 uSimO; uniform float uSpan, uSig, uBreak, uLev; uniform vec4 uSub; uniform mat4 uMir; varying vec3 vWP; varying vec4 vM; varying vec4 vS; varying float vFo;
void main(){
  vec4 w = modelMatrix * vec4(position, 1.0); vec2 p = w.xz; float r = length(p - cameraPosition.xz), e = exposure(p), gap = max(.6, r * .042); vec3 d = vec3(0.0); vec4 br = vec4(0.0);
  for (int i = 0; i < ${NW}; i++) {
    float k = dot(uWv[i].xy, uWv2[i].xy), a = uWv[i].w, on = smoothstep(2.0, 4.0, 6.2832 / (k * gap)); if (on <= 0.0) break; float f = dot(p, uWv[i].xy) + uWv[i].z; // waves shorter than the mesh can carry are left to the shading; they are sorted, so all the others are shorter still
    d += on * a * vec3(-uWv2[i].x * uSeaQ * sin(f), cos(f), -uWv2[i].y * uSeaQ * sin(f)); br += on * a * k * cos(vec4(f) + uWv2[i].z * vec4(0.0, .6, 1.5, 3.0)); // steepness now and a little earlier: foam stays on the water after the crest has gone through
  }
  d *= e; w.xyz += d; vec4 b = smoothstep(vec4(uBreak), vec4(uBreak + .9), br / uSig) * vec4(1.0, .8, .5, .24); vFo = max(max(b.x, b.y), max(b.z, b.w)) * smoothstep(.18, .5, e) * smoothstep(900.0, 250.0, r); vS = vec4(p, e, d.y);
  vec2 q = (w.xz - uSimO) / uSpan + .5; if (q.x > 0.0 && q.y > 0.0 && q.x < 1.0 && q.y < 1.0) w.y += texture2D(uSim, q).r;
  if (uSub.w > .5) { vec2 n = w.xz - cameraPosition.xz; w.y = mix(uSub.x + dot(n, uSub.yz), w.y, smoothstep(1.35, 3.4, length(n))); } // the same plane round the eye that kit.js tests against
  vWP = w.xyz; vM = uMir * vec4(w.x, uLev, w.z, 1.0); gl_Position = projectionMatrix * viewMatrix * w;
}`;
const FRAG = `
${AIR_GLSL}
${SEA_GLSL}
varying vec4 vM; varying vec4 vS; varying float vFo; uniform sampler2D uSim, uMirT, uNoise, uGust, uShore; uniform samplerCube uSky; uniform vec2 uSimO, uAdv, uWdir; uniform float uSpan, uWind, uAmp, uSunI, uMirOn, uMirK, uNight, uHs, uCover, uRain, uFlash; uniform vec3 uSunCol, uShoreO; uniform mat4 uBoatI; uniform vec2 uHullD; uniform float uShape[9], uGun;
float h3(vec2 p){ p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
vec2 drops(vec2 p, float t){ vec2 i = floor(p), c = i + .25 + .5 * vec2(h3(i), h3(i + 9.7)) - p; float a = fract(t + h3(i + 3.1)), q = length(c), w = q - a * .42; return c / max(q, .02) * cos(w * 38.0) * exp(-w * w * 240.0) * (1.0 - a) * (1.0 - a); }
void main(){
  vec2 p = vWP.xz, p0 = vS.xy; vec3 V = cameraPosition - vWP; float L = length(V); V /= L; float e = vS.z, hs = uHs * e;
  bool below = uSub.w > .5 && sunk(-V) > 0.0; if (!below) { vec3 b = (uBoatI * vec4(vWP, 1.0)).xyz; float t = -b.z / uHullD.x + .5; if (b.y > .03 && b.y < uGun && t > .03 && t < .97) { float i = t * 8.0; int k = int(min(i, 7.0)); if (abs(b.x) < mix(uShape[k], uShape[k + 1], i - float(k)) * uHullD.y * .9) discard; } } // no sea inside the boat
  float g = texture2D(uGust, (p - uAdv) / ${GUST_TILE.toFixed(1)}).r * 2.0 - 1.0; float wnd = uWind * max(.15, 1.0 + uAmp * g) * mix(.75, 1.0, e);
  float rough = clamp(.018 + .0125 * wnd, 0.015, .2); // rms slope of the ripples
  vec2 d = uWdir, dp = vec2(-d.y, d.x); mat2 R = mat2(d.x, dp.x, d.y, dp.y); vec2 q = R * p0; // q.x runs downwind
  float fadeA = exp(-L * .012), fadeB = exp(-L * .0035);
  vec2 s1 = texture2D(uNoise, q * .29 - vec2(uT * .16, 0.0)).rg - .5, s2 = texture2D(uNoise, q.xy * vec2(.097, .083) - vec2(uT * .062, uT * .01) + .37).rg - .5, s3 = texture2D(uNoise, q * vec2(.034, .028) - vec2(uT * .026, 0.0) + .71).rg - .5, s4 = texture2D(uNoise, q * .73 - vec2(uT * .31, uT * .05) + .13).rg - .5;
  vec2 sl = (s1 * 1.5 * fadeA + s4 * 1.0 * exp(-L * .05) + s2 * 1.6 * fadeB + s3 * 1.1) * rough * 3.4; sl = vec2(dot(sl, vec2(d.x, dp.x)), dot(sl, vec2(d.y, dp.y))); // back to world
  // the waves themselves, each one kept only as long as a pixel can show it. What is lost widens the reflection instead.
  float px = length(fwidth(p0)) * .32, lost = 0.0; vec2 gr = vec2(0.0); vec3 X = vec3(1.0, 0.0, 1.0); float qe = uSeaQ * e;
  for (int i = 0; i < ${NW}; i++) { vec2 k = uWv[i].xy; float a = uWv[i].w, kl = dot(k, uWv2[i].xy), on = smoothstep(1.0, .25, px * kl); if (on <= 0.0) { lost += uWv2[i].w; break; } float f = dot(p0, k) + uWv[i].z, sn = sin(f) * a * on, cs = cos(f) * a * on; gr -= k * sn; X -= qe * cs * vec3(uWv2[i].x * k.x, uWv2[i].x * k.y, uWv2[i].y * k.y); lost += (1.0 - on * on) * a * a * kl * kl * .5; }
  gr *= e; float J = max(X.x * X.z - X.y * X.y, .18); sl += vec2(gr.x * X.z - gr.y * X.y, gr.y * X.x - gr.x * X.y) / J; lost = sqrt(lost) * e;
  vec4 sim = vec4(0.0); vec2 su = (p - uSimO) / uSpan + .5; if (su.x > 0.0 && su.y > 0.0 && su.x < 1.0 && su.y < 1.0) { float px = 1.0 / float(${N_SIM}); sim = texture2D(uSim, su); float a = texture2D(uSim, su + vec2(px, 0)).r - texture2D(uSim, su - vec2(px, 0)).r, b = texture2D(uSim, su + vec2(0, px)).r - texture2D(uSim, su - vec2(0, px)).r; sl += clamp(vec2(a, b) / (2.0 * px * uSpan) * 1.25, -1.0, 1.0); }
  if (uRain > 0.0) { float rf = smoothstep(26.0, 6.0, L) * uRain; if (rf > 0.0) sl += (drops(p * 2.7, uT * 1.7) + drops(p * 4.1 + 5.3, uT * 2.1) + drops(p * 6.3 + 1.7, uT * 2.4)) * .34 * rf; rough += .035 * uRain; }
  if (below) { // seen from underneath: a round window with the whole sky in it, and outside that a mirror of the deep
    vec3 v = -V, n = normalize(vec3(-sl.x * 1.15, 1.0, -sl.y * 1.15)); if (dot(n, v) > 0.0) n = -n; vec3 r = refract(v, n, 1.333), m = reflect(v, n); m.y = -abs(m.y); float open = dot(r, r) > .1 ? 1.0 : 0.0, F = open > .5 ? .02 + .98 * pow(1.0 - abs(dot(r, n)), 5.0) : 1.0; r.y = max(abs(r.y), .03); r = normalize(r);
    vec3 sky = textureLod(uSky, r, 1.6 + 5.0 * rough).rgb * (1.0 + uFlash * 2.5) + uSunCol * uSunI * (1.0 - uCover) * (smoothstep(.9965, .9995, dot(r, uSunDir)) * 22.0 + pow(max(dot(r, uSunDir), 0.0), 90.0) * 1.1) * step(0.0, uSunDir.y);
    float n2 = texture2D(uNoise, p0 * .47 + .3).b, n3 = texture2D(uNoise, p0 * 1.3 + .6).b, fd = min(max(sim.b, vFo), 1.2), fo = smoothstep(.98 - fd * .92, 1.22 - fd * .62, n2 * .6 + n3 * .5) * smoothstep(.02, .3, fd);
    vec3 T = waterThin(L), deep = waterGlow(m) * .92 + uScatter * .5 * smoothstep(.2, 1.4, length(sl)), c = mix(sky * vec3(.82, .97, 1.0) * .62, deep, F); float A = mix(.62, 1.0, F); vec3 fc = (vec3(.5, .62, .64) * (uSunI * .1 + .12 - uNight * .1)); c = mix(c, fc, fo * .8); A = mix(A, 1.0, fo * .8);
    float w = 1.0 - (T.r + T.g + T.b) / 3.0; gl_FragColor = vec4(c * T + waterGlow(v) * (1.0 - T), mix(A, 1.0, max(w, smoothstep(4.0, 16.0, L)))); if (L > 45.0) gl_FragColor = vec4(mix(gl_FragColor.rgb, waterGlow(v), smoothstep(45.0, 60.0, L)), 1.0); if (L > 60.0) gl_FragColor = vec4(waterGlow(v), 1.0); return; }
  vec3 N = normalize(vec3(-sl.x, 1.0, -sl.y)); float hid = min(.36, sqrt(rough * rough * pow(1.0 - fadeA * .7, 2.0) + lost * lost)); // slopes too small to see widen the reflection
  float nv = max(dot(N, V), 0.02 + hid * .35); float F = .02 + .98 * pow(1.0 - nv, 5.0); F *= 1.0 - hid * 1.1;
  vec3 Rf = reflect(-V, N); Rf.y = abs(Rf.y) + hid * .55 * (1.0 - V.y); Rf = normalize(Rf);
  vec3 sky = textureLod(uSky, Rf, 2.1 + hid * 22.0).rgb * (1.0 + uFlash * 2.5);
  vec3 refl = sky;
  if (uMirOn > .5) { vec2 m = vM.xy / vM.w; vec2 off = (viewMatrix * vec4(sl.x, 0.0, sl.y, 0.0)).xy * vec2(.55, .9) * clamp(5.0 / L, .035, .32); float sp = clamp(hid * .32 + .004, .002, .05) * clamp(14.0 / L + .25, .25, 1.0); vec4 a = texture2D(uMirT, m + off), b = texture2D(uMirT, m + off * .6 + vec2(0.0, sp)), c = texture2D(uMirT, m + off * 1.4 - vec2(0.0, sp * .6)), h = texture2D(uMirT, m + off + vec2(0.0, sp * 2.2)); vec4 mr = a * .34 + b * .26 + c * .22 + h * .18; refl = mix(sky, mr.rgb / max(mr.a, .001), mr.a * uMirK); }
  // sun
  vec3 H = normalize(V + uSunDir); float nh = max(dot(N, H), 0.0), al = mix(.045, hid * 1.25 + .03, 1.0 - fadeA), a2 = al * al, dn = nh * nh * (a2 - 1.0) + 1.0; float D = a2 / (3.14159 * dn * dn); float fs = .02 + .98 * pow(1.0 - max(dot(V, H), 0.0), 5.0); vec3 spec = uSunCol * uSunI * min(D * fs * .25 / max(nv, .08), 60.0) * step(0.0, uSunDir.y) * (1.0 - uCover);
  // colour that comes back out of the water: green light through the thin top of a wave with the sun behind it, milky where the prop has been
  float top = clamp(vS.w / max(hs, .25) * .8 + .22, 0.0, 1.0), thin = top * top * min(1.0, hs * 1.3), back = max(0.0, dot(-V.xz, uSunDir.xz) * .5 + .7), face = clamp(1.0 - dot(N, V), 0.0, 1.0);
  vec3 body = uScatter * (1.4 + 3.5 * thin * back + 4.0 * thin * thin * face * back) * (1.0 + uFlash); body += vec3(.012, .05, .042) * thin * thin * face * uSunI * .32; float ba = clamp(.10 + .62 * smoothstep(0.05, .9, hs) + .2 * smoothstep(.8, 2.0, hs), 0.0, .93);
  float mist = clamp(sim.a * .8 + vFo * .5, 0.0, .75); body = mix(body, uScatter * 3.2 + vec3(.05, .13, .13) * (uSunI * .25 + .08), mist / max(mist + ba, .01)); ba = max(ba, mist);
  // foam: the wake, breaking crests, streaks blown downwind and the surf along the shore, all through the same lace
  float surf = 0.0, sd = 0.0, sk = 0.0, rs = min(uHs * max(e, .06), 2.5), gale = smoothstep(11.0, 21.0, wnd) * smoothstep(.3, .8, e), fo = 0.0;
  { vec2 u = (toWorld(p) - uShoreO.xy) / uShoreO.z; if (u.x > 0.0 && u.y > 0.0 && u.x < 1.0 && u.y < 1.0) { sd = 40.0 - texture2D(uShore, u).r * 60.0; vec2 bd = min(u, 1.0 - u); sk = smoothstep(.7 + 7.0 * rs, 0.0, sd) * smoothstep(.02, .3, rs) * smoothstep(0.0, .06, min(bd.x, bd.y)); } }
  if (max(max(sim.b, vFo * 1.85), sk * 1.25) > .02 || gale > 0.0) { // most of a quiet sea has none, and needs none of these pictures
  vec2 wp = p0 + (texture2D(uNoise, p0 * .11 + uT * .004).rg - .5) * 1.1; float n1 = texture2D(uNoise, wp * .19).b, n2 = texture2D(uNoise, wp * .47 + .3).b, n3 = texture2D(uNoise, wp * 1.3 + .6).b, pat = n1 * .42 + n2 * .36 + n3 * .34; pat = mix(.42, pat, exp(-L * .006));
  if (sk > 0.0) { float run = .5 + .5 * sin(sd * (1.5 / (.5 + rs)) + uT * (1.9 - .3 * rs) + n1 * 2.6 + s3.x * 9.0); surf = sk * (.35 + .9 * run * run); }
  float fd = min(max(max(sim.b, vFo * (.35 + 1.5 * smoothstep(.1, .75, texture2D(uNoise, p0 * .037 + s3 * .2).b * .6 + n1 * .5))), surf), 1.2); fo = smoothstep(.98 - fd * .92, 1.22 - fd * .62, pat) * smoothstep(.02, .3, fd) * (.72 + .28 * n3); // lace that closes up where it is fresh
  if (gale > 0.0) { vec2 gq = q + s3 * .7; float k = texture2D(uNoise, gq * vec2(.009, .13) - vec2(uT * .01, 0.0)).b, k2 = texture2D(uNoise, gq * vec2(.021, .31) + vec2(-uT * .024, .4)).b; fo = max(fo, gale * .5 * smoothstep(.45, 1.25, k * .7 + k2 * .6) * (.35 + .65 * n3) * exp(-L * .0025)); }
  }
  vec3 foamC = vec3(.78, .84, .85) * (uSunI * .19 * max(uSunDir.y + .15, .1) + .22 - uNight * .12) * mix(vec3(1.0), uSunCol, .3) * (.8 + .35 * N.y) * (1.0 + uFlash * 1.5);
  vec3 col = refl * F + spec + body * ba * (1.0 - F); float A = 1.0 - (1.0 - F) * (1.0 - ba); col = mix(col, foamC, fo * .88); A = mix(A, 1.0, fo * .88);
  float hz = (1.0 - exp(-L * uHazeK * 1.6)) * .95; float sg = pow(max(dot(-V, uSunDir), 0.0), 6.0) * (1.0 - uCover); col = mix(col, mix(uHaze, uSunGlow, sg * .55), hz); A = mix(A, 1.0, hz);
  gl_FragColor = vec4(col, A);
}`;

export class Water {
  constructor(renderer, scene, { mirror = 0.5 } = {}) {
    this.r = renderer; this.scene = scene; this.mirrorScale = mirror;
    const rt = () => new THREE.WebGLRenderTarget(N_SIM, N_SIM, { type: THREE.HalfFloatType, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, depthBuffer: false }); this.a = rt(); this.b = rt();
    const U = this.su = { uP: { value: null }, uShift: { value: new THREE.Vector2() }, uO: { value: new THREE.Vector2() }, uFlow: { value: new THREE.Vector2() }, uB: { value: new THREE.Vector4() }, uB0: { value: new THREE.Vector4() }, uHull: { value: new THREE.Vector3(8, 1.35, 0.1) }, uProp: { value: new THREE.Vector4() }, uJet: { value: new THREE.Vector3() }, uDt: { value: 1 / 60 }, uSpan: { value: SPAN }, uSeed: { value: 0 }, uBow: { value: 0 }, uThr: { value: 0 }, uSpl: { value: [0, 1, 2, 3].map(() => new THREE.Vector4()) }, uShape: { value: new Array(9).fill(1) } };
    this.sim = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({ uniforms: U, vertexShader: FS_VERT, fragmentShader: SIM_FRAG, depthTest: false, depthWrite: false })); this.sim.frustumCulled = false; this.ss = new THREE.Scene(); this.ss.add(this.sim); this.oc = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
    this.mir = new THREE.WebGLRenderTarget(8, 8, { type: THREE.HalfFloatType }); this.vc = new THREE.PerspectiveCamera(); this.mm = new THREE.Matrix4();
    const u = this.u = { ...AIR, uT: { value: 0 }, uHs: { value: 0.1 }, uSeaQ: { value: 1 }, uSeaLv: { value: 1 }, uSig: { value: 0.1 }, uBreak: { value: 3 }, uWv: { value: Array.from({ length: NW }, () => new THREE.Vector4()) }, uWv2: { value: Array.from({ length: NW }, () => new THREE.Vector4()) }, uLee: { value: null }, uFr: { value: new THREE.Vector4(0, 0, 1, 0) }, uLeeM: { value: new THREE.Vector4() }, uLeeN: { value: new THREE.Vector2(1, 1) }, uShore: { value: null }, uShoreO: { value: new THREE.Vector3(1e9, 0, SHORE_N * SHORE_ST) },
      uWdir: { value: new THREE.Vector2(0, 1) }, uSim: { value: null }, uSimO: { value: new THREE.Vector2() }, uSpan: { value: SPAN }, uMir: { value: this.mm }, uMirT: { value: this.mir.texture }, uMirK: { value: 1 }, uLev: { value: 0 }, uNoise: { value: noiseTex() }, uGust: { value: gustTex() }, uSky: { value: null }, uAdv: { value: new THREE.Vector2() }, uWind: { value: 3 }, uAmp: { value: 0.2 }, uSunI: { value: 3 }, uSunCol: { value: new THREE.Color() }, uCover: { value: 0 }, uRain: { value: 0 }, uFlash: { value: 0 }, uMirOn: { value: 1 }, uNight: { value: 0 }, uBoatI: { value: new THREE.Matrix4().makeTranslation(0, -1e6, 0) }, uHullD: { value: new THREE.Vector2(8, 1.35) }, uGun: { value: 1e3 }, uShape: U.uShape, uShel: { value: Array.from({ length: MAX_SHEL }, () => new THREE.Vector4(1e6, 0, 1e6 + 1, 0)) }, uShelR: { value: new Array(MAX_SHEL).fill(1) } };
    const tex8 = (d, w, h) => { const t = new THREE.DataTexture(d, w, h, THREE.RedFormat); t.minFilter = t.magFilter = THREE.LinearFilter; t.unpackAlignment = 1; t.needsUpdate = true; return t; }; this.tex8 = tex8; u.uLee.value = tex8(new Uint8Array([255]), 1, 1); this.sh = { d: new Uint8Array(SHORE_N * SHORE_N), row: -1, x: 1e9, z: 1e9 }; u.uShore.value = tex8(new Uint8Array(SHORE_N * SHORE_N), SHORE_N, SHORE_N); this.rocks = []; this.spl = [];
    const pos = [], idx = [], S = 224, rad = [0.01]; let r = 0.55, st = 0.55; while (r < 9000) { rad.push(r); if (r > 34) st *= 1.05; r += st; } for (const q of rad) for (let i = 0; i < S; i++) { const a = i / S * Math.PI * 2; pos.push(Math.cos(a) * q, 0, Math.sin(a) * q); } const cell = (j, i, to) => { const a = j * S + i, b = j * S + (i + 1) % S, c = a + S, d = b + S; to.push(a, b, c, b, d, c); }, J = rad.findIndex(q => q > 40), out = []; for (let j = 0; j < J; j++) for (let i = 0; i < S; i++) cell(j, i, idx);
    for (let i = 0; i < S * 2; i++) for (let j = J; j < rad.length - 1; j++) cell(j, i % S, out); // further out it is stored spoke by spoke, twice round, so that one range covers whichever way you look
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx);
    this.mesh = new THREE.Mesh(g, new THREE.ShaderMaterial({ uniforms: u, vertexShader: VERT, fragmentShader: FRAG, transparent: true, premultipliedAlpha: true, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, blendSrcAlpha: THREE.OneFactor, blendDstAlpha: THREE.OneMinusSrcAlphaFactor, side: THREE.DoubleSide, depthWrite: true })); this.mesh.frustumCulled = false; this.mesh.renderOrder = 5; scene.add(this.mesh);
    const og = new THREE.BufferGeometry(); og.setAttribute('position', g.attributes.position); og.setIndex(out); this.outer = new THREE.Mesh(og, this.mesh.material); this.outer.frustumCulled = false; this.outer.renderOrder = 5; this.mesh.add(this.outer); this.spokes = S; this.spoke = (rad.length - 1 - J) * 6; this.view = new Wedge();
    this.o = new THREE.Vector2(1e9, 0); this.h = 0; this.pt = 0; this.rl = 0;
  }
  setSky(sky) { const u = this.u, t = sky.t; u.uSky.value = sky.rt.texture; u.uSunI.value = t.sunI; u.uSunCol.value.set(t.sun); u.uNight.value = t.night || 0; u.uCover.value = t.cloud >= 0.99 ? 1 : 0; u.uRain.value = t.rain || 0; }
  setFrame() { for (let i = 0; i < MAX_SHEL; i++) { this.u.uShel.value[i].set(1e6, 0, 1e6 + 1, 0); this.u.uShelR.value[i] = 1; } shelters().forEach(([a, b, c, d, r], i) => { this.u.uShel.value[i].set(a, b, c === a && d === b ? c + 0.01 : c, d); this.u.uShelR.value[i] = r; }); } // after frame.use()
  // An invisible lid across the gunwales: it writes depth after the boat is drawn, so no sea shows inside the cockpit.
  lid(b, body) {
    const n = 24, P = [], I = [], G = t => b.freeStern + (b.freeBow - b.freeStern) * Math.pow(t, 1.5) - 0.06; for (let i = 0; i <= n; i++) { const t = 0.012 + i / n * 0.976, y = halfBreadth(b, t) * b.beam * 0.485; P.push(-y, G(t), (0.5 - t) * b.loa, y, G(t), (0.5 - t) * b.loa); if (i < n) I.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setIndex(I); const m = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ colorWrite: false, transparent: true, side: THREE.DoubleSide })); m.renderOrder = 4; m.layers.set(1); m.name = 'lid'; this.lids = (this.lids || []); this.lids.push(m); body.add(m); return m;
  }
  setBoat(b, body = null) { this.body = body; this.su.uHull.value.set(b.loa, b.beam / 2, 0.055 * Math.sqrt(b.canoe / 0.3)); this.u.uHullD.value.set(b.loa, b.beam / 2); this.su.uShape.value = this.u.uShape.value = Array.from({ length: 9 }, (_, i) => halfBreadth(b, i / 8)); }
  setWind(env) { // after setFrame(): takes over the round's waves
    const S = this.waves = env.sea, u = this.u, m = S.lee, f = S.fr; const d = env.from * Math.PI / 180; u.uWdir.value.set(-Math.sin(d), Math.cos(d)); u.uHs.value = S.hs; u.uSeaQ.value = S.q; u.uSig.value = Math.max(S.slope, 1e-4);
    S.waves.forEach((w, i) => { u.uWv.value[i].set(w[0], w[1], 0, w[3]); u.uWv2.value[i].set(w[5], w[6], w[2], 0); }); for (let i = NW - 1, e = 0; i >= 0; i--) { const w = S.waves[i]; e += (w[0] * w[0] + w[1] * w[1]) * w[3] * w[3] / 2; u.uWv2.value[i].w = e; } // last: the steepness of this wave and all the shorter ones together
    u.uFr.value.set(f.x, f.z, f.c, f.s); if (this.lee !== m) { this.lee = m; u.uLee.value.dispose(); u.uLee.value = m ? this.tex8(m.d, m.nx, m.nz) : this.tex8(new Uint8Array([255]), 1, 1); u.uLeeM.value.set(m?.x0 || 0, m?.z0 || 0, m?.st || 1, m ? 1 : 0); u.uLeeN.value.set(m?.nx || 1, m?.nz || 1); }
    this.blow(env); this.sh.x = 1e9; this.lev = 0;
  }
  blow(env) { // the part that changes while the wind gets up
    const u = this.u, S = this.waves; this.mean = env.mean; this.sea = Math.min(1.2, S.hs * S.level * 0.55); u.uWind.value = env.mean; u.uAmp.value = env.amp;
    // how much of the sea is white at this wind (Monahan), and how steep a wave has to be to belong to that share
    const c = Math.min(0.22, 3.84e-6 * Math.pow(env.mean * (1 + env.amp * 0.4), 3.41)), q = Math.sqrt(-2 * Math.log(Math.max(c, 1e-5))); u.uBreak.value = q - (2.30753 + 0.27061 * q) / (1 + 0.99229 * q + 0.04481 * q * q) - 0.1;
  }
  clear() { for (const t of [this.a, this.b]) { this.r.setRenderTarget(t); this.r.clear(); } this.r.setRenderTarget(null); this.spl.length = 0; this.o.set(1e9, 0); this.h = this.lvl = this.pt = this.rl = 0; }
  height(x, z, t) { return this.waves ? this.waves.height(x, z, t) : 0; }
  // something falls in: a ring and foam, radius in metres, strength about 1 for a person jumping
  splash(x, z, radius = 0.5, strength = 1) { if (this.spl.length < 12) this.spl.push([x, z, radius, strength]); }
  // The distance to the shore on a small grid around the camera, a few rows a frame, swapped in when complete
  survey(cam) {
    const f = this.waves?.fr, s = this.sh, W = SHORE_N * SHORE_ST; if (!f || !this.waves.lee) return; const cx = f.x + cam.position.x * f.c - cam.position.z * f.s, cz = f.z + cam.position.x * f.s + cam.position.z * f.c, far = Math.max(Math.abs(cx - s.x), Math.abs(cz - s.z)); if (s.row < 0) { if (far < 48) return; s.row = 0; s.x = Math.round(cx / 24) * 24; s.z = Math.round(cz / 24) * 24; s.list = []; }
    const x0 = s.x - W / 2, z0 = s.z - W / 2; for (let n = far > 400 ? SHORE_N : 6; n > 0 && s.row < SHORE_N; n--, s.row++) for (let i = 0; i < SHORE_N; i++) { const x = x0 + (i + 0.5) * SHORE_ST, z = z0 + (s.row + 0.5) * SHORE_ST, d = shore(x, z); s.d[s.row * SHORE_N + i] = Math.max(0, Math.min(255, (40 + d) / 60 * 255)); if (Math.abs(d) < 1.6) { const a = x - f.x, b = z - f.z; s.list.push([a * f.c + b * f.s, -a * f.s + b * f.c]); } }
    if (s.row >= SHORE_N) { s.row = -1; const t = this.u.uShore.value; t.image.data.set(s.d); t.needsUpdate = true; this.u.uShoreO.value.set(x0, z0, W); this.rocks = s.list; }
  }
  // The physics rides the waves (seakeeping.js). What is drawn follows it.
  ride(sim) {
    const w = sim.wreck; this.up = Math.max(0, sim.s.fly > 0.2 ? sim.s.up : 0); this.dry = sim.b.foil ? 1 - Math.min(1, sim.s.wet) : 0; this.h = this.lvl = sim.s.heave; this.pt = sim.s.pitch; this.rl = 0; this.u.uGun.value = 1e3; if (w?.lost) { this.lvl = this.height(sim.s.x, sim.s.z, sim.env.t); this.u.uGun.value = w.over || w.state === 'sunk' ? -1e3 : Math.min(sim.b.freeStern, sim.b.freeBow) * 0.9; } // a boat that is going down no longer keeps the sea out
    for (const l of this.lids || []) if (l.parent === this.body) l.visible = !w?.lost; return this;
  }
  step(sim, dt, env) {
    const U = this.su, s = sim.s, c = Math.sin(s.h), n = -Math.cos(s.h), px = SPAN / N_SIM, ox = Math.round(s.x / px) * px, oz = Math.round(s.z / px) * px; if (Math.abs(ox - this.o.x) > SPAN) { this.clear(); this.o.set(ox, oz); U.uB.value.set(s.x, s.z, c, n); }
    U.uB0.value.copy(U.uB.value); U.uB.value.set(s.x, s.z, c, n); U.uShift.value.set((ox - this.o.x) / SPAN, (oz - this.o.y) / SPAN); this.o.set(ox, oz); U.uO.value.copy(this.o); const f = env.streamAt(s.x, s.z); U.uFlow.value.set(f[0], f[1]); U.uDt.value = Math.min(dt, 1 / 40); U.uSeed.value = Math.floor(performance.now() / 90) % 97;
    const b = sim.b, T = sim.F.thrust || 0, ob = b.outboard ? s.ob || 0 : 0, side = b.outboard ? b.propY : 0, P = sim.toWorld(b.propX - (b.outboard ? 0.35 : 0.2), side), dir = (T > 0 ? -1 : 1), a = s.h + (b.outboard ? -ob * 1 : -s.rudder * (T > 0 ? 0.6 : 0)); const w = Math.min(1, Math.pow(Math.abs(T) / (b.mass * 0.32), 0.7)); const pp = T < 0 ? sim.toWorld(b.propX + 0.5, side) : P; U.uProp.value.set(pp[0], pp[1], Math.abs(T) > 5 ? w : 0, 0); U.uJet.value.set(Math.sin(a) * dir, -Math.cos(a) * dir, 0.6 + w * 1.6);
    U.uBow.value = Math.max(0, Math.min(1.3, (Math.abs(s.stw) - 1.15) * 0.55)) * (1 - 0.85 * (this.dry || 0)); U.uHull.value.z = 0.055 * Math.sqrt(b.canoe / 0.3) * (1 - 0.9 * (this.dry || 0)); U.uThr.value = b.thruster ? s.thr : 0;
    for (const v of U.uSpl.value) { const p = this.spl.shift(); p ? v.set(...p) : v.set(0, 0, 1, 0); }
    const q = this.r, old = q.getRenderTarget(); for (let i = 0; i < 1; i++) { U.uP.value = this.a.texture; q.setRenderTarget(this.b); q.render(this.ss, this.oc);[this.a, this.b] = [this.b, this.a]; U.uShift.value.set(0, 0); } q.setRenderTarget(old); this.u.uSim.value = this.a.texture; this.u.uSimO.value.copy(this.o);
  }
  frame(t, env) {
    const u = this.u; u.uT.value = t % 3600; u.uAdv.value.set(env.adv[0], env.adv[1]); if (this.waves) { if (env.rise) this.blow(env); u.uSeaLv.value = this.waves.level; this.waves.waves.forEach((w, i) => { u.uWv.value[i].z = (w[4] - w[2] * t) % 6.283185307; }); }
    const sea = (this.lvl ?? this.h) - (this.up || 0); /* on her wings she is above the water she is over */ this.lev += (sea - this.lev) * 0.2; u.uLev.value = this.lev; const e = this.waves ? this.waves.hsAt(this.o.x, this.o.y) : 0; u.uMirK.value = e > 1e-9 ? 1 - 0.8 * Math.min(1, Math.max(0, (e - 0.5) / 1.3)) : 1; AIR.uWl.value.set(this.o.x, this.o.y, sea); if (this.body) u.uBoatI.value.copy(this.body.matrixWorld).invert();
  }
  // the part of the outer sea that is in front of the camera; waves lean over a few metres, so with a margin
  sector(cam) { const v = this.view.aim(cam, { pad: 0.2 }), S = this.spokes, k = S / 6.283185307, a = Math.floor((v.yaw - v.half) * k), n = v.all ? S : Math.min(S, Math.ceil(v.half * 2 * k) + 1); this.outer.geometry.setDrawRange(((a % S) + S) % S * this.spoke, n * this.spoke); }
  // Mirror pass: the scene seen from below the surface, clipped at the waterline
  reflect(cam, w, h, keep = false) { // keep: last frame's mirror picture still does
    this.survey(cam); this.mesh.position.set(Math.round(cam.position.x), 0, Math.round(cam.position.z)); this.sector(cam); const on = this.mirrorScale > 0 && cam.position.y > this.lev + 0.05; this.u.uMirOn.value = on ? 1 : 0; const near = AIR.uSub.value; if (near.w) this.u.uMirK.value *= Math.min(1, Math.max(0, (cam.position.y - this.lev - 0.05) * 4)); /* the mirror fades out as the eye comes down to the water */ if (!on || keep) return; const was = near.w; near.w = 0;
    const rw = Math.max(8, Math.round(w * this.mirrorScale)), rh = Math.max(8, Math.round(h * this.mirrorScale)); if (this.mir.width !== rw || this.mir.height !== rh) this.mir.setSize(rw, rh);
    const v = this.vc; cam.updateMatrixWorld(); v.fov = cam.fov; v.aspect = cam.aspect; v.near = cam.near; v.far = cam.far; v.projectionMatrix.copy(cam.projectionMatrix); v.layers.set(0); v.layers.enable(2); // 2: light versions made for the mirror
    const lev = this.lev || 0, p = cam.position.clone(); p.y = 2 * lev - p.y; const fwd = new THREE.Vector3(0, 0, -1).applyQuaternion(cam.quaternion), up = new THREE.Vector3(0, 1, 0).applyQuaternion(cam.quaternion); fwd.y = -fwd.y; up.y = -up.y; v.position.copy(p); v.up.copy(up); v.lookAt(p.clone().add(fwd)); v.updateMatrixWorld(); v.matrixWorldInverse.copy(v.matrixWorld).invert();
    this.mm.set(0.5, 0, 0, 0.5, 0, 0.5, 0, 0.5, 0, 0, 0.5, 0.5, 0, 0, 0, 1).multiply(v.projectionMatrix).multiply(v.matrixWorldInverse);
    const pl = new THREE.Plane(new THREE.Vector3(0, 1, 0), -lev).applyMatrix4(v.matrixWorldInverse), c = new THREE.Vector4(pl.normal.x, pl.normal.y, pl.normal.z, pl.constant), P = v.projectionMatrix, e = P.elements, q = new THREE.Vector4((Math.sign(c.x) + e[8]) / e[0], (Math.sign(c.y) + e[9]) / e[5], -1, (1 + e[10]) / e[14]); c.multiplyScalar(2 / c.dot(q)); e[2] = c.x; e[6] = c.y; e[10] = c.z + 1 - 0.0005; e[14] = c.w; v.projectionMatrixInverse.copy(P).invert();
    const r = this.r, au = r.shadowMap.autoUpdate, old = r.getRenderTarget(); const bg = this.scene.background; this.scene.background = null; this.mesh.visible = false; r.shadowMap.autoUpdate = false; r.setRenderTarget(this.mir); r.setClearColor(0x000000, 0); r.clear(); r.render(this.scene, v); r.setRenderTarget(old); r.shadowMap.autoUpdate = au; this.mesh.visible = true; this.scene.background = bg; near.w = was;
  }
}
