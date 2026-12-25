// Shared by the towns and their landmarks: the one material that draws walls, windows and tiles, and the geometry it is merged into.
import * as THREE from 'three';
import { std, canvasTex } from './kit.js';
import { rng } from './env.js';

// What a surface is. The fragment shader draws accordingly.
export const S = { OLD: 0, VILLA: 1, BLOCK: 2, HALL: 3, STONE: 4, TILE: 5, FLAT: 6, SHOP: 7, CHURCH: 8, PLAIN: 9, PAINT: 10, GLOW: 11, STRIPE: 12, BOX: 13, HULL: 14, CABIN: 15, POND: 16 };
export const FH = 2.95; // storey height

// ---- the one material
const VERT = `
attribute vec4 aC, aS, aW; flat varying vec4 vS; varying vec4 vC, vW;`;
const GLSL = `
flat varying vec4 vS; varying vec4 vC, vW; uniform sampler2D uTn, uTile; uniform float uNight;
float hs(vec2 p){ p = fract(p * vec2(.1031, .11369) + p.yx * .0137); p += dot(p, p.yx + 19.19); return fract((p.x + p.y) * p.x); }
float cov(float x, float h, float w){ return clamp((h - abs(x)) / w + .5, 0., 1.) * min(1., 2. * h / w); }
void town(inout vec3 c, inout float rough, inout vec3 emi){
  float st = vS.x, sd = vS.y; vec2 q = vW.xy; float W = vW.z, H = vW.w; vec2 fw = max(fwidth(q), vec2(1e-4)); vec3 base = c;
  vec3 n1 = texture2D(uTn, q * .043 + sd * .173).rgb, n2 = texture2D(uTn, q * .31 + sd * .37).rgb; vec3 warm = mix(vec3(.46, .235, .075), vec3(.44, .30, .15), hs(vec2(sd, 3.)));
  if (st == 10.) return;
  if (st == 11.) { emi += c * (uNight * 1.6 + .02); return; }
  if (st == 5.) { // coppi: half-round tiles, bleached and patched
    if (!gl_FrontFacing) { c = vec3(.17, .125, .09); return; }
    float t = texture2D(uTile, vec2(q.x / 1.76, q.y / 2.6)).r; float near = exp(-max(fw.x, fw.y) * 5.); c *= mix(1., .42 + 1.12 * t, .35 + .65 * near); c *= .78 + .44 * n1.r; c = mix(c, vec3(.50, .36, .25), smoothstep(.46, .86, n1.g * .3 + n2.g * .7) * .32); c *= .86 + .28 * n2.r; c = mix(c, c * vec3(.62, .66, .55), smoothstep(.6, .85, n2.b) * .3);
    float ridge = cov(H - q.y, .13, fw.y); c = mix(c, base * 1.18, ridge * .7); c *= 1. - .35 * cov(q.y, .1, fw.y); return; }
  if (st == 13.) { // stacked containers: a colour per box, ribbed steel, corner posts, door bars on the short ends
    float lv = floor(max(q.y, 0.) / 2.6), y = q.y - lv * 2.6, h = hs(vec2(lv * 3.7 + sd, sd * .31 + floor(q.x / 12.35))), g = hs(vec2(sd + lv, h * 9.)); vec3 k = h < .2 ? vec3(.36, .055, .035) : h < .36 ? vec3(.03, .09, .23) : h < .48 ? vec3(.52, .20, .035) : h < .58 ? vec3(.035, .19, .11) : h < .72 ? vec3(.50, .50, .47) : h < .82 ? vec3(.20, .035, .05) : h < .92 ? vec3(.055, .28, .36) : vec3(.62, .42, .04);
    k *= .75 + .45 * n1.r; k = mix(k, vec3(.19, .085, .04), smoothstep(.62, .85, n2.g) * .55); float X = mod(q.x, 12.35), near = exp(-fw.x * 9.);
    if (W < 3.) { k *= 1. - .45 * near * max(cov(abs(X - W * .5) - .45, .05, fw.x), cov(X - W * .5, .03, fw.x)); } else { k *= 1. - .34 * near * step(.5, fract(X / .28)); float lg = cov(X - 3.2, 1.9, fw.x) * cov(y - 1.6, .42, fw.y) * step(.45, g) * step(.35, hs(floor(vec2(X, y) / vec2(.55, .9)) + sd)); k = mix(k, vec3(.72), lg * .8); }
    k *= 1. - .6 * cov(y, .08, fw.y); k *= 1. - .3 * cov(y - 2.6, .1, fw.y); c = k; rough = .62; return; }
  if (st == 14.) { // plated steel: weld seams, a few streaks of rust from the scuppers
    float pl = max(cov(fract(q.x / 9.) - .5, .004, fw.x / 9.), cov(fract(q.y / 2.6) - .5, .01, fw.y / 2.6)); c *= .88 + .24 * n1.r; c *= 1. - .16 * pl * exp(-fw.x * 3.); float sk = texture2D(uTn, vec2(q.x * .11 + sd, q.y * .012)).g; c = mix(c, vec3(.20, .085, .035), smoothstep(.60, .82, sk) * .42 * fract(sd * .37)); rough = .38; return; }
  if (st == 16.) { c *= .85 + .3 * n2.g; rough = .07 + .05 * n1.r; return; } // still water
  if (st == 15.) { // white superstructure: a row of square windows to every deck, lit at night
    float nf = max(vS.w, 1.), nb = max(vS.z, 1.), fh = H / nf, cw = W / nb, iu = floor(q.x / cw), iv = floor(q.y / fh); vec2 p = vec2(q.x - (iu + .5) * cw, q.y - (iv + .55) * fh); float r = hs(vec2(iu + sd * 3., iv + sd)), g = cov(p.x, cw * .33, fw.x) * cov(p.y, fh * .21, fw.y) * step(0., q.y), far = smoothstep(.35, .9, fw.x / cw); g = mix(g, .28, far);
    c *= .9 + .16 * n1.r; c *= 1. - .3 * cov(q.y - iv * fh, .06, fw.y); c = mix(c, vec3(.022, .032, .042), g); emi += warm * g * uNight * step(.35, mix(r, 1., far)) * .9; rough = mix(.45, .12, g); return; }
  if (st == 6.) { c *= .8 + .4 * n1.r; c *= .9 + .2 * n2.g; return; }
  float ao = 1. - vC.a * .62 * exp(-max(q.y, 0.) / 4.2); float eave = 1. - .34 * exp(-max(H - q.y, 0.) / .42) * step(q.y, H + .05);
  if (st == 4. || st == 12.) { // squared limestone
    float cr = floor(q.y / .46), off = fract(cr * .5) * .9 + hs(vec2(cr, sd)) * .3; vec2 b = vec2(q.x / .92 + off, q.y / .46); vec2 f = abs(fract(b) - .5); float k = exp(-max(fw.x, fw.y) * 7.); float jn = max(cov(.5 - f.x, .017, fw.x / .92), cov(.5 - f.y, .034, fw.y / .46)); float r = hs(floor(b) + sd);
    if (st == 12.) c = mix(c, vec3(.60, .27, .17), cov(fract(q.y / 1.7) - .5, .25, fw.y / 1.7) * .62);
    c *= mix(1., (.86 + .26 * r) * (1. - .38 * jn), k); c *= .8 + .4 * n1.r; c *= mix(vec3(1.), vec3(.8, .78, .7), smoothstep(.55, .85, n1.b)); c *= ao; return; }
  // rendered walls: faded in patches, streaked by rain
  float streak = texture2D(uTn, vec2(q.x * .21 + sd, q.y * .017)).g; c *= .82 + .36 * n1.r; c *= .9 + .2 * n2.g * exp(-fw.x * 3.); c = mix(c, c * vec3(.66, .63, .58), smoothstep(.52, .8, streak) * .45); vec3 glass = vec3(.028, .036, .042), ston = vec3(.62, .57, .48);
  float nb = max(vS.z, 1.), nf = max(vS.w, 1.), cw = W / nb, fh = H / nf, iu = clamp(floor(q.x / cw), 0., nb - 1.), iv = floor(q.y / fh), in_ = step(0., q.y) * step(q.y, H); vec2 p = vec2(q.x - (iu + .5) * cw, q.y - iv * fh); vec2 id = vec2(iu + sd * 17., iv + sd * 5.); float r = hs(id), r2 = hs(id + 41.3), r3 = hs(id + 7.7);
  float far = smoothstep(.3, .75, max(fw.x / cw, fw.y / fh)), lit = step(.56, r2) * uNight, rec; vec3 det = c; float g = 0.;
  if (st == 8.) { // church: tall round-headed windows high in the wall
    float cy = H * .62, hw = .55, hh = min(1.7, H * .16); vec2 w = vec2(p.x, q.y - cy); float top = length(vec2(w.x, w.y - hh)) - hw, m = max(cov(w.x, hw, fw.x) * cov(w.y, hh, fw.y), clamp(.5 - top / fw.x, 0., 1.) * step(hh, w.y)), top2 = length(vec2(w.x, w.y - hh)) - hw - .22, fr = max(cov(w.x, hw + .22, fw.x) * cov(w.y + .1, hh + .1, fw.y), clamp(.5 - top2 / fw.x, 0., 1.) * step(hh, w.y)); m *= in_; fr *= in_;
    det = mix(c, ston * 1.2, fr); det = mix(det, glass, m); emi += warm * m * uNight * .35; rough = mix(rough, .15, m); det = mix(det, ston, cov(q.y - .35, .5, fw.y) * .8); det = mix(det, ston * 1.15, cov(H - .22 - q.y, .22, fw.y)); c = mix(det, mix(c, glass, .05), far) * ao * eave; return; }
  if (st == 3.) { // halls: ribbed sheet, a strip of windows, big doors
    float rib = .5 + .5 * sin(q.x * 9.); det *= mix(1., .86 + .2 * rib, exp(-fw.x * 3.)); float s = cov(q.y - H + 1.7, .55, fw.y) * cov(p.x, cw * .5 - .08, fw.x); float dr = cov(p.x, min(2., cw * .36), fw.x) * cov(q.y - 2., 2., fw.y) * step(.6, hs(vec2(iu, sd))) * step(5., H); det = mix(det, glass, s); det = mix(det, base * .45, dr); emi += warm * s * step(.7, r2) * uNight * .5; rough = mix(rough, .2, s); c = mix(det, mix(c, glass, .1), far) * ao; return; }
  if (st == 2.) { // blocks and hotels: balcony bands, loggias in shade behind
    float rail = cov(p.y - .5, .5, fw.y), slab = cov(p.y - fh + .1, .12, fw.y), op = 1. - max(rail, slab), dv = 1. - cov(p.x, cw * .5 - .11, fw.x); float gl = cov(p.x + cw * .1, cw * .27, fw.x) * op; vec3 sh = c * .46; det = mix(sh, glass, gl); float cur = step(.5, r) * gl; det = mix(det, vec3(.5, .47, .4), cur * .55); vec3 rl = mix(c, mix(c, vec3(.35, .42, .46), .6), step(.55, fract(sd * .37))); det = mix(det, rl * .98, rail); det = mix(det, c, max(slab, dv * op)); vec3 aw = hs(vec2(sd, 9.)) > .5 ? vec3(.42, .15, .08) : vec3(.55, .42, .22); det = mix(det, aw, step(.8, r3) * cov(p.y - fh + .5, .32, fw.y) * (1. - dv)); emi += warm * gl * lit * (.5 + .5 * r) * .85; rough = mix(rough, .16, gl); float k = in_; det = mix(c, det, k);
    c = mix(det, mix(c, c * .42, k * .34), far); emi = mix(emi, warm * uNight * .085 * k, far); c *= ao; return; }
  // houses: windows with stone frames, louvred shutters, a door, shops below
  float shop = st == 7. ? step(iv, .5) * step(0., q.y) : 0., hw = st == 9. ? .55 : .45, hh = st == 9. ? .62 : .69; float cy = fh * .54; if (iv >= nf - .5 && st == 0. && r3 > 0. && fract(sd * .29) > .6) { hh = .42; cy = fh * .6; }
  float on = in_ * step(.05, r) * step(1.5, cw) * (1. - shop); float door = st < 1.5 || st == 7. ? step(iv, .5) * step(abs(iu - floor(fract(sd * .61) * nb)), .5) * (1. - shop) * step(0., q.y) : 0.; vec2 w = vec2(p.x, p.y - cy); on *= 1. - door;
  g = cov(w.x, hw, fw.x) * cov(w.y, hh, fw.y) * on; float fr = cov(w.x, hw + .13, fw.x) * cov(w.y, hh + .13, fw.y) * on, sill = cov(w.x, hw + .22, fw.x) * cov(w.y + hh + .15, .06, fw.y) * on; vec3 fc = mix(ston * 1.25, vec3(.8, .78, .72), step(.5, fract(sd * .43)));
  float cap = cov(q.y - H + .16, .16, fw.y), pl = cov(q.y - .25, .55, fw.y); det = mix(det, fc * .92, cap * .75); det = mix(det, ston * .72, pl * .7); det = mix(det, fc, max(fr, sill)); vec3 gc = glass * (1. + 2.2 * r3); float bars = max(1. - cov(abs(w.x) - .24, .215, fw.x), cov(w.y - hh * .3, .025, fw.y)); gc = mix(gc, vec3(.62, .6, .55), bars * .75 * g); gc *= 1. - .55 * smoothstep(hh * .35, hh, w.y); det = mix(det, gc, g); emi += warm * g * (1. - bars * .8) * lit * (.55 + .6 * r3);
  if (st != 9. && hs(vec2(sd, 77.)) < (st == 1. ? .55 : .93)) { float ci = hs(vec2(sd, 55.)); vec3 sc = ci < .5 ? vec3(.045, .125, .075) : ci < .74 ? vec3(.15, .075, .035) : ci < .9 ? vec3(.12, .19, .17) : vec3(.36, .33, .27); float sr = hs(id + 91.), cl = step(sr, .24), xs = abs(w.x) - mix(hw + .29, hw * .5, cl); float s = cov(xs, mix(.27, hw * .5 - .01, cl), fw.x) * cov(w.y, hh + .03, fw.y) * on; float lv = .72 + .4 * smoothstep(.2, .8, abs(fract(w.y / .11) - .5) * 2.); det = mix(det, sc * mix(.94, lv, exp(-fw.y * 14.)), s); emi *= 1. - s; g *= 1. - s; float ds = cov(w.x + .06, hw + .6, fw.x) * cov(w.y + .1, hh, fw.y) * (1. - max(max(fr, s), sill)) * on; det *= 1. - .22 * ds; }
  if (door > .5) { float dm = cov(p.x, .55, fw.x) * cov(p.y - 1.1, 1.15, fw.y), df = cov(p.x, .73, fw.x) * cov(p.y - 1.2, 1.24, fw.y); det = mix(det, fc, df); det = mix(det, hs(vec2(sd, 5.)) < .5 ? vec3(.12, .065, .03) : vec3(.05, .1, .075), dm); }
  if (shop > .5) { float ar = step(.5, fract(sd * .53)), sw = min(cw * .39, 1.55), sh = min(2.45, fh * .8); float bx = cov(p.x, sw, fw.x) * cov(p.y - sh * .5, sh * .5, fw.y), rr = length(vec2(p.x, max(p.y - (sh + .25 - sw), 0.))) - sw, am = clamp(.5 - rr / fw.x, 0., 1.) * step(0., p.y); float o = mix(bx, am, ar), of = mix(cov(p.x, sw + .17, fw.x) * cov(p.y - sh * .5, sh * .5 + .17, fw.y), clamp(.5 - (rr - .22) / fw.x, 0., 1.), ar); det = mix(det, fc, of); float mu = 1. - cov(abs(p.x) - sw * .5, sw * .5 - .04, fw.x); vec3 inn = mix(vec3(.05, .047, .045), vec3(.25, .19, .13), r * smoothstep(sh, 0., p.y)); { vec2 gd = floor(p / vec2(.17, .4)) + id * 7.; float gn = hs(gd); inn = mix(inn, mix(vec3(gn), vec3(gn, hs(gd + 3.7), hs(gd + 8.1)), .35) * vec3(.42, .36, .29), exp(-fw.x * 9.) * step(p.y, 1.75) * step(.3, p.y) * step(.42, gn) * step(fract(p.y / .4), .72)); inn += glass * .55 * smoothstep(.2, sh, p.y); } det = mix(det, mix(inn, vec3(.2, .13, .08), mu), o); emi += warm * o * (1. - mu) * uNight * step(.25, r2) * .8 * smoothstep(-.6, 1.6, p.y); g = max(g, o * .7); }
  rough = mix(rough, .13, g * (1. - far)); vec3 avg = mix(c, vec3(.1, .1, .085), .17 * in_); c = mix(det, avg, far) * ao * eave; emi = mix(emi, warm * uNight * .075 * in_, far);
}`;
let MAT = null; export const uNight = { value: 0 };
export function townMaterial() {
  if (MAT) return MAT; const N = 128, d = new Uint8Array(N * N * 4), R = rng(3), oct = c => { const o = new Float32Array(N * N); for (const [f, a] of [[4, 0.5], [8, 0.28], [16, 0.14], [32, 0.08]]) { const g = Float32Array.from({ length: f * f }, () => R()); for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) { const x = i / N * f, y = j / N * f, xi = x | 0, yi = y | 0, s = v => v * v * (3 - 2 * v), u = s(x - xi), v = s(y - yi), G = (p, q) => g[(q % f) * f + p % f]; o[j * N + i] += a * ((G(xi, yi) * (1 - u) + G(xi + 1, yi) * u) * (1 - v) + (G(xi, yi + 1) * (1 - u) + G(xi + 1, yi + 1) * u) * v); } } for (let k = 0; k < N * N; k++) d[k * 4 + c] = Math.min(255, Math.max(0, (0.5 + (o[k] - 0.5) * 1.9) * 255)); };
  oct(0); oct(1); oct(2); for (let k = 0; k < N * N; k++) d[k * 4 + 3] = 255; const tn = new THREE.DataTexture(d, N, N); tn.wrapS = tn.wrapT = THREE.RepeatWrapping; tn.minFilter = THREE.LinearMipmapLinearFilter; tn.magFilter = THREE.LinearFilter; tn.generateMipmaps = true; tn.anisotropy = 4; tn.needsUpdate = true;
  const tile = canvasTex(256, 256, (c, W, H) => { const nx = 8, ny = 8, a = W / nx, b = H / ny; for (let i = 0; i < nx; i++) for (let j = 0; j < ny; j++) { const k = 0.82 + R() * 0.26; for (let q = 0; q < a; q++) { const s = q / a, l = s < 0.62 ? 0.42 + 0.58 * Math.sin(s / 0.62 * Math.PI) : 0.2 + 0.12 * Math.sin((s - 0.62) / 0.38 * Math.PI); const v = Math.min(255, 215 * l * k) | 0; c.fillStyle = `rgb(${v},${v},${v})`; c.fillRect(i * a + q, j * b, 1, b); } c.fillStyle = 'rgba(0,0,0,.45)'; c.fillRect(i * a, j * b + b - 3, a * 0.64, 3); } }, { srgb: false, repeat: true, aniso: 8 });
  const extra = s => { s.uniforms.uTn = { value: tn }; s.uniforms.uTile = { value: tile }; s.uniforms.uNight = uNight; s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>' + VERT).replace('#include <begin_vertex>', '#include <begin_vertex>\n vC = vec4(aC.rgb * aC.rgb, aC.a); vS = aS; vW = aW / 64.0;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\n' + GLSL).replace('#include <color_fragment>', 'vec3 tEmi = vec3(0.); float tR = roughness; diffuseColor.rgb = vC.rgb; town(diffuseColor.rgb, tR, tEmi); if (!gl_FrontFacing) diffuseColor.rgb = min(diffuseColor.rgb * 2.2, vec3(.8));').replace('#include <roughnessmap_fragment>', 'float roughnessFactor = tR;').replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance += tEmi;'); }; extra.key = 'town';
  return MAT = std({ roughness: 0.93, side: THREE.DoubleSide }, extra);
}

// ---- merged geometry with everything the shader needs per corner
const lin = new THREE.Color(), cache = new Map();
export const rgb = (hex, k = 1) => { let c = cache.get(hex); if (!c) { lin.set(hex); c = [Math.sqrt(lin.r) * 255, Math.sqrt(lin.g) * 255, Math.sqrt(lin.b) * 255]; cache.set(hex, c); } return k === 1 ? c : [Math.min(255, c[0] * k), Math.min(255, c[1] * k), Math.min(255, c[2] * k)]; };
export class Merge {
  constructor(n = 1024) { this.n = 0; this.m = 0; this.alloc(n); this.lo = [1e9, 1e9, 1e9]; this.hi = [-1e9, -1e9, -1e9]; }
  alloc(n) { const o = this.pos ? this : null, g = (T, k, a) => { const b = new T(n * k); if (a) b.set(a); return b; }; this.pos = g(Float32Array, 3, o?.pos); this.nor = g(Int8Array, 4, o?.nor); this.col = g(Uint8Array, 4, o?.col); this.sty = g(Uint8Array, 4, o?.sty); this.wal = g(Int16Array, 4, o?.wal); if (!o || o.idx.length < n * 2) this.idx = g(Uint32Array, 2, o?.idx); this.cap = n; }
  v(x, y, z, nx, ny, nz, c, ao, st, sd, nb, nf, u, v, W, H) { const i = this.n++; if (i >= this.cap) this.alloc(this.cap * 2); const a = i * 3, b = i * 4; this.pos[a] = x; this.pos[a + 1] = y; this.pos[a + 2] = z; this.nor[b] = nx * 127; this.nor[b + 1] = ny * 127; this.nor[b + 2] = nz * 127; this.col[b] = c[0]; this.col[b + 1] = c[1]; this.col[b + 2] = c[2]; this.col[b + 3] = ao * 255; this.sty[b] = st; this.sty[b + 1] = sd; this.sty[b + 2] = nb; this.sty[b + 3] = nf; this.wal[b] = u * 64; this.wal[b + 1] = v * 64; this.wal[b + 2] = W * 64; this.wal[b + 3] = H * 64; const l = this.lo, h = this.hi; if (x < l[0]) l[0] = x; if (y < l[1]) l[1] = y; if (z < l[2]) l[2] = z; if (x > h[0]) h[0] = x; if (y > h[1]) h[1] = y; if (z > h[2]) h[2] = z; return i; }
  tri(a, b, c) { if (this.m + 3 > this.idx.length) { const o = this.idx; this.idx = new Uint32Array(o.length * 2); this.idx.set(o); } this.idx[this.m++] = a; this.idx[this.m++] = b; this.idx[this.m++] = c; }
  // wall from (x0,z0) to (x1,z1), left to right as seen from outside; y0 is the ground floor, H the height drawn on
  wall(x0, z0, x1, z1, yb, yt, y0, H, c, ao, st, sd, nb, nf) { const dx = x1 - x0, dz = z1 - z0, W = Math.hypot(dx, dz) || 1e-3, nx = -dz / W, nz = dx / W, a = this.v(x0, yb, z0, nx, 0, nz, c, ao, st, sd, nb, nf, 0, yb - y0, W, H), b = this.v(x1, yb, z1, nx, 0, nz, c, ao, st, sd, nb, nf, W, yb - y0, W, H), d = this.v(x1, yt, z1, nx, 0, nz, c, ao, st, sd, nb, nf, W, yt - y0, W, H), e = this.v(x0, yt, z0, nx, 0, nz, c, ao, st, sd, nb, nf, 0, yt - y0, W, H); this.tri(a, b, d); this.tri(a, d, e); }
  // flat polygon, counter-clockwise from outside; drawn metres run along its first edge and up from it
  poly(p, c, st, sd = 0, ao = 0, H = 0, nb = 1, nf = 1) { const a = p[0], b = p[1], q = p[p.length - 1]; let ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2]; const L = Math.hypot(ux, uy, uz) || 1; ux /= L; uy /= L; uz /= L; const s = p[2], fx = s[0] - a[0], fy = s[1] - a[1], fz = s[2] - a[2]; let nx = uy * fz - uz * fy, ny = uz * fx - ux * fz, nz = ux * fy - uy * fx; const l = Math.hypot(nx, ny, nz) || 1; nx /= l; ny /= l; nz /= l; const vx = ny * uz - nz * uy, vy = nz * ux - nx * uz, vz = nx * uy - ny * ux; if (!H) for (const o of p) H = Math.max(H, (o[0] - a[0]) * vx + (o[1] - a[1]) * vy + (o[2] - a[2]) * vz); const base = this.n; for (const o of p) { const ex = o[0] - a[0], ey = o[1] - a[1], ez = o[2] - a[2]; this.v(o[0], o[1], o[2], nx, ny, nz, c, ao, st, sd, nb, nf, ex * ux + ey * uy + ez * uz, ex * vx + ey * vy + ez * vz, L, H); } for (let i = 1; i < p.length - 1; i++) this.tri(base, base + i, base + i + 1); }
  mesh(mat) { const g = new THREE.BufferGeometry(), n = this.n, A = (T, a, k, norm) => new T(a.slice(0, n * k), k, norm); g.setAttribute('position', A(THREE.BufferAttribute, this.pos, 3)); g.setAttribute('normal', A(THREE.BufferAttribute, this.nor, 4, true)); g.setAttribute('aC', A(THREE.BufferAttribute, this.col, 4, true)); g.setAttribute('aS', A(THREE.BufferAttribute, this.sty, 4)); g.setAttribute('aW', A(THREE.BufferAttribute, this.wal, 4)); g.setIndex(new THREE.BufferAttribute(n < 65536 ? Uint16Array.from(this.idx.subarray(0, this.m)) : this.idx.slice(0, this.m), 1)); const c = new THREE.Vector3(...this.lo).add(new THREE.Vector3(...this.hi)).multiplyScalar(0.5); g.boundingSphere = new THREE.Sphere(c, c.distanceTo(new THREE.Vector3(...this.hi))); const m = new THREE.Mesh(g, mat); m.castShadow = false; m.receiveShadow = true; return m; }
}

// ---- roofs over a box turned by a (radians, width axis from east towards south)
export function roof(M, x, z, w, d, ca, sa, y, rise, type, rc, wc, ov, sd, ao = 0, wst = S.PLAIN) { // type 0 gable, 1 hip, 2 pyramid
  const P = (a, h, b) => [x + a * ca - b * sa, h, z + a * sa + b * ca], w2 = w / 2 + (type ? ov : ov * 0.55), d2 = d / 2 + ov, e = y - ov * rise / (d / 2), t = y + rise, rx = type === 2 ? 0.01 : type ? Math.max(0.01, w / 2 - d / 2 * 0.95) : w2;
  M.poly([P(-w2, e, d2), P(w2, e, d2), P(rx, t, 0), P(-rx, t, 0)], rc, S.TILE, sd); M.poly([P(w2, e, -d2), P(-w2, e, -d2), P(-rx, t, 0), P(rx, t, 0)], rc, S.TILE, sd);
  if (type) { M.poly([P(w2, e, d2), P(w2, e, -d2), P(rx, t, 0)], rc, S.TILE, sd); M.poly([P(-w2, e, -d2), P(-w2, e, d2), P(-rx, t, 0)], rc, S.TILE, sd); }
  else { const W = w / 2; M.poly([P(W, y, d / 2), P(W, y, -d / 2), P(W, t - 0.03, 0)], wc, wst, sd, 0, 50); M.poly([P(-W, y, -d / 2), P(-W, y, d / 2), P(-W, t - 0.03, 0)], wc, wst, sd, 0, 50); }
}

// box in a turned local frame, no bottom
Merge.prototype.box = function (x, z, ca, sa, a, b, w, d, y0, y1, c, st = 9, sd = 0, o = {}) {
  const P = (p, r) => [x + p * ca - r * sa, z + p * sa + r * ca], k = [P(a - w / 2, b + d / 2), P(a + w / 2, b + d / 2), P(a + w / 2, b - d / 2), P(a - w / 2, b - d / 2)]; const base = o.y0 ?? y0, H = o.H ?? y1 - base; for (let i = 0; i < 4; i++) { const p = k[i], q = k[(i + 1) % 4], W = i % 2 ? d : w; this.wall(p[0], p[1], q[0], q[1], y0, y1, base, H, c, o.ao || 0, (o.st4 ? o.st4[i] : st), sd, o.nb ? o.nb[i % 2] : Math.max(1, Math.round(W / (o.bay || 3))), o.nf || 1); }
  if (o.cap !== false) this.poly([[k[0][0], y1, k[0][1]], [k[1][0], y1, k[1][1]], [k[2][0], y1, k[2][1]], [k[3][0], y1, k[3][1]]], o.cap || c, o.capSt ?? (st === S.PAINT ? S.PAINT : S.FLAT), sd); return this;
};

