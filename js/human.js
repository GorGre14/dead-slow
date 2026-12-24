// Realistic people: MakeHuman bodies (CC0) skinned to the same joints the poses use.
// Every joint rests parallel to the figure's axes with arms and legs hanging straight, so one pose table fits every body.
import * as THREE from 'three';
import { BODY, PEOPLE } from './bodies.js';
import { patch } from './kit.js';
import { DEV } from './device.js';
import { sew } from './tailor.js';

const raw = s => { const b = atob(s), o = new Uint8Array(b.length); for (let i = 0; i < b.length; i++) o[i] = b.charCodeAt(i); return o; }, u16 = s => s[0] === '~' ? apart(s) : new Uint16Array(raw(s).buffer), V = (a, b, c) => Array.isArray(a) ? new THREE.Vector3(...a) : new THREE.Vector3(a, b, c), ID = new THREE.Quaternion();
// lists packed by test/pack-bodies.mjs: "~", the number of columns, then differences with the low bytes first
function apart(s) { const k = +s[1], b = raw(s.slice(2)), n = b.length / 2, o = new Uint16Array(n); for (let c = 0, q = 0; c < k; c++) { let p = 0; for (let i = c; i < n; i += k, q++) { const z = b[q] | b[n + q] << 8; o[i] = p += z >> 1 ^ -(z & 1); } } return o; }
const FING = ['th', 'in', 'mi', 'ri', 'pi'], PARENT = { spine: 'hips', chest: 'spine', neck: 'chest', head: 'neck', jaw: 'head', clL: 'chest', clR: 'chest', shL: 'clL', shR: 'clR', elL: 'shL', elR: 'shR', twL: 'elL', twR: 'elR', haL: 'elL', haR: 'elR', hpL: 'hips', hpR: 'hips', knL: 'hpL', knR: 'hpR', ftL: 'knL', ftR: 'knR', toL: 'ftL', toR: 'ftR' };
for (const s of 'LR') for (const f of FING) { PARENT[f + 'a' + s] = 'ha' + s; PARENT[f + 'b' + s] = f + 'a' + s; }
const basis = (x, y) => { y = y.clone().normalize(); x = x.clone().addScaledVector(y, -x.dot(y)).normalize(); return new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(x, y, new THREE.Vector3().crossVectors(x, y))); };

// ---- textures, shared between rounds. A phone gets skin and hair at half the size, a quarter of the memory
const SKIN = DEV.phone ? 1024 : 2048, file = f => DEV.phone && /-(skin|hair)\./.test(f) ? 'phone/' + f : f;
const tex = new Map(), waits = []; export function texture(f, srgb = true) {
  let t = tex.get(f); if (t) return t; t = new THREE.Texture(); t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace; t.anisotropy = 8; tex.set(f, t); const url = new URL('../img/' + file(f), import.meta.url).href;
  waits.push((async () => {
    // unpacked off the main thread, so the upload does not stall the first picture
    try { const q = await fetch(url); if (q.ok) { const b = await createImageBitmap(await q.blob(), { imageOrientation: 'flipY', premultiplyAlpha: 'none', colorSpaceConversion: 'none' }); t.flipY = false; t.image = b; t.onUpdate = () => { b.close(); t.onUpdate = null; }; /* the graphics card has it now, and unpacked it is 22 MB: so never ask for a second upload */ t.needsUpdate = true; return; } } catch { /* the plain way, then */ }
    await new Promise(done => { let n = 0; const go = () => { const im = new Image(); im.onload = () => { t.image = im; t.needsUpdate = true; done(); }; im.onerror = () => n++ < 4 ? setTimeout(go, 300 * n) : done(); im.src = url + (n ? '?try=' + n : ''); }; go(); });
  })()); return t;
}
// fetch everybody's pictures before the first frame, so nobody stands there without skin or hair
export const preload = () => { for (const id in PEOPLE) { const T = PEOPLE[id].tex; for (const k in T) texture(T[k]); } return Promise.all(waits); };

// ---- skin: light bleeds red past the shadow edge, pores come from the texture itself, a second glossier lobe for sun oil
function skinMat(map) {
  const m = new THREE.MeshPhysicalMaterial({ map, roughness: 0.56, clearcoat: 0.16, clearcoatRoughness: 0.34, specularIntensity: 0.75, sheen: 0.18, sheenRoughness: 0.5, sheenColor: '#ffb79a' });
  m.onBeforeCompile = s => {
    s.fragmentShader = s.fragmentShader.replace('#include <lights_physical_pars_fragment>', THREE.ShaderChunk.lights_physical_pars_fragment.replace('reflectedLight.directDiffuse += irradiance * BRDF_Lambert( material.diffuseColor );', `{ float nl = dot( geometryNormal, directLight.direction ); vec3 w = vec3( .20, .085, .05 ); vec3 k = clamp( ( vec3( nl ) + w ) / ( 1.0 + w ), 0.0, 1.0 ); k = mix( k * k * ( 3.0 - 2.0 * k ), k, .55 ); reflectedLight.directDiffuse += k * directLight.color * BRDF_Lambert( material.diffuseColor ); }`))
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
      { float lod = length( fwidth( vMapUv ) ) * ${SKIN}.0; float bk = clamp( 1.6 - lod * .55, 0.0, 1.0 ); if ( bk > 0.0 ) { float h0 = texture2D( map, vMapUv ).g, hx = texture2D( map, vMapUv + dFdx( vMapUv ) ).g - h0, hy = texture2D( map, vMapUv + dFdy( vMapUv ) ).g - h0; vec3 sx = dFdx( vViewPosition ), sy = dFdy( vViewPosition ), r1 = cross( sy, normal ), r2 = cross( normal, sx ); float d = dot( sx, r1 ); vec3 nn = abs( d ) * normal + sign( d ) * bk * .0028 * ( hx * r1 + hy * r2 ); float nl2 = dot( nn, nn ); if ( nl2 > 1e-20 ) normal = nn / sqrt( nl2 ); } }`)
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\n roughnessFactor = clamp( roughnessFactor + ( .42 - diffuseColor.g ) * .35, .34, .8 );');
  }; m.customProgramCacheKey = () => 'skin1'; return m;
}
// hair cards: soft cut-out edges and a highlight that runs across the strands
function hairMat(map, tint, cut = 0.42) {
  const m = new THREE.MeshStandardMaterial({ map, color: new THREE.Color(...tint.map(v => Math.min(4, v))), roughness: 0.82, envMapIntensity: 0.55, side: THREE.DoubleSide, alphaTest: cut, alphaToCoverage: true });
  m.onBeforeCompile = s => { s.fragmentShader = s.fragmentShader.replace('#include <lights_physical_pars_fragment>', THREE.ShaderChunk.lights_physical_pars_fragment.replace('reflectedLight.directSpecular += irradiance * BRDF_GGX( directLight.direction, geometryViewDir, geometryNormal, material );', `{ vec3 up = normalize( ( viewMatrix * vec4( 0.0, 1.0, 0.0, 0.0 ) ).xyz ); vec3 T = normalize( up - geometryNormal * dot( up, geometryNormal ) + 1e-4 ); vec3 H = normalize( directLight.direction + geometryViewDir ); float th = dot( T + geometryNormal * .12, H ); float sp = pow( max( 1.0 - th * th, 0.0 ), 46.0 ), s2 = pow( max( 1.0 - th * th, 0.0 ), 9.0 ); reflectedLight.directSpecular += directLight.color * ( sp * ( .012 + .30 * material.diffuseColor ) + s2 * .16 * material.diffuseColor ) * smoothstep( -.25, .5, dotNL ); }`)); }; m.customProgramCacheKey = () => 'hair1'; return m;
}
const softMat = (map, c, o) => new THREE.MeshStandardMaterial({ map, color: new THREE.Color(...c), roughness: 0.8, transparent: true, opacity: o, depthWrite: false, side: THREE.DoubleSide, envMapIntensity: 0.5 });
// eyes sit in the shade of the lids, brightest just below the centre
function eyeMat(map) {
  const m = new THREE.MeshPhysicalMaterial({ map, color: '#d8d0ca', roughness: 0.32, clearcoat: 0.8, clearcoatRoughness: 0.04, envMapIntensity: 0.4 });
  m.onBeforeCompile = s => { s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vRaw;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvRaw = normal;'); s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vRaw;').replace('#include <map_fragment>', '#include <map_fragment>\n{ vec3 q = normalize( vRaw ); diffuseColor.rgb *= mix( .5, 1.0, smoothstep( .5, .0, q.y ) ) * mix( .45, 1.0, smoothstep( .35, .86, -q.z ) ); }'); };
  m.customProgramCacheKey = () => 'eye1'; return m;
}
// swimwear: matte knitted fabric with a stitched hem (edge = distance from the hem, 1 is 2.5 cm)
function clothMat(c, loose) {
  const m = new THREE.MeshPhysicalMaterial({ color: new THREE.Color(...c), roughness: 0.9, specularIntensity: 0.35, sheen: 0.35, sheenRoughness: 0.7, sheenColor: new THREE.Color(...c).lerp(new THREE.Color('#fff'), 0.2), side: THREE.DoubleSide, envMapIntensity: 0.8 });
  m.onBeforeCompile = s => { s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute float edge; varying float vEdge; varying vec3 vPos;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvEdge = edge; vPos = position;'); s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vEdge; varying vec3 vPos;').replace('#include <map_fragment>', `#include <map_fragment>
    { float w = fwidth( vEdge ) + .02, st = smoothstep( w * 1.5, 0.0, abs( vEdge - ${loose ? '.8' : '.42'} ) ); float near = clamp( 1.0 - length( fwidth( vPos ) ) * 260.0, 0.0, 1.0 ); diffuseColor.rgb *= 1.0 - .22 * st * near; float k = sin( vPos.x * 2600.0 ) * sin( vPos.y * 2600.0 ); diffuseColor.rgb *= 1.0 + .10 * k * near; }`); };
  m.customProgramCacheKey = () => 'cloth' + (loose ? 1 : 0); return m;
}

// ---- shared topology
let topo = null; export const topology = () => topo ||= { src: u16(BODY.src), uv: u16(BODY.uv), si: raw(BODY.si), sw: raw(BODY.sw), idx: u16(BODY.idx) };
const place = (q, d, n) => { const o = new Float32Array(n * 3); for (let i = 0; i < n * 3; i++) o[i] = d.lo[i % 3] + q[i] / 65535 * d.sz[i % 3]; return o; };
function smooth(P, idx, n) { // area-weighted normals
  const N = new Float32Array(n * 3); for (let i = 0; i < idx.length; i += 3) { const a = idx[i] * 3, b = idx[i + 1] * 3, c = idx[i + 2] * 3, ux = P[b] - P[a], uy = P[b + 1] - P[a + 1], uz = P[b + 2] - P[a + 2], vx = P[c] - P[a], vy = P[c + 1] - P[a + 1], vz = P[c + 2] - P[a + 2], x = uy * vz - uz * vy, y = uz * vx - ux * vz, z = ux * vy - uy * vx; for (const k of [a, b, c]) { N[k] += x; N[k + 1] += y; N[k + 2] += z; } } for (let i = 0; i < n; i++) { const l = Math.hypot(N[i * 3], N[i * 3 + 1], N[i * 3 + 2]) || 1; N[i * 3] /= l; N[i * 3 + 1] /= l; N[i * 3 + 2] /= l; } return N;
}
function geometry(P, N, uv, si, sw, idx) { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.BufferAttribute(N, 3)); g.setAttribute('uv', new THREE.BufferAttribute(uv, 2, true)); g.setAttribute('skinIndex', new THREE.BufferAttribute(si, 4)); g.setAttribute('skinWeight', new THREE.BufferAttribute(sw, 4, true)); g.setIndex(new THREE.BufferAttribute(idx, 1)); return g; }
function part(d, at = null) { const P = at || place(u16(d.pos), d, d.n), idx = u16(d.idx), g = geometry(P, smooth(P, idx, d.n), u16(d.uv), raw(d.si), raw(d.sw), idx); if (d.edge) g.setAttribute('edge', new THREE.BufferAttribute(raw(d.edge), 1, true)); return g; }

// More faces from the same five: everybody shares one mesh, so bodies and heads can be mixed, or pushed further apart than either parent (a negative share).
// from: whose clothes and skin; body, face: [towards whom, how much]; hair: whose; size: overall; the rest is colour, each a factor on the picture
export const MIX = {
  tony: { from: 'tony', body: ['dark', 1.15], face: ['dark', 0.35], hair: 'tony', crop: 0.58, size: 0.99, look: { skintint: [1.05, 1.02, 0.98] } }, // the captain: lean, and cropped short
  lana: { from: 'vida', body: ['iris', 0.55], face: ['iris', 0.45], hair: 'vida', size: 0.985, look: { cloth: [0.02, 0.33, 0.3], hairtint: [2.7, 2.35, 1.75], browcol: [0.42, 0.32, 0.22], skintint: [1.05, 1.03, 1] }, eye: 'eye-blue.webp' },
  neza: { from: 'iris', body: ['vida', 0.75], face: ['fair', 0.22], hair: 'iris', size: 1.03, look: { cloth: [0.78, 0.5, 0.04], hairtint: [2.9, 1.2, 0.75], browcol: [0.32, 0.17, 0.1], skintint: [1.1, 1.08, 1.06] }, eye: 'eye-green.webp' },
  zala: { from: 'iris', body: ['vida', -0.15], face: ['vida', -0.45], hair: 'vida', size: 1.0, look: { cloth: [0.75, 0.75, 0.7], hairtint: [0.16, 0.13, 0.13], browcol: [0.1, 0.08, 0.07], skintint: [0.72, 0.63, 0.56] }, eye: 'eye-brown.webp' },
  rok: { from: 'dark', body: ['tony', 0.7], face: ['tony', 0.55], hair: 'dark', size: 0.98, look: { cloth: [0.05, 0.22, 0.1], hairtint: [1.5, 1.1, 0.8], cap: -1, skintint: [0.93, 0.87, 0.82] }, eye: 'eye-green.webp' },
  miha: { from: 'fair', body: ['dark', -0.25], face: ['dark', 0.5], hair: 'fair', size: 0.95, look: { cloth: [0.6, 0.22, 0.02], hairtint: [1.15, 0.62, 0.34], browcol: [0.36, 0.2, 0.12], skintint: [1.1, 1.06, 1.04] }, eye: 'eye-brownlight.webp' },
};
// friends of friends, for a crowded boat: [from, body towards, how much, face towards, how much, hair of, size, cloth, hair, skin, eyes, cap]
const G = 1, FRIENDS = {
  maja: ['vida', 'iris', 0.2, 'iris', 0.75, 'iris', 0.96, [0.62, 0.05, 0.3], [0.5, 0.36, 0.28], [0.98, 0.93, 0.9], 'green'], eva: ['iris', 'vida', 0.4, 'vida', 0.6, 'vida', 1.01, [0.05, 0.05, 0.06], [2.3, 1.7, 1.0], [1.08, 1.05, 1.02], 'blue'], tina: ['vida', 'iris', 0.85, 'iris', -0.35, 'vida', 0.97, [0.75, 0.12, 0.05], [0.35, 0.24, 0.2], [0.86, 0.78, 0.71], 'brown'],
  nika: ['iris', 'vida', 0.3, 'fair', 0.3, 'iris', 1.045, [0.3, 0.55, 0.78], [2.6, 2.2, 1.6], [1.1, 1.08, 1.05], 'blue'], sara: ['vida', 'iris', -0.2, 'iris', 0.3, 'iris', 0.99, [0.35, 0.12, 0.55], [1.5, 0.7, 0.45], [1.02, 0.97, 0.93], 'brownlight'], ana: ['iris', 'vida', 0.95, 'vida', 0.25, 'vida', 0.95, [0.1, 0.4, 0.18], [0.6, 0.45, 0.35], [0.93, 0.86, 0.8], 'green'],
  luka: ['fair', 'tony', 0.4, 'tony', 0.4, 'dark', 1.0, [0.6, 0.05, 0.05], [0.5, 0.42, 0.36], [0.95, 0.89, 0.84], 'brown'], jan: ['dark', 'fair', 0.6, 'fair', 0.6, 'fair', 0.97, [0.08, 0.35, 0.5], [1.9, 1.6, 1.1], [1.06, 1.03, 1.0], 'blue'], matic: ['tony', 'fair', 0.5, 'dark', 0.55, 'fair', 0.96, [0.02, 0.02, 0.03], [0.35, 0.28, 0.24], [0.98, 0.93, 0.88], 'green', G], ziga: ['fair', 'dark', 0.8, 'dark', -0.3, 'dark', 1.02, [0.7, 0.6, 0.1], [2.1, 1.5, 0.9], [1.07, 1.04, 1.0], 'brownlight'],
  tilen: ['dark', 'tony', 0.3, 'fair', 0.8, 'dark', 1.01, [0.1, 0.1, 0.4], [0.4, 0.34, 0.3], [0.8, 0.71, 0.64], 'brown'], gasper: ['fair', 'tony', 0.8, 'dark', 0.3, 'fair', 0.95, [0.45, 0.45, 0.45], [0.7, 0.55, 0.42], [1.0, 0.95, 0.9], 'blue', -G], anze: ['dark', 'fair', -0.25, 'tony', 0.6, 'dark', 0.98, [0.65, 0.3, 0.5], [1.1, 0.75, 0.5], [1.03, 0.98, 0.94], 'green'], blaz: ['tony', 'dark', 0.6, 'fair', 0.6, 'dark', 1.0, [0.05, 0.45, 0.4], [1.6, 0.75, 0.42], [1.08, 1.03, 1.0], 'blue'],
  urban: ['fair', 'dark', 0.4, 'tony', 0.7, 'fair', 0.985, [0.15, 0.08, 0.04], [0.45, 0.36, 0.3], [0.9, 0.82, 0.76], 'brownlight'], jure: ['dark', 'tony', 0.9, 'tony', 0.2, 'fair', 1.03, [0.75, 0.75, 0.72], [0.8, 0.6, 0.45], [0.97, 0.91, 0.86], 'brown', G], domen: ['fair', 'tony', -0.15, 'dark', 0.8, 'dark', 0.94, [0.55, 0.15, 0.02], [0.6, 0.42, 0.3], [1.0, 0.94, 0.9], 'green'], nejc: ['tony', 'fair', 0.8, 'fair', 0.3, 'fair', 1.02, [0.02, 0.2, 0.08], [1.7, 1.3, 0.85], [1.05, 1.0, 0.96], 'brown'],
  vid: ['dark', 'fair', 0.35, 'tony', -0.3, 'fair', 0.955, [0.3, 0.03, 0.1], [0.28, 0.22, 0.2], [0.85, 0.77, 0.7], 'brown', -G], aljaz: ['fair', 'dark', -0.3, 'tony', 0.25, 'dark', 1.035, [0.05, 0.25, 0.65], [1.3, 0.95, 0.65], [1.04, 1.0, 0.97], 'blue'], bor: ['tony', 'dark', 0.3, 'dark', 0.8, 'dark', 0.975, [0.5, 0.5, 0.1], [0.5, 0.4, 0.33], [0.92, 0.85, 0.79], 'green'],
};
for (const id in FRIENDS) { const [from, b, bk, f, fk, hair, size, cloth, hairtint, skintint, eye, cap = 0] = FRIENDS[id]; MIX[id] = { from, body: [b, bk], face: [f, fk], hair, size, look: { cloth, hairtint, browcol: hairtint.map((v, i) => Math.min(0.42, v * [0.24, 0.2, 0.17][i])), skintint, cap }, eye: `eye-${eye}.webp` }; }
const NV = 13380, bodyOf = p => place(u16(p.pos), p, NV); let HEAD = null;
function blend(M) {
  const a = PEOPLE[M.from], b = PEOPLE[M.body[0]], f = PEOPLE[M.face[0]], k = M.body[1], q = M.face[1], z = M.size, T = topology(), A = bodyOf(a), B = bodyOf(b), F = bodyOf(f), W = new Float32Array(NV * 3), up = new Set(['head', 'jaw'].map(n => BODY.bones.indexOf(n)));
  if (!HEAD) { HEAD = new Float32Array(NV); for (let i = 0; i < BODY.n; i++) { let w = 0; for (let c = 0; c < 4; c++) if (up.has(T.si[i * 4 + c])) w += T.sw[i * 4 + c] / 255; HEAD[T.src[i]] = w; } }
  for (let i = 0; i < NV; i++) for (let c = 0; c < 3; c++) { const v = i * 3 + c; W[v] = z * (A[v] + k * (B[v] - A[v]) + q * HEAD[i] * (F[v] - f.j.head[c] - A[v] + a.j.head[c])); }
  const j = {}; for (const n in a.j) { const h = /^(ey|jaw|top)/.test(n) ? q : 0; j[n] = a.j[n].map((v, c) => z * (v + k * (b.j[n][c] - v) + h * (f.j[n][c] - f.j.head[c] - v + a.j.head[c]))); }
  // hair, brows, lashes and clothes move with the skin nearest to them
  const h = PEOPLE[M.hair], wear = (d, who) => { const o = PEOPLE[who], P = place(u16(d.pos), d, d.n), O = who === M.from ? A : bodyOf(o), lo = d.lo[1] - 0.06, hi = d.lo[1] + d.sz[1] + 0.06, cell = new Map(), G = 0.025, at = (x, y, z) => ((Math.floor(x / G) + 512) * 1024 + Math.floor(y / G) + 512) * 1024 + Math.floor(z / G) + 512; for (let i = 0; i < NV; i += 3) if (O[i * 3 + 1] > lo && O[i * 3 + 1] < hi) { const k = at(O[i * 3], O[i * 3 + 1], O[i * 3 + 2]); (cell.get(k) || cell.set(k, []).get(k)).push(i * 3); } const D = new Float64Array(4), I = new Int32Array(4);
    for (let i = 0; i < d.n; i++) { const x = P[i * 3], y = P[i * 3 + 1], w = P[i * 3 + 2]; D.fill(1e9); const cx = Math.floor(x / G), cy = Math.floor(y / G), cz = Math.floor(w / G); for (let r = 0; r < 40 && D[3] > ((r - 1) * G) ** 2; r++) for (let a = -r; a <= r; a++) for (let b = -r; b <= r; b++) for (let c = -r, h = Math.max(Math.abs(a), Math.abs(b)) === r ? 1 : 2 * r || 1; c <= r; c += h) { const near = cell.get(((cx + a + 512) * 1024 + cy + b + 512) * 1024 + cz + c + 512); if (near) for (const v of near) { const dx = O[v] - x, dy = O[v + 1] - y, dz = O[v + 2] - w, e = dx * dx + dy * dy + dz * dz; if (e < D[3]) { let s = 3; while (s > 0 && D[s - 1] > e) { D[s] = D[s - 1]; I[s] = I[s - 1]; s--; } D[s] = e; I[s] = v; } } } const near = [0, 0, 0]; let t = 0, X = 0, Y = 0, Z = 0; for (let s = 0; s < 4; s++) { const g = 1 / (D[s] + 1e-6), v = I[s]; t += g; X += g * (W[v] - O[v]); Y += g * (W[v + 1] - O[v + 1]); Z += g * (W[v + 2] - O[v + 2]); for (let c = 0; c < 3; c++) near[c] += g * O[v + c]; } if (d === h.hair && M.crop) for (let c = 0; c < 3; c++) P[i * 3 + c] += (near[c] / t - P[i * 3 + c]) * M.crop; P[i * 3] += X / t; P[i * 3 + 1] += Y / t; P[i * 3 + 2] += Z / t; } return P; };
  const eyes = d => { const P = place(u16(d.pos), d, d.n); for (let i = 0; i < d.n; i++) { const s = P[i * 3] < 0 === a.j.eyL[0] < 0 ? 'eyL' : 'eyR'; for (let c = 0; c < 3; c++) P[i * 3 + c] = j[s][c] + (P[i * 3 + c] - a.j[s][c]) * z; } return P; };
  return { ...a, j, W, h: z * (a.h + k * (b.h - a.h)), floor: z * (a.floor + k * (b.floor - a.floor)), hair: h.hair, at: { hair: wear(h.hair, M.hair), brow: wear(a.brow, M.from), lash: wear(a.lash, M.from), swim: wear(a.swim, M.from), eye: eyes(a.eye) }, look: { ...a.look, ...M.look }, tex: { ...a.tex, hair: h.tex.hair, eye: M.eye || a.tex.eye } };
}

// What they wear over or instead of the swimwear, sewn in tailor.js: [piece, colour], and what is on the head: 'badge' (white, with the two blue fenders), 'grey', 'bucket'
const WHITE = [0.86, 0.86, 0.84], WEAR = {
  tony: { sew: [['shorts', [0.03, 0.36, 0.14]]] }, iris: { sew: [['shirt', WHITE]] }, vida: { hat: 'badge' }, fair: { sew: [['shorts', [0.4, 0.02, 0.03]]] }, dark: { sew: [['tee', WHITE], ['shorts', [0.17, 0.19, 0.24]]], hat: 'grey' },
  lana: { sew: [['shirt', WHITE]] }, rok: { sew: [['shorts', [0.55, 0.3, 0.03]]], hat: 'badge', back: true }, miha: { sew: [['tee', [0.055, 0.12, 0.3]], ['shorts', [0.03, 0.04, 0.075]]], hat: 'bucket' },
};
const made = new Map();
function build(id) { // geometry and bind pose of one person, made once
  let q = made.get(id); if (q) return q; const p = MIX[id] ? blend(MIX[id]) : PEOPLE[id], T = topology(), NB = NV, W = p.W || bodyOf(p), n = BODY.n, P = new Float32Array(n * 3), wi = new Uint16Array(T.idx.length); for (let i = 0; i < wi.length; i++) wi[i] = T.src[T.idx[i]];
  const NW = smooth(W, wi, NB), N = new Float32Array(n * 3); for (let i = 0; i < n; i++) for (let k = 0; k < 3; k++) { P[i * 3 + k] = W[T.src[i] * 3 + k]; N[i * 3 + k] = NW[T.src[i] * 3 + k]; }
  const J = {}; for (const k in p.j) J[k] = V(p.j[k]); const wear = WEAR[id] || {}, sewn = []; let hid = null;
  if (wear.sew) { const bi = new Uint8Array(NB * 4), bw = new Uint8Array(NB * 4); for (let i = 0; i < n; i++) for (let c = 0; c < 4; c++) { bi[T.src[i] * 4 + c] = T.si[i * 4 + c]; bw[T.src[i] * 4 + c] = T.sw[i * 4 + c]; } hid = new Uint8Array(NB);
    for (const [kind, col] of wear.sew) { const m = sew(kind, { P: W, N: NW, si: bi, sw: bw, idx: wi, bones: BODY.bones, J }), g = geometry(m.P, smooth(m.P, m.idx, m.P.length / 3), new Uint16Array(m.P.length / 3 * 2), m.si, m.sw, m.idx); g.setAttribute('edge', new THREE.BufferAttribute(m.edge, 1, true)); sewn.push({ kind, col, g }); for (let i = 0; i < NB; i++) if (m.deep[i] > (kind === 'shirt' ? 0.05 : 0.035)) hid[i] = 1; } }
  const under = t => hid && hid[wi[t * 3]] && hid[wi[t * 3 + 1]] && hid[wi[t * 3 + 2]], cut = sewn.some(w => w.kind === 'shorts'), kb = raw(p.keep), ix = []; for (let t = 0; t < T.idx.length / 3; t++) if ((cut || kb[t >> 3] >> (7 - (t & 7)) & 1) && !under(t)) ix.push(T.idx[t * 3], T.idx[t * 3 + 1], T.idx[t * 3 + 2]); const body = geometry(P, N, T.uv, T.si, T.sw, new Uint16Array(ix));
  const back = new Map(); for (let i = 0; i < n; i++) { const s = T.src[i]; (back.get(s) || back.set(s, []).get(s)).push(i); } const morph = {}; for (const k of ['blink', 'smile', 'open']) { const a = u16(p[k][0]), d = new Int16Array(raw(p[k][1]).buffer), I = [], D = []; a.forEach((v, i) => { for (const w of back.get(v) || []) { I.push(w); D.push(d[i * 3] / 20000, d[i * 3 + 1] / 20000, d[i * 3 + 2] / 20000); } }); morph[k] = { I, D }; }
  // bind frames
  const R = {}, off = {}, X = V(1, 0, 0); for (const b of BODY.bones) R[b] = ID.clone();
  for (const s of 'LR') {
    const u = J['el' + s].clone().sub(J['sh' + s]), f = J['ha' + s].clone().sub(J['el' + s]), hinge = new THREE.Vector3().crossVectors(u, f).normalize(), hd = J['mia' + s].clone().sub(J['ha' + s]), kn = J['pia' + s].clone().sub(J['ina' + s]);
    R['sh' + s] = basis(hinge, u.clone().negate()); R['el' + s] = basis(hinge, f.clone().negate()); { const y = hd.clone().negate().normalize(), z = kn.addScaledVector(y, -kn.dot(y)).normalize(); R['ha' + s] = basis(new THREE.Vector3().crossVectors(y, z), y); }
    const ha = R['ha' + s], rel = R['el' + s].clone().invert().multiply(ha), tw = 2 * Math.atan2(rel.y, rel.w); R['tw' + s] = R['el' + s].clone().multiply(new THREE.Quaternion().setFromAxisAngle(V(0, 1, 0), Math.atan2(Math.sin(tw), Math.cos(tw)) / 2)); for (const g of FING) { R[g + 'a' + s] = ha.clone(); R[g + 'b' + s] = ha.clone(); }
    R['hp' + s] = basis(X, J['hp' + s].clone().sub(J['kn' + s])); R['kn' + s] = basis(X, J['kn' + s].clone().sub(J['ft' + s]));
    const L = (a, b) => J[a + s].distanceTo(J[b + s]); off['el' + s] = V(0, -L('sh', 'el'), 0); off['ha' + s] = V(0, -L('el', 'ha'), 0); off['tw' + s] = V(0, -L('el', 'ha') / 2, 0); off['kn' + s] = V(0, -L('hp', 'kn'), 0); off['ft' + s] = V(0, -L('kn', 'ft'), 0);
    for (const g of FING) { const iv = ha.clone().invert(); off[g + 'a' + s] = J[g + 'a' + s].clone().sub(J['ha' + s]).applyQuaternion(iv); off[g + 'b' + s] = J[g + 'b' + s].clone().sub(J[g + 'a' + s]).applyQuaternion(iv); }
  }
  for (const b of BODY.bones) if (PARENT[b] && !off[b]) off[b] = J[b].clone().sub(J[PARENT[b]]); off.hips = V(0, 0, 0);
  const inv = BODY.bones.map(b => new THREE.Matrix4().compose(b === 'hips' ? V(0, 0, 0) : J[b], R[b], V(1, 1, 1)).invert()), a = -off.elL.y, f = -off.haL.y, t = -off.knL.y, s = -off.ftL.y, foot = J.ftL.y - p.floor;
  const dim = { hipY: t + s + foot - off.hpL.y, upperArm: a, foreArm: f, thigh: t, shin: s, foot, hand: J.haL.distanceTo(J.miaL), shoulder: J.shR.toArray(), hip: J.hpR.toArray(), height: p.h, eye: J.eyL.toArray(), headTop: J.top.toArray(), head: J.head.toArray() };
  // far figure: every joint kept, one vertex in a small cluster
  const far = simplify(P, N, T, ix, DEV.phone ? 0.032 : 0.021);
  q = { p, body, far, sewn, hat: wear.hat, back: wear.back, ...Object.fromEntries(['hair', 'brow', 'lash', 'eye', 'swim'].map(k => [k, part(p[k], p.at?.[k])])), off, inv, dim, J, morph, base: P.slice() }; made.set(id, q); return q;
}
function simplify(P, N, T, keep, c) { // vertex clustering: one place per cluster, so seams stay shut, but texture seams and limbs are kept apart; finer in the face and hands
  const rep = new Map(), m = new Map(), map = new Uint16Array(P.length / 3), pos = [], nor = [], uv = [], si = [], sw = [], id = [], head = BODY.bones.indexOf('head'), jaw = BODY.bones.indexOf('jaw'); for (let i = 0; i < map.length; i++) { const s = i * 3, b = T.si[i * 4], q = c * (b === head || b === jaw ? (P[s + 2] < -0.04 ? 0.34 : 0.7) : b > 23 ? 0.6 : 1), kp = `${Math.round(P[s] / q)},${Math.round(P[s + 1] / q)},${Math.round(P[s + 2] / q)},${b === jaw ? head : b}`; let r = rep.get(kp); if (r === undefined) { r = i; rep.set(kp, i); }
    const k = `${r},${T.uv[i * 2] >> 11},${T.uv[i * 2 + 1] >> 11}`; let v = m.get(k); if (v === undefined) { v = pos.length / 3; m.set(k, v); const e = r * 3; pos.push(P[e], P[e + 1], P[e + 2]); nor.push(N[e], N[e + 1], N[e + 2]); uv.push(T.uv[i * 2], T.uv[i * 2 + 1]); for (let j = 0; j < 4; j++) { si.push(T.si[r * 4 + j]); sw.push(T.sw[r * 4 + j]); } } map[i] = v; }
  for (let i = 0; i < keep.length; i += 3) { const a = map[keep[i]], b = map[keep[i + 1]], d = map[keep[i + 2]]; if (a !== b && b !== d && a !== d) id.push(a, b, d); } return geometry(new Float32Array(pos), new Float32Array(nor), new Uint16Array(uv), new Uint8Array(si), new Uint8Array(sw), new Uint16Array(id));
}

// Every triangle in four, the new corners lifted onto the curve the normals describe. For a body seen through its own eyes
export function refine(g) {
  const A = g.attributes, ix = g.index.array, n = A.position.count, P = A.position.array, N = A.normal.array, S = A.skinIndex.array, W = A.skinWeight.array, mid = new Map(), pair = [], id = []; const m = (a, b) => { const k = a < b ? a * 65536 + b : b * 65536 + a; let v = mid.get(k); if (v === undefined) { v = n + pair.length; pair.push([Math.min(a, b), Math.max(a, b)]); mid.set(k, v); } return v; };
  for (let i = 0; i < ix.length; i += 3) { const a = ix[i], b = ix[i + 1], c = ix[i + 2], d = m(a, b), e = m(b, c), f = m(c, a); id.push(a, d, f, d, b, e, f, e, c, d, e, f); }
  const G = new THREE.BufferGeometry(), t = n + pair.length; for (const k in A) { const o = A[k], z = o.itemSize, q = new o.array.constructor(t * z); q.set(o.array.subarray(0, n * z)); if (k !== 'skinIndex' && k !== 'skinWeight') pair.forEach(([a, b], i) => { for (let c = 0; c < z; c++) q[(n + i) * z + c] = (o.array[a * z + c] + o.array[b * z + c]) / 2; }); G.setAttribute(k, new THREE.BufferAttribute(q, z, o.normalized)); }
  const p = G.attributes.position.array, u = G.attributes.normal.array, s = G.attributes.skinIndex.array, w = G.attributes.skinWeight.array; pair.forEach(([a, b], i) => {
    const v = (n + i) * 3, x = [0, 1, 2].map(c => P[b * 3 + c] - P[a * 3 + c]), da = x[0] * N[a * 3] + x[1] * N[a * 3 + 1] + x[2] * N[a * 3 + 2], db = x[0] * N[b * 3] + x[1] * N[b * 3 + 1] + x[2] * N[b * 3 + 2]; for (let c = 0; c < 3; c++) p[v + c] += (db * N[b * 3 + c] - da * N[a * 3 + c]) / 8; const l = Math.hypot(u[v], u[v + 1], u[v + 2]) || 1; for (let c = 0; c < 3; c++) u[v + c] /= l;
    const J = new Map(); for (const r of [a, b]) for (let c = 0; c < 4; c++) if (W[r * 4 + c]) J.set(S[r * 4 + c], (J.get(S[r * 4 + c]) || 0) + W[r * 4 + c]); const L = [...J].sort((q, r) => r[1] - q[1]).slice(0, 4), T = L.reduce((q, r) => q + r[1], 0); let left = 255; L.forEach(([j, v2], c) => { const k = c === L.length - 1 ? left : Math.min(left, Math.round(v2 / T * 255)); left -= k; s[(n + i) * 4 + c] = j; w[(n + i) * 4 + c] = k; });
  }); G.setIndex(new THREE.BufferAttribute(t > 65535 ? new Uint32Array(id) : new Uint16Array(id), 1)); G.attributes.position.setUsage(THREE.DynamicDrawUsage); return G;
}

// ---- things they wear, fitted to the head and the wrist
function fitCap(q, style) { // follows the highest hair in every direction, like a real cap would
  const J = q.J.head, H = [q.hair, q.body].map(g => g.attributes.position.array), C = [0, q.J.eyL.y + 0.012, J.z + 0.012], NA = 28, NE = 9, R = Array.from({ length: NE + 1 }, () => new Float32Array(NA)), E0 = 0.16, dir = (a, e) => [Math.sin(a) * Math.cos(e), Math.sin(e), -Math.cos(a) * Math.cos(e)];
  for (const P of H) for (let i = 0; i < P.length; i += 3) { if (P === H[1] && P[i + 2] - J.z > -0.055) continue; const x = P[i] - C[0], y = P[i + 1] - C[1], z = P[i + 2] - C[2], r = Math.hypot(x, y, z); if (y < 0 || r > 0.155 || r < 0.06) continue; const e = Math.asin(y / r), a = Math.atan2(x, -z), je = (e - E0) / (Math.PI / 2 - E0) * NE, ja = (a / (2 * Math.PI) + 1) % 1 * NA; for (const p of [Math.floor(je), Math.ceil(je)]) for (const k of [Math.floor(ja), Math.ceil(ja)]) if (p >= 0 && p <= NE) R[p][k % NA] = Math.max(R[p][k % NA], r); }
  const top = Math.max(...R[NE], 0.1); R[NE].fill(top); for (let n = 0; n < 4; n++) for (let p = 0; p < NE; p++) { const o = R[p].slice(); for (let k = 0; k < NA; k++) { const a = o[(k + 1) % NA], b = o[(k + NA - 1) % NA], c = R[p + 1][k]; R[p][k] = Math.max(o[k] || 0.09, (a + b + c) / 3); } }
  const pos = [], col = [], idx = [], bucket = style === 'bucket', W = bucket ? [0.16, 0.09, 0.055] : style === 'grey' ? [0.1, 0.11, 0.115] : [0.93, 0.93, 0.9], Y = [0.55, 0.38, 0.1], B = [0.02, 0.09, 0.42], put = (x, y, z, c) => { pos.push(x + C[0] - J.x, y + C[1] - J.y, z + C[2] - J.z); col.push(...c); return pos.length / 3 - 1; }, NF = NA * 3;
  const rad = (a, e) => { const je = Math.min(NE - 1e-4, (e - E0) / (Math.PI / 2 - E0) * NE), ja = (a / (2 * Math.PI) + 1) % 1 * NA, p = Math.max(0, Math.floor(je)), k = Math.floor(ja), u = je - p, v = ja - k, f = (i, m) => R[i][m % NA]; return (f(p, k) * (1 - v) + f(p, k + 1) * v) * (1 - u) + (f(Math.min(NE, p + 1), k) * (1 - v) + f(Math.min(NE, p + 1), k + 1) * v) * u + 0.0065; }, low = a => bucket ? E0 + 0.03 : E0 + 0.12 * Math.max(0, Math.cos(a)) - 0.1 * Math.max(0, -Math.cos(a)), NR = 16;
  for (let j = 0; j <= NR; j++) for (let i = 0; i < NF; i++) { const a = i / NF * 2 * Math.PI, lo = low(a), e = lo + (Math.PI / 2 - lo) * j / NR, r = rad(a, Math.max(E0, e)), d = dir(a, e); put(d[0] * r, d[1] * r, d[2] * r, bucket && j > 0 && j < 4 ? Y : W); }
  for (let j = 0; j < NR; j++) for (let i = 0; i < NF; i++) { const a = j * NF + i, b = j * NF + (i + 1) % NF; idx.push(a, a + NF, b, b, a + NF, b + NF); }
  if (bucket) { const b0 = pos.length / 3; for (let j = 0; j <= 4; j++) for (let i = 0; i < NF; i++) { const a = i / NF * 2 * Math.PI, d = dir(a, low(a)), r = rad(a, low(a)) + j / 4 * 0.058; put(d[0] * r, d[1] * rad(a, low(a)) - j / 4 * 0.034 - 0.004 * Math.sin(a * 3) * j / 4, d[2] * r, W); } for (let j = 0; j < 4; j++) for (let i = 0; i < NF; i++) { const a = b0 + j * NF + i, b = b0 + j * NF + (i + 1) % NF; idx.push(a, b, a + NF, b, b + NF, a + NF); } }
  const NV = 20, v0 = pos.length / 3; if (!bucket) for (let s = 0; s < 2; s++) for (let j = 0; j <= 5; j++) for (let i = 0; i <= NV; i++) { const u = i / NV * 2 - 1, a = u * 0.88, e = low(a) + 0.02, r = rad(a, E0) , d = dir(a, e), out = j / 5 * 0.068 * Math.sqrt(Math.max(0, 1 - u * u * 0.97)), dr = -out * 0.30 - 0.016 * u * u * (j / 5); put(d[0] * r + d[0] * out * 0.35, d[1] * r + dr - s * 0.0028, d[2] * r - out, W); }
  if (!bucket) for (let s = 0; s < 2; s++) for (let j = 0; j < 5; j++) for (let i = 0; i < NV; i++) { const a = v0 + (s * 6 + j) * (NV + 1) + i, b = a + 1, c = a + NV + 1, d = c + 1; s ? idx.push(a, b, c, b, d, c) : idx.push(a, c, b, b, c, d); }
  if (style === 'badge') for (const s of [-1, 1]) { const a0 = s * 0.12, e0 = 0.6, at = (a, e, k) => { const r = rad(a, e) + k, d = dir(a, e); return [d[0] * r, d[1] * r, d[2] * r]; }, c = put(...at(a0, e0, 0.0025), B), N = 16; for (let i = 0; i < N; i++) { const t = i / N * 2 * Math.PI; put(...at(a0 + Math.cos(t) * 0.085, e0 + Math.sin(t) * 0.075, 0.0012), B); idx.push(c, c + 1 + i, c + 1 + (i + 1) % N); } } // two round blue fenders, the crew's badge
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.setIndex(idx); g.computeVertexNormals(); return g;
}
function fitWatch(q, s = 'L') { // strap and case around the narrowest part of the forearm
  const b = BODY.bones.indexOf('tw' + s), m = q.inv[b], P = q.base, S = topology(), L = -q.off['ha' + s].y / 2, y0 = -L + 0.022, v = new THREE.Vector3(); let x0 = 9, x1 = -9, z0 = 9, z1 = -9; for (let i = 0; i < P.length / 3; i++) { if (S.si[i * 4] !== b && S.si[i * 4] !== BODY.bones.indexOf('ha' + s)) continue; v.set(P[i * 3], P[i * 3 + 1], P[i * 3 + 2]).applyMatrix4(m); if (Math.abs(v.y - y0) > 0.012) continue; x0 = Math.min(x0, v.x); x1 = Math.max(x1, v.x); z0 = Math.min(z0, v.z); z1 = Math.max(z1, v.z); }
  const cx = (x0 + x1) / 2, cz = (z0 + z1) / 2, rx = (x1 - x0) / 2 + 0.002, rz = (z1 - z0) / 2 + 0.002, G = new THREE.Group(), strap = new THREE.Mesh(new THREE.CylinderGeometry(1, 1, 0.02, 28, 1, true), new THREE.MeshStandardMaterial({ color: '#15181c', roughness: 0.7, side: THREE.DoubleSide })); strap.scale.set(rx, 1, rz); const k = s === 'L' ? -1 : 1, body = new THREE.Mesh(new THREE.CylinderGeometry(0.021, 0.0215, 0.01, 26), [new THREE.MeshStandardMaterial({ color: '#c3c8cc', metalness: 0.9, roughness: 0.25 }), new THREE.MeshStandardMaterial({ color: '#0d1a2c', roughness: 0.15 }), new THREE.MeshStandardMaterial({ color: '#888' })]); body.rotation.z = -k * Math.PI / 2; body.position.set(k * (rx + 0.003), 0, 0); G.add(strap, body); G.position.set(cx, y0, cz); return G;
}
// haze over the water, and the green of the sea over whatever is under it, on top of what the material does itself
const dip = m => { const own = m.onBeforeCompile, key = m.customProgramCacheKey(), f = s => own.call(m, s); f.key = key.length > 40 ? 'plain' : key; return patch(m, f); };
const matCache = new Map(), mat = (k, f) => matCache.get(k) || matCache.set(k, dip(f())).get(k);

export class Human {
  constructor(id) {
    const q = this.q = build(id), p = q.p, L = p.look; this.id = id; this.dim = q.dim; this.j = {}; for (const b of BODY.bones) { const o = this.j[b] = new THREE.Object3D(); o.name = b; o.position.copy(q.off[b]); if (PARENT[b]) this.j[PARENT[b]].add(o); }
    this.group = new THREE.Group(); this.group.add(this.j.hips); this.skel = new THREE.Skeleton(BODY.bones.map(b => this.j[b]), q.inv.map(m => m.clone())); const T = p.tex, near = this.near = new THREE.Group(), far = this.farG = new THREE.Group(); this.group.add(near, far);
    const add = (G, geo, m, o = {}) => { const s = new THREE.SkinnedMesh(geo, m); s.bind(this.skel, new THREE.Matrix4()); s.frustumCulled = false; s.castShadow = o.cast ?? true; s.receiveShadow = true; if (o.layer) s.layers.set(o.layer); G.add(s); return s; }, tint = m => (L.skintint && m.color.setRGB(...L.skintint), m), skin = mat('s' + id, () => tint(skinMat(texture(T.skin))));
    const g = q.body.clone(); g.setAttribute('position', q.body.attributes.position.clone()); g.attributes.position.setUsage(THREE.DynamicDrawUsage); this.body = add(near, g, skin); const bare = !q.sewn.some(w => w.kind === 'shorts'); if (bare) add(near, q.swim, mat('c' + id, () => clothMat(L.cloth, L.swim === 'shorts'))); for (const w of q.sewn) { const m = mat('w' + id + w.kind, () => clothMat(w.col, true)); add(near, w.g, m); add(far, w.g, m); } add(near, q.eye, mat('e' + T.eye, () => eyeMat(texture(T.eye))), { cast: false });
    add(near, q.brow, mat('b' + id, () => softMat(texture(T.brow), L.browcol.map(v => v * v * 2.2), 0.86)), { cast: false }); add(near, q.lash, mat('l' + T.lash, () => softMat(texture(T.lash), [0.02, 0.016, 0.014], 0.8)), { cast: false }); const hm = mat('h' + id, () => hairMat(texture(T.hair), L.hairtint || [1, 1, 1])); this.hair = add(near, q.hair, hm);
    add(far, q.far, mat('f' + id, () => tint(new THREE.MeshStandardMaterial({ map: texture(T.skin), roughness: 0.6 })))); if (bare) add(far, q.swim, mat('c' + id)); add(far, q.eye, mat('e' + T.eye), { cast: false }); add(far, q.brow, mat('b' + id), { cast: false }); add(far, q.hair, hm); near.traverse(o => o.layers.set(1)); if (DEV.phone) this.stunt(add); this.detail(true); if (q.hat) { const c = new THREE.Mesh(q.cap ||= fitCap(q, q.hat), mat('cap', () => new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.92, side: THREE.DoubleSide }))); c.castShadow = c.receiveShadow = true; if (q.back) c.rotation.y = Math.PI; this.j.head.add(c); } if (id === 'tony') this.j.twL.add(fitWatch(q)); this.grip = { L: 0.12, R: 0.12 }; this.holds = { L: null, R: null }; this.face = { blink: 0, smile: 0, open: 0 }; this._f = ''; this.t = Math.random() * 5; this.nextBlink = 1 + Math.random() * 3; this.gaze = new THREE.Vector2();
  }
  // On a phone the light figure throws the shadow of the full one: it is drawn into the shadow map and nowhere else
  stunt(add) { this.near.traverse(o => { o.castShadow = false; }); const f = this.q.far, g = new THREE.BufferGeometry(); for (const k in f.attributes) g.setAttribute(k, f.attributes[k]); g.setIndex(f.index); const m = this.shade = add(this.group, g, this.farG.children[0].material); m.onBeforeRender = () => m.geometry.setDrawRange(0, 0); m.onAfterRender = () => m.geometry.setDrawRange(0, Infinity); }
  // near: the full figure for the camera, the light one (layer 2) for the water's mirror only. Far: the light one for both
  detail(near) { if (this._d === near) return; this._d = near; this.near.visible = near; if (this.shade) this.shade.visible = near; this.farG.traverse(o => o.layers.set(near ? 2 : 0)); }
  // joints that follow the others: shoulder blades, forearm twist, fingers, eyelids
  settle(dt = 0) {
    const j = this.j; for (const [s, k] of [['L', -1], ['R', 1]]) {
      const a = _v.set(0, -1, 0).applyQuaternion(j['sh' + s].quaternion), up = Math.max(0, a.y * 0.5 + 0.5), side = Math.max(0, a.x * k); j['cl' + s].rotation.set(0, k * 0.22 * Math.max(0, -a.z) * (1 - up * 0.5), k * (0.10 * side + 0.42 * up * up)); const tw = j['ha' + s].rotation.y; j['tw' + s].rotation.y = tw * 0.5;
      const g = this.grip[s]; FING.forEach((f, i) => { if (f === 'th') { j['tha' + s].rotation.set(-0.12 * g, 0, -k * 0.35 * g); j['thb' + s].rotation.set(-0.5 * g, 0, -k * 0.25 * g); } else { const e = 1 + (i - 2) * 0.07; j[f + 'a' + s].rotation.set((i - 2.5) * 0.05 * (1 - g), 0, -k * (-0.12 + 1.35 * g) * e); j[f + 'b' + s].rotation.set(0, 0, -k * (-0.1 + 1.55 * g) * e); } });
    }
    // around something held (grips.js), on top of that
    for (const s of 'LR') { const h = this.holds[s]; if (h && h.fingers && h.w > 0) for (const f in h.fingers) { j[f + 'a' + s].quaternion.slerp(h.fingers[f][0], h.w); j[f + 'b' + s].quaternion.slerp(h.fingers[f][1], h.w); } }
    this.t += dt; if (this.t > this.nextBlink) { const u = (this.t - this.nextBlink) / 0.2; this.face.blink = u < 1 ? Math.sin(u * Math.PI) : 0; if (u >= 1) this.nextBlink = this.t + 1.5 + Math.random() * 4.5; } if (this.near.visible) this.features();
  }
  // the face moves, so its mesh is this person's own; everything else is shared by everybody with the same body
  dispose() { this.body.geometry.dispose(); this.skel.dispose(); }
  features() { const f = this.face, k = `${f.blink.toFixed(1)},${f.smile.toFixed(1)},${f.open.toFixed(1)}`; if (k === this._f) return; this._f = k; const a = this.body.geometry.attributes.position, P = a.array, B = this.q.base, M = this.q.morph; for (const n in M) for (const i of M[n].I) { P[i * 3] = B[i * 3]; P[i * 3 + 1] = B[i * 3 + 1]; P[i * 3 + 2] = B[i * 3 + 2]; } for (const n in M) { const w = f[n]; if (Math.abs(w) < 0.03) continue; const { I, D } = M[n]; for (let i = 0; i < I.length; i++) { const v = I[i] * 3; P[v] += D[i * 3] * w; P[v + 1] += D[i * 3 + 1] * w; P[v + 2] += D[i * 3 + 2] * w; } } a.needsUpdate = true; }
}
const _v = new THREE.Vector3();
export const HUMANS = [...new Set([...Object.keys(PEOPLE), ...Object.keys(MIX)])];
