// People ashore: one small jointed figure, drawn by the hundred. The vertex shader bends the joints, so a crowd costs two draw calls.
// Forward is +x, starboard +z. The detailed crew on board is people.js; these are the ones you sail past.
import * as THREE from 'three';
import { std } from './kit.js';
import { DEV } from './device.js';

export const ACT = { stand: 0, walk: 1, sit: 2, lie: 3, dance: 4, swim: 5, push: 6, fish: 7, bike: 8, cheer: 9, drive: 10, leap: 11, run: 12, lounge: 13, float: 14 };
export const HAS = { beer: 1, smoke: 2, hat: 4, rod: 8, hair: 16, skirt: 32, bike: 64, wine: 128, bare: 256 }; // things in hand or on the head, added together
const NF = 20; // numbers per figure in the instance buffer

const GLSL = `
attribute vec4 aB; attribute vec3 aM; attribute vec4 iP, iQ, iS, iT, iU; uniform float uTime; varying vec3 vFol; varying float vGl;
void rz(inout vec3 p, inout vec3 n, vec2 o, float a){ float c = cos(a), s = sin(a); p.xy = o + mat2(c, s, -s, c) * (p.xy - o); n.xy = mat2(c, s, -s, c) * n.xy; } // bends forwards
void rx(inout vec3 p, inout vec3 n, vec2 o, float a){ float c = cos(a), s = sin(a); p.zy = o + mat2(c, s, -s, c) * (p.zy - o); n.zy = mat2(c, s, -s, c) * n.zy; } // lifts sideways, to starboard
bool has(float f, float b){ return mod(floor(f / b), 2.) > .5; }
float win(float t, float a, float b, float s){ return smoothstep(a, a + s, t) * (1. - smoothstep(b - s, b, t)); }
void figure(out vec3 p, out vec3 n){
  p = position; n = normal; float L = aB.x, act = iQ.x, ph = iQ.y, sp = iQ.z, fl = iQ.w, tm = uTime, prop = aB.z;
  if (prop > 0. && !has(fl, prop)) { p = vec3(0., -30., 0.); n = vec3(0., 1., 0.); return; }
  p += aM * iT.w; float t = tm * sp + ph * 6.2832, s = sin(t), c = cos(t), side = aB.w;
  float aR = .06, aL = .06, bR = .10, bL = .10, eR = .25, eL = .25, hR = 0., hL = 0., kR = 0., kL = 0., spine = 0., nod = 0., look = .35 * sin(tm * .31 + ph * 40.), y = 0., pitch = 0., roll = 0.; float sip = 0., puff = 0.;
  if (has(fl, 1.) || has(fl, 128.)) sip = win(fract(tm * .083 + ph * 7.), .72, .96, .06); if (has(fl, 2.)) puff = win(fract(tm * .061 + ph * 3.), .30, .52, .05);
  if (act < .5) { spine = .02 * s; aR = .15 + .1 * sin(t * .7); aL = .1; eR = has(fl, 1.) || has(fl, 128.) ? 1.35 : .3 + .5 * max(0., sin(t * .53)); eL = has(fl, 2.) ? .9 : .3; bL = .14; roll = .015 * s; }
  else if (act < 1.5 || act > 11.5 && act < 12.5) { float g = act > 2. ? 1.5 : 1.; hR = .52 * g * s; hL = -hR; kR = -.75 * g * max(0., c) - .08; kL = -.75 * g * max(0., -c) - .08; aR = -.45 * g * s; aL = -aR; eR = eL = .25 + (g - 1.) * 2.2; y = .025 * abs(s) - .03; spine = -.03 * g; if (has(fl, 1.)) { aR = .3; eR = 1.3; } }
  else if (act < 2.5) { y = -.46; hR = hL = 1.5; kR = -1.5 + .06 * s; kL = -1.42; spine = .08; aR = .55; eR = 1.1; aL = .5; eL = .85 + .5 * max(0., sin(t * .41)); }
  else if (act < 3.5) { pitch = 1.5708; y = -.80; kR = -.9 * step(.5, fract(ph * 13.)); hR = -kR * .5; aR = 2.6 * step(.6, fract(ph * 5.)); eR = aR * .5; bL = .5; look = .3 * sin(tm * .1 + ph * 9.); }
  else if (act < 4.5) { float u = tm * 6.2832 * 1.03 + floor(ph * 3.) * .5, b = sin(u), d = sin(u * .5), k = fract(ph * 17.); y = -.05 + .05 * abs(b); roll = .10 * d; hR = .28 * max(0., d); hL = .28 * max(0., -d); kR = -hR * 2.; kL = -hL * 2.; spine = .06 * b; if (k < .4) { aR = 2.5 + .35 * b; aL = 2.4 - .35 * b; eR = .3; eL = .3; bR = bL = .3; } else if (k < .7) { aR = .8 + .5 * d; aL = .8 - .5 * d; eR = eL = 1.6; } else { aR = 2.3 + .3 * b; eR = .3; aL = .2; eL = 1.2; } look = .5 * d; nod = .15 * b; if (has(fl, 1.)) { aL = 2.6; eL = .1 + .2 * b; } }
  else if (act < 5.5) { pitch = -1.36; y = -.92; float q = tm * 3.2 * sp + ph * 6.28; aR = 1.6 + 2.2 * sin(q); aL = 1.6 - 2.2 * sin(q); eR = eL = .4; hR = .25 * sin(q * 3.); hL = -hR; nod = .6; roll = .2 * sin(q); }
  else if (act < 6.5) { hR = .36 * s; hL = -hR; kR = -.55 * max(0., c) - .06; kL = -.55 * max(0., -c) - .06; spine = -.16; aR = .95; aL = .95; eR = eL = .35; bR = bL = .02; }
  else if (act < 7.5) { aR = .75 + .06 * s; eR = .8; aL = has(fl, 2.) ? .2 : .6; eL = .9; spine = .03; }
  else if (act < 8.5) { y = .10; float q = tm * 5. * sp + ph * 6.28; hR = 1.05 + .42 * sin(q); hL = 1.05 - .42 * sin(q); kR = -1.25 - .42 * cos(q); kL = -1.25 + .42 * cos(q); spine = -.45; nod = .35; aR = aL = 1.25; eR = eL = .25; bR = bL = .05; }
  else if (act < 9.5) { float q = tm * 7. + ph * 9.; aR = 2.65 + .2 * sin(q); bR = .25 + .3 * sin(q); eR = .15; aL = has(fl, 1.) ? 1.9 : .15; eL = .5; y = .03 * abs(sin(q * .5)); look = 0.; }
  else if (act < 10.5) { y = -.40; hR = hL = 1.25; kR = kL = -.95; spine = .06; aR = .95; eR = .55; aL = .95; eL = .55; }
  else if (act < 11.5) { aR = aL = 2.6; bR = bL = .5; hR = hL = 1.1; kR = kL = -1.6; spine = -.2; pitch = -.25; }
  else if (act < 13.5) { y = -.60; pitch = .75; hR = hL = .85; kR = -.35; kL = -.7; spine = -.15; nod = -.3; aR = .5; eR = 1.2; aL = .3; eL = .3; }
  else { y = -1.42 + .03 * s; aR = 1.2 + .4 * s; aL = 1.2 - .4 * s; bR = bL = .8; eR = eL = .5; hR = .3 * s; hL = -hR; if (iP.w > 50.) { aR = 2.8 + .2 * sin(tm * 8.); bR = .3; } }
  aR = mix(aR, 1.05, sip); eR = mix(eR, 2.05, sip); bR = mix(bR, -.06, sip); nod -= .32 * sip; aL = mix(aL, .95, puff); eL = mix(eL, 2.2, puff); bL = mix(bL, -.06, puff);
  if (L > 1.5 && L < 5.5) { float r = step(0., side), a = mix(aL, aR, r), b = mix(bL, bR, r), e = mix(eL, eR, r); if (L > 3.5) rz(p, n, vec2(0., 1.15), e); rx(p, n, vec2(side * .19, 1.42), b * side); rz(p, n, vec2(0., 1.42), a); }
  if (L > .5 && L < 1.5) { rz(p, n, vec2(0., 1.50), nod); float ca = cos(look), sa = sin(look); p.xz = mat2(ca, sa, -sa, ca) * p.xz; n.xz = mat2(ca, sa, -sa, ca) * n.xz; }
  if (L > .5 && L < 5.5 || L > 9.5 && L < 10.5) rz(p, n, vec2(0., .95), spine * smoothstep(.9, 1.2, p.y + (L < 5.5 ? 1. : 0.)));
  if (L > 5.5 && L < 9.5) { float r = step(0., side), h = mix(hL, hR, r), k = mix(kL, kR, r); if (L > 7.5) rz(p, n, vec2(.0, .50), k); rz(p, n, vec2(0., .93), h); }
  if (L > 10.5 && L < 11.5) rz(p, n, vec2(0., .95), max(hR, hL) * .55 * smoothstep(.95, .6, p.y));
  if (L < 11.5) { rx(p, n, vec2(0., .1), roll); rz(p, n, vec2(0., .9), pitch); p.y += y; }
  p *= iS.w; n = normalize(n); float ch = cos(iP.w), sh = sin(iP.w); p.xz = vec2(ch * p.x - sh * p.z, sh * p.x + ch * p.z); n.xz = vec2(ch * n.x - sh * n.z, sh * n.x + ch * n.z); p += iP.xyz;
  float k = aB.y; if (has(fl, 256.) && L > 1.5 && L < 9.5 && k < 2.5) k = 0.; vFol = k < .5 ? iS.rgb : k < 1.5 ? iT.rgb : k < 2.5 ? iU.rgb : k < 3.5 ? mix(vec3(.02, .014, .01), vec3(.36, .22, .08), pow(iU.w, 3.)) : k < 4.5 ? vec3(.03) : k < 5.5 ? vec3(.02, .10, .035) : k < 6.5 ? vec3(.8) : k < 7.5 ? iT.rgb * .5 + .3 : vec3(.35, .02, .05); vGl = k > 5.8 && k < 6.2 && L > 3. && L < 4.5 ? 1. : 0.;
}`;
const patchV = (s, depth) => { s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\n' + GLSL); if (depth) s.vertexShader = s.vertexShader.replace('#include <begin_vertex>', 'vec3 fP, fN; figure(fP, fN); vec3 transformed = fP;'); else s.vertexShader = s.vertexShader.replace('#include <beginnormal_vertex>', 'vec3 fP, fN; figure(fP, fN); vec3 objectNormal = fN;').replace('#include <begin_vertex>', 'vec3 transformed = fP;'); };
let MAT = null, DEPTH = null; const time = { value: 0 };
function materials() {
  const x = s => { s.uniforms.uTime = time; patchV(s); s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vFol; varying float vGl;').replace('#include <color_fragment>', '#include <color_fragment>\n diffuseColor.rgb = vFol;').replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance += vec3(1.0, .28, .05) * vGl * .9;'); }; x.key = 'folk';
  MAT = std({ roughness: 0.78, side: THREE.DoubleSide }, x); DEPTH = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking }); DEPTH.onBeforeCompile = s => { s.uniforms.uTime = time; patchV(s, true); };
}

// ---- the figure. Paint: 0 skin 1 top 2 trousers 3 hair 4 black 5 bottle glass 6 white 7 bicycle 8 wine
function body(lod) { // 0 beside you, 1 across the harbour, 2 a few pixels tall (phones only)
  const near = !lod, tiny = lod > 1, P = [], N = [], B = [], M = [], I = [], sg = near ? 9 : tiny ? 4 : 5; const loft = (rings, L, paint, { prop = 0, side = 0, n = sg, cap = true } = {}) => { // rings: [x, y, z, rx, rz, female dx, female dz, paint]
    if (tiny) { n = 3; cap = false; rings = rings.filter((_, i, q) => i === 0 || i === q.length - 1 || i === q.length >> 1); }
    const b = P.length / 3, m = rings.length; rings.forEach((r, i) => { for (let j = 0; j < n; j++) { const a = j / n * 6.2832, c = Math.cos(a), s = Math.sin(a), up = rings[Math.min(m - 1, i + 1)], dn = rings[Math.max(0, i - 1)], dy = up[1] - dn[1] || 1e-3, sl = -(up[3] - dn[3]) / dy * Math.sign(dy) * Math.sign(dy); P.push(r[0] + c * r[3], r[1], r[2] + s * r[4]); const l = Math.hypot(c, sl, s) || 1; N.push(c / l, sl / l, s / l); B.push(L, r[7] ?? paint, prop, side); M.push(c > 0.2 ? r[5] || 0 : 0, 0, s * (r[6] || 0)); } });
    const fl = rings[0][1] < rings[m - 1][1]; for (let i = 0; i < m - 1; i++) for (let j = 0; j < n; j++) { const a = b + i * n + j, c = b + i * n + (j + 1) % n, d = a + n, e = c + n; fl ? I.push(a, d, c, c, d, e) : I.push(a, c, d, c, e, d); }
    if (cap) for (const [i, k] of [[0, fl ? 1 : -1], [m - 1, fl ? -1 : 1]]) for (let j = 1; j < n - 1; j++) { const o = b + i * n; k > 0 ? I.push(o, o + j, o + j + 1) : I.push(o, o + j + 1, o + j); } };
  loft([[0, 0.80, 0, 0.06, 0.09], [0, 0.87, 0, 0.115, 0.165, 0, 0.02], [0, 0.97, 0, 0.112, 0.165, 0, 0.015], [0, 1.0, 0, 0.108, 0.158, 0, 0]], 0, 2); // hips
  loft([[0, 0.99, 0, 0.104, 0.152, 0, -0.012], [0, 1.10, 0, 0.10, 0.145, 0, -0.022], [0.008, 1.26, 0, 0.115, 0.168, 0.035, -0.012], [0, 1.38, 0, 0.105, 0.185, 0.012, -0.02], [-0.005, 1.455, 0, 0.07, 0.15, 0, -0.015], [0, 1.485, 0, 0.05, 0.06]], 10, 1);
  loft([[0, 1.46, 0, 0.05, 0.052], [0.008, 1.55, 0, 0.05, 0.05]], 1, 0, { cap: false }); loft([[0.03, 1.535, 0, 0.045, 0.04], [0.022, 1.575, 0, 0.082, 0.063], [0.012, 1.65, 0, 0.098, 0.075], [0.004, 1.70, 0, 0.095, 0.074], [0, 1.745, 0, 0.055, 0.045]], 1, 0);
  loft([[-0.03, 1.59, 0, 0.082, 0.074], [-0.018, 1.67, 0, 0.098, 0.083], [-0.004, 1.725, 0, 0.09, 0.075], [-0.004, 1.77, 0, 0.045, 0.04]], 1, 3); if (near) loft([[0.112, 1.61, 0, 0.012, 0.011], [0.105, 1.655, 0, 0.012, 0.008]], 1, 0, { n: 4 });
  loft([[-0.075, 1.40, 0, 0.022, 0.05], [-0.085, 1.52, 0, 0.04, 0.075], [-0.05, 1.66, 0, 0.07, 0.08]], 1, 3, { prop: HAS.hair });
  loft([[0.01, 1.70, 0, 0.175, 0.165], [0.01, 1.712, 0, 0.175, 0.165], [0, 1.715, 0, 0.10, 0.09], [0, 1.80, 0, 0.082, 0.075]], 1, 6, { prop: HAS.hat });
  for (const s of [-1, 1]) {
    loft([[0, 1.45, s * 0.19, 0.045, 0.04], [0, 1.41, s * 0.205, 0.056, 0.05], [0, 1.28, s * 0.205, 0.046, 0.044], [0, 1.27, s * 0.205, 0.042, 0.04, 0, 0, 0], [0, 1.14, s * 0.205, 0.037, 0.036, 0, 0, 0]], s < 0 ? 2 : 3, 1, { side: s });
    loft([[0, 1.16, s * 0.205, 0.037, 0.036], [0, 1.06, s * 0.205, 0.037, 0.034], [0, 0.92, s * 0.205, 0.026, 0.022], [0.005, 0.88, s * 0.205, 0.04, 0.018], [0.01, 0.80, s * 0.205, 0.028, 0.014]], s < 0 ? 4 : 5, 0, { side: s });
    loft([[0, 0.92, s * 0.085, 0.088, 0.082, 0, s * 0.0], [0, 0.72, s * 0.09, 0.074, 0.07], [0, 0.60, s * 0.09, 0.066, 0.062], [0, 0.595, s * 0.09, 0.056, 0.054, 0, 0, 0], [0, 0.48, s * 0.09, 0.050, 0.048, 0, 0, 0]], s < 0 ? 6 : 7, 2, { side: s });
    loft([[0, 0.51, s * 0.09, 0.05, 0.047], [-0.012, 0.36, s * 0.09, 0.054, 0.048], [0, 0.12, s * 0.09, 0.033, 0.031], [0, 0.07, s * 0.09, 0.036, 0.034]], s < 0 ? 8 : 9, 0, { side: s }); loft([[0.045, 0.0, s * 0.095, 0.125, 0.043], [0.04, 0.04, s * 0.095, 0.12, 0.042], [0.0, 0.10, s * 0.092, 0.05, 0.038]], s < 0 ? 8 : 9, 4, { side: s });
  }
  loft([[0, 1.0, 0, 0.115, 0.165], [0, 0.85, 0, 0.16, 0.20], [0, 0.62, 0, 0.21, 0.25]], 11, 1, { prop: HAS.skirt, cap: false });
  // a bottle, a glass of wine and a fishing rod for the right hand, a cigarette for the left. Hands hang down, so "up" in the fist is forwards.
  const bar = (A, D, r, L, paint, prop, side, n = 5) => { if (tiny) { if (prop !== HAS.rod && prop !== HAS.bike) return; n = 3; } const b = P.length / 3, d = D.map((v, i) => v - A[i]), l = Math.hypot(...d); d.forEach((v, i) => { d[i] = v / l; }); const u = Math.abs(d[1]) > 0.9 ? [1, 0, 0] : [0, 1, 0], v = [d[1] * u[2] - d[2] * u[1], d[2] * u[0] - d[0] * u[2], d[0] * u[1] - d[1] * u[0]], q = Math.hypot(...v); v.forEach((e, i) => { v[i] = e / q; }); const w = [v[1] * d[2] - v[2] * d[1], v[2] * d[0] - v[0] * d[2], v[0] * d[1] - v[1] * d[0]], rr = Array.isArray(r) ? r : [r, r]; for (const [E, R] of [[A, rr[0]], [D, rr[1]]]) for (let j = 0; j < n; j++) { const a = j / n * 6.2832, c = Math.cos(a), s = Math.sin(a), o = [0, 1, 2].map(i => v[i] * c + w[i] * s); P.push(...E.map((e, i) => e + o[i] * R)); N.push(...o); B.push(L, paint, prop, side); M.push(0, 0, 0); } for (let j = 0; j < n; j++) { const a = b + j, c = b + (j + 1) % n; I.push(a, c, a + n, c, c + n, a + n); } if (!tiny) for (let j = 1; j < n - 1; j++) I.push(b, b + j, b + j + 1, b + n, b + n + j + 1, b + n + j); };
  bar([-0.03, 0.845, 0.205], [0.13, 0.845, 0.205], 0.031, 5, 5, HAS.beer, 1, 7); bar([0.13, 0.845, 0.205], [0.235, 0.845, 0.205], [0.026, 0.012], 5, 5, HAS.beer, 1, 6); bar([0.03, 0.845, 0.205], [0.10, 0.845, 0.205], 0.0325, 5, 6, HAS.beer, 1, 7);
  bar([0.0, 0.845, 0.205], [0.10, 0.845, 0.205], 0.006, 5, 6, HAS.wine, 1, 4); bar([0.10, 0.845, 0.205], [0.16, 0.845, 0.205], [0.02, 0.04], 5, 8, HAS.wine, 1, 7);
  bar([0.02, 0.80, -0.205], [0.075, 0.775, -0.225], 0.0055, 4, 6, HAS.smoke, -1, 4); bar([-0.25, 0.86, 0.205], [2.6, 0.62, 0.205], [0.014, 0.004], 5, 4, HAS.rod, 1, 4);
  const W = tiny ? 5 : 14; for (const x of [-0.5, 0.55]) for (let i = 0; i < W; i++) { const a = i / W * 6.2832, b = (i + 1) / W * 6.2832; bar([x + Math.cos(a) * 0.33, 0.34 + Math.sin(a) * 0.33, 0], [x + Math.cos(b) * 0.33, 0.34 + Math.sin(b) * 0.33, 0], 0.017, 12, 4, HAS.bike, 0, 3); } for (const [a, b] of [[[-0.5, 0.34, 0], [-0.03, 0.32, 0]], [[-0.03, 0.32, 0], [-0.16, 0.86, 0]], [[-0.5, 0.34, 0], [-0.13, 0.76, 0]], [[-0.13, 0.76, 0], [0.4, 0.82, 0]], [[-0.03, 0.32, 0], [0.41, 0.74, 0]], [[0.55, 0.34, 0], [0.38, 0.98, 0]], [[0.4, 0.98, -0.24], [0.4, 0.98, 0.24]], [[-0.28, 0.89, 0], [-0.04, 0.89, 0]]]) bar(a, b, 0.018, 12, 7, HAS.bike, 0, 4);
  const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); g.setAttribute('aB', new THREE.Float32BufferAttribute(B, 4)); g.setAttribute('aM', new THREE.Float32BufferAttribute(M, 3)); g.setIndex(I); return g;
}

const SKIN = ['#e2b190', '#d79d78', '#c98a63', '#e8bfa0', '#b87750', '#8a5a3c', '#dca27e'], TOP = ['#f2efe6', '#2b4d86', '#c23b30', '#e8b84a', '#2f7a5a', '#1f2328', '#e07f9a', '#7fb4d6', '#f08a4b', '#6d4c8f', '#d9d2c2', '#13807f'], LOW = ['#2b3a55', '#1f2328', '#b9a57f', '#5a6268', '#7c2f2a', '#e8e2d2', '#30576e'], SUIT = ['#c23b30', '#17324f', '#f0c33c', '#111416', '#0f8a86', '#e8508a', '#f4f1e6', '#5a2f86'];
const C = new THREE.Color(), lin = h => { C.set(h); return [C.r, C.g, C.b]; };
// A figure to keep in a list. beach: in swimwear. Everything about the looks comes from the random source.
export function person(R, x, y, z, h, act, has = 0, o = {}) {
  const fem = o.fem ?? R() < 0.5, pick = a => lin(a[Math.floor(R() * a.length)]), skin = lin(o.skin || SKIN[Math.floor(R() * SKIN.length)]), suit = pick(SUIT); let top = pick(TOP), low = pick(LOW); if (o.beach) { top = fem ? suit : skin; low = suit; has |= HAS.bare; } else if (fem && act !== ACT.sit && act !== ACT.bike && R() < 0.4) has |= HAS.skirt; if (o.top) top = lin(o.top); if (o.low) low = lin(o.low); if (fem) has |= HAS.hair; if (!o.beach && R() < 0.12) has |= HAS.hat;
  return { x, y, z, h, act, has, day: o.day, ph: R(), sp: o.sp ?? 1, k: o.k ?? (fem ? 0.93 : 0.99) * (0.95 + R() * 0.1), skin, top, low, hair: o.grey ? 0.9 : R(), fem: fem ? 1 : 0 };
}
export class Crowd {
  constructor(max = DEV.phone ? [90, 200, 520] : [90, 520]) {
    if (!MAT) materials(); this.group = new THREE.Group(); this.view = null; this.lod = max.map((_, i) => { const g = body(i), b = new THREE.InstancedInterleavedBuffer(new Float32Array(max[i] * NF), NF, 1); b.setUsage(THREE.DynamicDrawUsage); ['iP', 'iQ', 'iS', 'iT', 'iU'].forEach((n, k) => g.setAttribute(n, new THREE.InterleavedBufferAttribute(b, 4, k * 4))); g.instanceCount = 0; const m = new THREE.Mesh(g, MAT); m.frustumCulled = false; m.receiveShadow = i === 0; m.castShadow = i === 0; m.customDepthMaterial = DEPTH; if (i) m.layers.set(1); this.group.add(m); return { g, b, m, max: max[i], n: 0, tris: g.index.count / 3 }; });
  }
  begin(t, view = null) { this.view = view; /* a Wedge in the same metres as the figures: who is outside it is left out */ time.value = t; for (const l of this.lod) l.n = 0; }
  put(q, d2, x = q.x, y = q.y, z = q.z, h = q.h) { // d2: squared distance to the camera
    const w = this.view, L = this.lod; let k = L[2] ? d2 < 900 ? 0 : d2 < 6400 ? 1 : 2 : d2 < 3600 ? 0 : 1; if (w && !w.sees(x, z, 3.5) && (k || !w.lit(x, y + 1, z, 3.5))) return; while (L[k].n >= L[k].max) if (++k >= L.length) return; const l = L[k]; const a = l.b.array, i = l.n++ * NF; a[i] = x; a[i + 1] = y; a[i + 2] = z; a[i + 3] = h; a[i + 4] = q.act; a[i + 5] = q.ph; a[i + 6] = q.sp; a[i + 7] = q.has; a[i + 8] = q.skin[0]; a[i + 9] = q.skin[1]; a[i + 10] = q.skin[2]; a[i + 11] = q.k; a[i + 12] = q.top[0]; a[i + 13] = q.top[1]; a[i + 14] = q.top[2]; a[i + 15] = q.fem; a[i + 16] = q.low[0]; a[i + 17] = q.low[1]; a[i + 18] = q.low[2]; a[i + 19] = q.hair;
  }
  end() { for (const l of this.lod) { l.g.instanceCount = l.n; l.m.visible = l.n > 0; if (l.n) { l.b.clearUpdateRanges(); l.b.addUpdateRange(0, l.n * NF); l.b.needsUpdate = true; } } }
}
