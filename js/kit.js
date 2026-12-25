// Small modelling kit: every solid in the harbour is built from these, merged by material with vertex colours.
import * as THREE from 'three';

// Shared atmosphere: haze above water, absorption below it. Every material reads the same uniforms.
export const AIR = {
  uHaze: { value: new THREE.Color(0.6, 0.7, 0.8) }, uHazeK: { value: 0.0012 }, uSunGlow: { value: new THREE.Color(1, 0.9, 0.7) }, uSunDir: { value: new THREE.Vector3(0.4, 0.6, 0.3) },
  uScatter: { value: new THREE.Color(0.01, 0.16, 0.2) }, uAbs: { value: new THREE.Vector3(0.42, 0.11, 0.09) }, uTime: { value: 0 },
  uWl: { value: new THREE.Vector3(0, 0, 0) }, // x, z and height of the wave the boat is on: the waterline there, still water further off
  uAirT: null, uSub: { value: new THREE.Vector4(0, 0, 0, 0) }, uNear: { value: 0.12 }, uSunIn: { value: new THREE.Vector3(0, 1, 0) }, uSunW: { value: new THREE.Color(0, 0, 0) }, // for an eye close to the surface (deep.js): its height there, its slopes, 1 when in use; the sun as the water bends it, and its light
};
AIR.uAirT = AIR.uTime; // the same clock under a name no material uses for its own
export const AIR_GLSL = `
uniform vec3 uHaze, uSunGlow, uSunDir, uScatter, uAbs, uSunIn, uSunW; uniform float uHazeK, uNear, uAirT; uniform vec3 uWl; uniform vec4 uSub; varying vec3 vWP;
// the surface near the eye is a plane; whether a pixel looks through air or water is decided where its ray meets the near plane. > 0: metres under
float sunk(vec3 v){ vec3 q = v * (uNear / max(-(viewMatrix * vec4(v, 0.0)).z, .05)); return uSub.x + dot(q.xz, uSub.yz) - cameraPosition.y - q.y; }
float surfAt(vec2 p){ vec2 d = p - cameraPosition.xz; float r = length(d); return (uSub.x + dot(d, uSub.yz)) * smoothstep(9.0, 2.0, r) + uSub.x * .5 * smoothstep(2.0, 9.0, r) * smoothstep(60.0, 9.0, r); }
float dn3(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); vec4 h = fract(sin(vec4(0.0, 1.0, 57.0, 58.0) + dot(i, vec2(1.0, 57.0))) * 43758.5453); return mix(mix(h.x, h.y, f.x), mix(h.z, h.w, f.x), f.y); }
// what open water looks like in a direction: bright above, dark below, with the sun's rays fanning out through it
vec3 waterGlow(vec3 v){
  float D = max(uSub.x - cameraPosition.y, 0.0), up = smoothstep(-1.0, 1.0, v.y); vec3 c = uScatter * vec3(.9, .96, 1.16) * (.9 + 4.2 * up * up) * exp(-uAbs * D * .42);
  float s = max(dot(v, uSunIn), 0.0); vec3 a = normalize(cross(uSunIn, vec3(.31, .12, .94))), b = cross(uSunIn, a); vec2 q = vec2(dot(v, a), dot(v, b)); float an = atan(q.y, q.x);
  float ray = dn3(vec2(an * 9.0 + 30.0, uAirT * .33)) * dn3(vec2(an * 21.0 + 80.0, uAirT * .47 + 9.0)); ray = smoothstep(.12, .62, ray) * smoothstep(.02, .2, length(q));
  return c + (uSunW * .014 + uScatter * uSunW * .3) * exp(-uAbs * D * .5) * (pow(s, 3.0) * (.3 + 1.9 * ray) + pow(s, 48.0) * 1.6);
}
vec3 waterThin(float L){ return exp(-(uAbs * .42 + .045) * L); }
float caustic(vec2 p){ vec2 q = mod(p * 1.1, 6.2831853) - 250.0, i = q; float c = 1.0, t = uAirT * .75; for (int n = 1; n < 5; n++) { float k = t * (1.0 - 3.2 / float(n)); i = q + vec2(cos(k - i.x) + sin(k + i.y), sin(k - i.y) + cos(k + i.x)); c += 1.0 / length(vec2(q.x / (sin(i.x + k) * 200.0), q.y / (cos(i.y + k) * 200.0))); } return pow(clamp(1.17 - pow(c / 4.0, 1.4), 0.0, 1.0), 8.0); }
vec3 airy(vec3 c){
  vec3 d = vWP - cameraPosition; float L = length(d);
  vec2 wq = vWP.xz - uWl.xy; float wl = uWl.z * exp(-dot(wq, wq) * .004);
  if (uSub.w > .5) {
    vec3 v = d / L; wl = surfAt(vWP.xz); float D = wl - vWP.y;
    if (sunk(v) > 0.0) {
      float in_ = D > 0.0 ? L : L * clamp((uSub.x - cameraPosition.y) / max(vWP.y - cameraPosition.y, .02), 0.0, 1.0);
      if (D > 0.0) { vec2 cp = vWP.xz + uSunIn.xz / max(uSunIn.y, .3) * D; c *= exp(-uAbs * D * .4) * (1.35 + dot(uSunW, vec3(.33)) * 1.1 * (caustic(cp) - .15) * smoothstep(0.0, .5, D) * exp(-D * .1) * smoothstep(26.0, 8.0, L)); }
      vec3 T = waterThin(in_); return c * T + waterGlow(v) * (1.0 - T);
    }
  }
  float wd = wl - vWP.y, eye = uSub.w > .5 ? max(cameraPosition.y, wl + .04) : cameraPosition.y;
  if (wd > 0.005 && eye > wl) { float p = L * wd / max(eye - vWP.y, 0.05); vec3 T = exp(-uAbs * (p + 0.7 * wd)); c = c * T + uScatter * (1.0 - T); }
  float s = pow(max(dot(d / L, uSunDir), 0.0), 6.0); vec3 hz = mix(uHaze, uSunGlow, s * 0.55);
  return mix(c, hz, (1.0 - exp(-L * uHazeK * 0.62)) * 0.92);
}`;
export function patch(m, extra) {
  m.fog = false;
  m.onBeforeCompile = s => {
    Object.assign(s.uniforms, AIR);
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vWP;').replace('#include <fog_vertex>', '{ vec3 q = mvPosition.xyz - viewMatrix[3].xyz; vWP = q * mat3(viewMatrix); }');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\n' + AIR_GLSL).replace('#include <opaque_fragment>', '#include <opaque_fragment>\n gl_FragColor.rgb = airy(gl_FragColor.rgb);');
    if (extra) extra(s);
  };
  m.customProgramCacheKey = () => 'air' + (extra ? extra.toString().length + (extra.key || '') : '');
  return m;
}
export const std = (o, extra) => patch(new THREE.MeshStandardMaterial(o), extra);

const C = new THREE.Color(), V = (x, y, z) => new THREE.Vector3(x, y, z);
export const mats = {};
export function initMats() {
  mats.matte = std({ vertexColors: true, roughness: 0.82 });
  mats.gloss = std({ vertexColors: true, roughness: 0.28, metalness: 0.0, envMapIntensity: 1.1 });
  mats.hull = std({ vertexColors: true, roughness: 0.22, metalness: 0.0, envMapIntensity: 1.1 });
  mats.metal = std({ vertexColors: true, roughness: 0.3, metalness: 0.92 });
  mats.rope = std({ vertexColors: true, roughness: 0.95 });
  mats.glass = std({ color: '#10181d', roughness: 0.08, metalness: 0.4 });
}

// Boxes, bars and balls come by the thousand, mostly in a few sizes: each size is made once and then only put in its place
const shapes = new Map(), M3 = new THREE.Matrix3(), shape = (key, make) => { let s = shapes.get(key); if (s) return s; const o = make(), g = o.toNonIndexed(), A = o.attributes; s = { P: g.attributes.position.array, N: g.attributes.normal.array, Q: A.position.array, M: A.normal.array, I: o.index.array }; if (shapes.size > 1500) shapes.clear(); shapes.set(key, s); return s; };

export class Builder {
  // shared: corners that triangles have in common are kept once, a third to a half of the memory. The triangles are then in idx, so not for whoever takes them apart again
  constructor(shared = false) { this.parts = {}; this.shared = shared; }
  _p(m) { return this.parts[m] || (this.parts[m] = { pos: [], nor: [], col: [], idx: this.shared ? [] : null }); }
  _i(p, I, n) { if (!p.idx) return; const o = p.pos.length / 3; for (let i = 0; i < n; i++) p.idx.push(o + (I ? I[i] : i)); } // call it before the corners go in
  geo(g, mat, color, mx) {
    if (g.index && !(this.shared && g.attributes.normal)) g = g.toNonIndexed(); else g = g.clone(); if (mx) g.applyMatrix4(mx); if (!g.attributes.normal) g.computeVertexNormals();
    const p = this._p(mat), P = g.attributes.position.array, N = g.attributes.normal.array; C.set(color); this._i(p, g.index?.array, g.index ? g.index.count : P.length / 3);
    for (let i = 0; i < P.length; i++) { p.pos.push(P[i]); p.nor.push(N[i]); } for (let i = 0; i < P.length / 3; i++) p.col.push(C.r, C.g, C.b); return this;
  }
  // the same for one of the shapes above; tall: stretched so far along its axis first
  put({ P, N, Q, M, I }, mat, color, mx, tall = 1) {
    const p = this._p(mat), { pos, nor, col } = p, m = mx.elements, n = M3.getNormalMatrix(mx).elements; C.set(color); if (this.shared) { this._i(p, I, I.length); P = Q; N = M; }
    for (let i = 0; i < P.length; i += 3) {
      const x = P[i], y = P[i + 1] * tall, z = P[i + 2], a = N[i], b = N[i + 1], c = N[i + 2], u = n[0] * a + n[3] * b + n[6] * c, v = n[1] * a + n[4] * b + n[7] * c, w = n[2] * a + n[5] * b + n[8] * c, l = Math.sqrt(u * u + v * v + w * w) || 1;
      pos.push(m[0] * x + m[4] * y + m[8] * z + m[12], m[1] * x + m[5] * y + m[9] * z + m[13], m[2] * x + m[6] * y + m[10] * z + m[14]); nor.push(u / l, v / l, w / l); col.push(C.r, C.g, C.b);
    } return this;
  }
  box(mat, color, x, y, z, w, h, d, ry = 0, rx = 0, rz = 0) { const m = new THREE.Matrix4().compose(V(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz, 'YXZ')), V(1, 1, 1)); return this.put(shape(`b${w},${h},${d}`, () => new THREE.BoxGeometry(w, h, d)), mat, color, m); }
  // round bar between two points
  bar(mat, color, a, b, r0, r1 = r0, seg = 6) {
    const A = V(...a), B = V(...b), L = A.distanceTo(B); if (L < 1e-5) return this; const q = new THREE.Quaternion().setFromUnitVectors(V(0, 1, 0), B.clone().sub(A).normalize());
    const even = r0 === r1, h = even ? 1 : L; return this.put(shape(`c${r1},${r0},${h},${seg}`, () => new THREE.CylinderGeometry(r1, r0, h, seg, 1)), mat, color, new THREE.Matrix4().compose(A.add(B).multiplyScalar(0.5), q, V(1, 1, 1)), even ? L : 1);
  }
  cap(mat, color, a, b, r, seg = 7) { const A = V(...a), B = V(...b), L = Math.max(0.001, A.distanceTo(B)); const q = new THREE.Quaternion().setFromUnitVectors(V(0, 1, 0), B.clone().sub(A).normalize()); return this.put(shape(`p${r},${L},${seg}`, () => new THREE.CapsuleGeometry(r, L, 3, seg)), mat, color, new THREE.Matrix4().compose(A.add(B).multiplyScalar(0.5), q, V(1, 1, 1))); }
  tube(mat, color, pts, r, seg = 24, rs = 6, closed = false) { return this.geo(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map(p => V(...p)), closed), seg, r, rs, closed), mat, color); }
  ball(mat, color, x, y, z, r, sy = 1, seg = 10) { return this.put(shape(`s${r},${seg}`, () => new THREE.SphereGeometry(r, seg, Math.ceil(seg * 0.7))), mat, color, new THREE.Matrix4().makeScale(1, sy, 1).setPosition(x, y, z)); }
  disc(mat, color, a, b, r, seg = 14) { return this.bar(mat, color, a, b, r, r, seg); }
  // surface through a grid of points rows[i][j]; smooth normals
  sheet(mat, color, rows, flip = false) { return this.geo(sheetGeo(rows, flip), mat, color); }
  // one smooth skin through many rings, with a colour per segment
  skin(mat, rows, cols, sub = 1) {
    const g = sheetGeo(rows, 'ring').toNonIndexed(), m = rows[0].length - 1, p = this._p(mat), P = g.attributes.position.array, N = g.attributes.normal.array;
    this._i(p, null, P.length / 3); // close the seam of the ring so the normals match
    for (let i = 0; i < P.length; i++) { p.pos.push(P[i]); p.nor.push(N[i]); }
    for (let i = 0; i < rows.length - 1; i++) { C.set(cols[Math.min(cols.length - 1, Math.floor(i / sub))]); for (let q = 0; q < m * 6; q++) p.col.push(C.r, C.g, C.b); } return this;
  }
  quad(mat, color, a, b, c, d, ref) { if (ref) { const e = b.map((v, i) => v - a[i]), f = c.map((v, i) => v - a[i]), n = [e[1] * f[2] - e[2] * f[1], e[2] * f[0] - e[0] * f[2], e[0] * f[1] - e[1] * f[0]]; if (n[0] * (a[0] - ref[0]) + n[1] * (a[1] - ref[1]) + n[2] * (a[2] - ref[2]) < 0) [b, d] = [d, b]; } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([...a, ...b, ...c, ...a, ...c, ...d], 3)); g.computeVertexNormals(); return this.geo(g, mat, color); }
  geometry(m) { const p = this.parts[m], g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p.pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(p.nor, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(p.col, 3)); if (p.idx) g.setIndex(p.idx); return g; }
  mesh({ cast = true, receive = true } = {}) { const G = new THREE.Group(); for (const m in this.parts) { const me = new THREE.Mesh(this.geometry(m), mats[m]); me.castShadow = cast; me.receiveShadow = receive; G.add(me); } return G; }
}
export function sheetGeo(rows, flip = false, uv = null) {
  const n = rows.length, m = rows[0].length, pos = [], idx = [], uvs = [];
  for (let i = 0; i < n; i++) for (let j = 0; j < m; j++) { pos.push(...rows[i][j]); if (uv) uvs.push(...uv(rows[i][j], i, j)); }
  if (flip === 'ring' || Array.isArray(flip)) { // orient outwards from each row's centre, or from a reference point
    let sum = 0; const cs = flip === 'ring' ? rows.map(r => r.reduce((q, v) => [q[0] + v[0] / m, q[1] + v[1] / m, q[2] + v[2] / m], [0, 0, 0])) : null;
    for (let i = 0; i < n - 1; i++) for (let j = 0; j < m - 1; j++) { const a = rows[i][j], b = rows[i + 1][j], c = rows[i][j + 1], r = cs ? cs[i] : flip, e = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], f = [c[0] - a[0], c[1] - a[1], c[2] - a[2]]; sum += (e[1] * f[2] - e[2] * f[1]) * (a[0] - r[0]) + (e[2] * f[0] - e[0] * f[2]) * (a[1] - r[1]) + (e[0] * f[1] - e[1] * f[0]) * (a[2] - r[2]); }
    flip = sum < 0;
  }
  for (let i = 0; i < n - 1; i++) for (let j = 0; j < m - 1; j++) { const a = i * m + j, b = a + 1, c = a + m, d = c + 1; flip ? idx.push(a, b, c, b, d, c) : idx.push(a, c, b, b, c, d); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); if (uv) g.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2)); g.setIndex(idx); g.computeVertexNormals(); return g;
}
// Scenery that never changes needs its numbers only until the graphics card has them. Whatever is read or rewritten later must not go through here.
const gone = function () { this.array = null; };
export const once = t => { t.onUpdate = () => { t.image.data = null; t.onUpdate = null; }; return t; };
export function slim(group) { group.traverse(o => { const g = o.isMesh && o.geometry; /* sprites all share one shape, which is thrown away and made again */ if (!g || g.userData.slim) return; if (!g.boundingSphere) g.computeBoundingSphere(); g.userData.slim = true; for (const a of [...Object.values(g.attributes), g.index]) if (a && a.isBufferAttribute && a.usage === THREE.StaticDrawUsage) a.onUpload(gone); }); return group; }
export function canvasTex(w, h, draw, { srgb = true, repeat = false, aniso = 8 } = {}) {
  const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h); const t = new THREE.CanvasTexture(c);
  if (srgb) t.colorSpace = THREE.SRGBColorSpace; if (repeat) t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = aniso; return t;
}
