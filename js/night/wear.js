// Clothes for a night out. The bodies in human.js only own swimwear, so a shirt, a dress or trousers are cut from the skin itself:
// a field says where the cloth is (positive) and where it ends (zero), the triangles are clipped along that line, and what is left is lifted off the body.
import * as THREE from 'three';
import { Builder, std } from '../kit.js';
import { topology } from '../human.js';
import { BODY } from '../bodies.js';

const B = Object.fromEntries(BODY.bones.map((b, i) => [b, i])), clamp = (v, a, b) => Math.min(b, Math.max(a, v)), S = (a, b, v) => { v = clamp((v - a) / (b - a), 0, 1); return v * v * (3 - 2 * v); };
const TORSO = new Set(['hips', 'spine', 'chest', 'clL', 'clR'].map(b => B[b])), ARM = new Map(), LEG = new Map();
for (const s of 'LR') { for (const b of ['sh', 'el', 'tw']) ARM.set(B[b + s], s); for (const b of ['hp', 'kn']) LEG.set(B[b + s], s); }

// field(i, x, y, z, bone) in metres, positive under the cloth; lift(...) how far the cloth stands off
function cut(q, field, lift, soft = 3) {
  const P = q.base, N = q.body.attributes.normal.array, T = topology(), n = P.length / 3, f = new Float32Array(n), O = P.slice(), M = N.slice();
  for (let i = 0; i < n; i++) f[i] = clamp(field(i, P[i * 3], P[i * 3 + 1], P[i * 3 + 2], T.si[i * 4]), -0.05, 0.05);
  // one place per real vertex, so texture seams do not open, then let the cloth hang straighter than the skin
  const src = T.src, near = new Map(); for (let t = 0; t < T.idx.length; t += 3) { const a = T.idx[t], b = T.idx[t + 1], c = T.idx[t + 2]; if (f[a] < -0.049 && f[b] < -0.049 && f[c] < -0.049) continue; for (const [u, v] of [[a, b], [b, c], [c, a]]) { (near.get(src[u]) || near.set(src[u], new Set()).get(src[u])).add(v); (near.get(src[v]) || near.set(src[v], new Set()).get(src[v])).add(u); } }
  for (let k = 0; k < soft; k++) { const I = O.slice(); for (let i = 0; i < n; i++) { const s = near.get(src[i]); if (!s) continue; let x = 0, y = 0, z = 0; for (const j of s) { x += I[j * 3]; y += I[j * 3 + 1]; z += I[j * 3 + 2]; } O[i * 3] += (x / s.size - I[i * 3]) * 0.6; O[i * 3 + 1] += (y / s.size - I[i * 3 + 1]) * 0.6; O[i * 3 + 2] += (z / s.size - I[i * 3 + 2]) * 0.6; } }
  for (let i = 0; i < n; i++) { const a = i * 3, l = lift(P[a], P[a + 1], P[a + 2], T.si[i * 4]), d = (O[a] - P[a]) * N[a] + (O[a + 1] - P[a + 1]) * N[a + 1] + (O[a + 2] - P[a + 2]) * N[a + 2], k = Math.max(0, l - Math.max(0, d)); for (let c = 0; c < 3; c++) O[a + c] += N[a + c] * (k + (d < 0 ? -d : 0)); }
  const pos = [], nor = [], si = [], sw = [], idx = [], seen = new Map();
  const vert = i => { let v = seen.get(i); if (v === undefined) { v = pos.length / 3; seen.set(i, v); for (let c = 0; c < 3; c++) { pos.push(O[i * 3 + c]); nor.push(M[i * 3 + c]); } for (let c = 0; c < 4; c++) { si.push(T.si[i * 4 + c]); sw.push(T.sw[i * 4 + c]); } } return v; };
  const mid = (a, b) => { const k = Math.min(a, b) * 65536 + Math.max(a, b); let v = seen.get('e' + k); if (v !== undefined) return v; const u = f[a] / (f[a] - f[b]); v = pos.length / 3; seen.set('e' + k, v); for (let c = 0; c < 3; c++) { pos.push(O[a * 3 + c] + (O[b * 3 + c] - O[a * 3 + c]) * u); nor.push(M[a * 3 + c] + (M[b * 3 + c] - M[a * 3 + c]) * u); }
    const w = new Map(); for (const [i, m] of [[a, 1 - u], [b, u]]) for (let c = 0; c < 4; c++) { const j = T.si[i * 4 + c], x = T.sw[i * 4 + c] * m; if (x) w.set(j, (w.get(j) || 0) + x); } const L = [...w].sort((p, r) => r[1] - p[1]).slice(0, 4), tot = L.reduce((s, r) => s + r[1], 0) || 1; for (let c = 0; c < 4; c++) { si.push(L[c] ? L[c][0] : 0); sw.push(L[c] ? L[c][1] / tot * 255 : 0); } return v; };
  for (let t = 0; t < T.idx.length; t += 3) { const v = [T.idx[t], T.idx[t + 1], T.idx[t + 2]], inn = v.filter(i => f[i] > 0).length; if (!inn) continue; if (inn === 3) { idx.push(...v.map(vert)); continue; } const poly = []; for (let k = 0; k < 3; k++) { const a = v[k], b = v[(k + 1) % 3]; if (f[a] > 0) poly.push(vert(a)); if (f[a] > 0 !== f[b] > 0) poly.push(mid(a, b)); } for (let k = 1; k < poly.length - 1; k++) idx.push(poly[0], poly[k], poly[k + 1]); }
  return geo(pos, nor, si, sw, idx);
}
function geo(pos, nor, si, sw, idx) { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); if (nor) g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setAttribute('skinIndex', new THREE.Uint8BufferAttribute(si, 4)); g.setAttribute('skinWeight', new THREE.Uint8BufferAttribute(sw.map(Math.round), 4, true)); g.setIndex(idx); if (!nor) g.computeVertexNormals(); return g; }

// how far down the arm a point is, from the shoulder joint
const along = (q, s, x, y, z) => { const a = q.J['sh' + s], b = q.J['el' + s], l = a.distanceTo(b); return ((x - a.x) * (b.x - a.x) + (y - a.y) * (b.y - a.y) + (z - a.z) * (b.z - a.z)) / l; };
const PART = {
  shirt: (q, { sleeve = 0.2, hem = -0.03, vee = 0.05, loose = 0.022 }) => { const J = q.J, ny = J.neck.y + 0.012, nz = J.neck.z, by = J.hpL.y + hem; return cut(q, (i, x, y, z, b) => { const s = ARM.get(b); if (s) return sleeve - along(q, s, x, y, z); if (!TORSO.has(b) && !LEG.has(b) && b !== B.neck) return -1; const front = Math.max(0, nz - z); return Math.min(y - by, ny + 0.42 * (z - nz) - vee * S(0.05, 0.0, Math.abs(x)) * (front > 0.02 ? 1 : 0) * 2 - y); }, (x, y, z, b) => ARM.has(b) ? 0.012 : 0.009 + loose * S(J.chest.y + 0.12, J.hips.y + 0.08, y) + 0.004 * Math.sin(y * 55 + x * 40) * Math.sin(x * 47 - y * 18 + z * 30), 7); },
  trousers: (q, { length = 0.98, loose = 0.012 }) => { const J = q.J, top = J.hpL.y + 0.10; return cut(q, (i, x, y, z, b) => { const s = LEG.get(b); if (!s && !TORSO.has(b)) return -1; const h = J.hpL.y + (J.ftL.y - J.hpL.y) * length; return Math.min(top - y, y - h); }, (x, y, z, b) => 0.007 + (loose + (length > 0.8 ? 0.016 * S(J.knL.y + 0.1, J.ftL.y, y) : 0)) * S(top - 0.12, J.knL.y, y) + 0.003 * Math.sin(y * 70 + x * 25) * Math.sin(z * 60 + y * 31), 7); },
  bodice: (q, { drop = 0.0 }) => { const J = q.J, bust = J.chest.y + 0.178 - drop, by = J.hpL.y + 0.07; return cut(q, (i, x, y, z, b) => { if (!TORSO.has(b) && !LEG.has(b)) return -1; const strap = Math.min(0.012 - Math.abs(Math.abs(x) - 0.078), J.neck.y + 0.05 - y); return Math.min(y - by, Math.max(bust + 0.02 * S(0.02, 0.08, Math.abs(x)) + (z > 0 ? -0.03 : 0) - y, strap)); }, () => 0.008, 2); },
  // round the hips and both thighs like cloth stretched over a hull, then flared, in soft folds
  skirt: (q, { length = 0.62, flare = 0.05, folds = 7 }) => {
    const J = q.J, P = q.base, T = topology(), y0 = J.hpL.y + 0.10, y1 = J.hpL.y + (J.knL.y - J.hpL.y) * length, R = 14, A = 56, pos = [], si = [], sw = [], idx = [], use = []; for (let i = 0; i < P.length / 3; i++) { const b = T.si[i * 4]; if (b === B.hips || b === B.spine || b === B.hpL || b === B.hpR) use.push(i); } let keep = null;
    for (let r = 0; r <= R; r++) { const u = r / R, y = y0 + (y1 - y0) * u, h = new Float32Array(A).fill(0); let cz = 0, n = 0; for (const i of use) if (Math.abs(P[i * 3 + 1] - y) < 0.022) { cz += P[i * 3 + 2]; n++; } cz = n ? cz / n : 0; for (const i of use) if (Math.abs(P[i * 3 + 1] - y) < 0.022) for (let a = 0; a < A; a++) { const t = a / A * 6.2832; h[a] = Math.max(h[a], P[i * 3] * Math.cos(t) + (P[i * 3 + 2] - cz) * Math.sin(t)); } if (keep) for (let a = 0; a < A; a++) h[a] = Math.max(h[a], keep[a] - 0.006); keep = h;
      for (let a = 0; a <= A; a++) { const t = a / A * 6.2832, d = h[a % A], e = (h[(a + 1) % A] - h[(a + A - 1) % A]) / (2 * 6.2832 / A), k = 0.006 + flare * u * u + 0.018 * u * u * Math.sin(t * folds + 1) * (flare > 0.02 ? 1 : 0.15), x = (d + k) * Math.cos(t) - e * Math.sin(t), z = cz + (d + k) * Math.sin(t) + e * Math.cos(t), side = S(-0.09, 0.09, x), leg = 0.82 * S(0.12, 1, u); pos.push(x, y, z); si.push(B.hips, B.hpL, B.hpR, 0); sw.push(255 * (1 - leg), 255 * leg * (1 - side), 255 * leg * side, 0); if (r < R && a < A) { const o = r * (A + 1) + a; idx.push(o, o + 1, o + A + 1, o + 1, o + A + 2, o + A + 1); } } }
    return geo(pos, null, si, sw, idx);
  },
};

// a shoe is a shape of its own, on the ankle; open: a sandal, only a sole and two straps
function shoe(human, side, color, open) {
  const J = human.q.J, toe = J['to' + side].clone().sub(J['ft' + side]), f = human.dim.foot, L = human.dim.height * 0.158, a = Math.atan2(toe.x, -toe.z) , b = new Builder(), w = L * (open ? 0.17 : 0.205), out = side === 'L' ? human.q.J.ftL.x < 0 ? -1 : 1 : human.q.J.ftR.x < 0 ? -1 : 1, ring = (z, k, h, y = 0) => { const v = []; for (let i = 0; i <= 14; i++) { const t = i / 14 * 6.2832, s = Math.sin(t); v.push([Math.cos(t) * w * k + (open ? 0 : out * 0.016 * S(0.1 * L, 0.5 * L, z)), y + h * (s > 0 ? s : s * 0.25), -z]); } return v; };
  const sole = [[-0.26, 0.45], [-0.22, 0.75], [-0.05, 0.8], [0.25, 0.8], [0.5, 1.1], [0.68, 1.0], [0.79, 0.65], [0.83, 0.25], [0.838, 0.02]]; b.sheet('matte', open ? '#5a4030' : '#f4f3ee', sole.map(([z, k]) => ring(z * L, k, 0.014, 0.004)), 'ring');
  if (open) for (const [z, h] of [[0.47, 0.052], [0.02, 0.085]]) b.tube('gloss', color, ring(z * L, 1.0, h, 0.01).slice(0, 8), 0.0045, 14, 5); else b.sheet('matte', color, [[-0.255, 0.4, 0.05], [-0.23, 0.78, 0.098], [-0.05, 0.98, 0.105], [0.06, 1.0, 0.102], [0.25, 1.12, 0.094], [0.48, 1.22, 0.08], [0.66, 1.08, 0.07], [0.77, 0.74, 0.056], [0.82, 0.4, 0.034], [0.832, 0.02, 0.01]].map(([z, k, h]) => ring(z * L, k, h, 0.008)), 'ring');
  const g = b.mesh(); g.rotation.y = -a; g.position.y = -f - 0.004; human.j['ft' + side].add(g);
}
const cloth = (c, o = {}) => std({ color: c, roughness: o.shine ? 0.34 : 0.86, metalness: o.shine ? 0.55 : 0, side: THREE.DoubleSide, envMapIntensity: 0.9 });
const LOOKS = {
  tony: [['trousers', '#1d2c46'], ['shirt', '#f1ede2', { sleeve: 0.27, vee: 0.09 }], ['shoes', '#e9e6df']], fair: [['trousers', '#c2ab84', { length: 0.5, loose: 0.026 }], ['shirt', '#86b2cf', { sleeve: 0.2 }], ['shoes', '#f2f2ef']], dark: [['trousers', '#22262d'], ['shirt', '#b3262b', { sleeve: 0.22, vee: 0.07 }], ['shoes', '#1a1a1c']],
  iris: [['bodice', '#14161c', { shine: 1 }], ['skirt', '#14161c', { shine: 1, flare: 0.0, length: 0.66 }], ['shoes', '#101014', { up: -0.02 }]], vida: [['bodice', '#d8432f'], ['skirt', '#d8432f', { flare: 0.075, length: 0.72 }], ['shoes', '#e8d8bf', { up: -0.02 }]],
};
const MEN = [['#23262b', '#e6e1d4'], ['#3b5068', '#1f2226'], ['#8a7d62', '#2f6b5e'], ['#1d2c46', '#d9a441'], ['#2a2d33', '#c9d6de'], ['#6d6350', '#a8452f']], WOMEN = [['#e9e4da', 0.07], ['#1f6f6a', 0.02], ['#c98a1e', 0.08], ['#15161b', 0.0, 1], ['#7b2d5e', 0.0], ['#c9485b', 0.07], ['#2b3f73', 0.02]];
// whose night it is: a band of small bright points in her hair
export function tiara(human) {
  const d = human.dim, y = d.eye[1] - d.head[1], z = d.eye[2] - d.head[2], b = new Builder(), at = (t, h, k = 1) => [Math.sin(t) * 0.079 * k, y + 0.093 + h, z + 0.083 - Math.cos(t) * 0.092 * k], arc = h => Array.from({ length: 13 }, (_, i) => at((i / 6 - 1) * 1.25, h));
  b.tube('metal', '#e9edf2', arc(0), 0.0032, 26, 5); for (let i = -4; i <= 4; i++) { const t = i * 0.27, h = 0.036 - Math.abs(i) * 0.0055; b.bar('metal', '#e9edf2', at(t - 0.11, 0), at(t, h), 0.0019, 0.0014, 4); b.bar('metal', '#e9edf2', at(t + 0.11, 0), at(t, h), 0.0019, 0.0014, 4); b.bar('gloss', i % 2 ? '#ffffff' : '#ffb9d2', at(t, h - 0.004), at(t, h + 0.006), 0.0044, 0.0012, 6); }
  const g = b.mesh(); human.j.head.add(g); return g;
}
// dress a Human for the club. n picks a set for people who have none of their own
export function dress(human, { fem = false, id = human.id, n = 0 } = {}) {
  const q = human.q, W = WOMEN[n % WOMEN.length], M = MEN[n % MEN.length], set = LOOKS[id] || (fem ? [['bodice', W[0], { shine: W[2] }], ['skirt', W[0], { shine: W[2], flare: W[1], length: W[2] ? 0.6 : 0.68 }], ['shoes', '#d8c7ab', { up: -0.02 }]] : [['trousers', M[0]], ['shirt', M[1], { sleeve: 0.21 }], ['shoes', '#efece4']]), kit = set.flatMap(k => k[0] === 'skirt' ? [k, ['trousers', k[1], { ...k[2], length: 0.36, loose: 0.004 }]] : [k]), /* sitting down, the skirt rides on what is under it */ cache = q.night ||= new Map(), out = []; human.group.traverse(o => { if (o.geometry === q.swim) o.visible = false; });
  kit.forEach(([part, color, o = {}], i) => { if (part === 'shoes') { for (const s of 'LR') shoe(human, s, color, !!o.up); return; } const g = cache.get(i) || cache.set(i, PART[part](q, o)).get(i), m = new THREE.SkinnedMesh(g, cloth(color, o)); m.bind(human.skel, new THREE.Matrix4()); m.frustumCulled = false; m.castShadow = m.receiveShadow = true; human.group.add(m); out.push(m); }); return out;
}
