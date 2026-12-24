// Date palms: one shape, drawn as often as asked. Only close ones are worth it, so every group hides itself beyond 900 m.
import * as THREE from 'three';
import { Builder, std } from './kit.js';
import { rng } from './env.js';

let GEO = null, MAT = null;
function shape() {
  const R = rng(4), B = new Builder(), H = 6.2; for (let k = 0; k < 5; k++) { const a = k / 5, b = (k + 1) / 5, P = t => [0.35 * t * t, H * t, 0]; B.bar('matte', k % 2 ? '#7d6448' : '#6c553c', P(a), P(b), 0.24 - 0.05 * a, 0.21 - 0.05 * a, 6); } B.bar('matte', '#8d6f45', [0.35, H - 0.1, 0], [0.35, H + 0.45, 0], 0.32, 0.12, 6);
  for (let i = 0; i < 17; i++) { const a = i * 2.4, up = 1.15 - (i / 17) * 1.35, L = 2.7 + R() * 0.5, c = Math.cos(a), s = Math.sin(a), at = (u, w) => { const r = L * u * Math.cos(up * (1 - u * 0.5)), y = H + 0.3 + L * u * Math.sin(up) - L * 0.72 * u * u; return [0.35 + c * r - s * w, y - Math.abs(w) * 0.5, s * r + c * w]; }, N = 4; for (let k = 0; k < N; k++) { const u = k / N, v = (k + 1) / N, W = t => 0.42 * Math.sin(Math.PI * Math.min(1, 0.14 + t * 0.86)), col = i % 3 ? '#4f6a35' : '#5f7a3c'; for (const f of [-1, 1]) B.quad('matte', col, at(u, 0), at(v, 0), at(v, W(v) * f), at(u, W(u) * f), [0.35, -50, 0]); } }
  return B.geometry('matte');
}
// list: [x, z, ground height] in world metres
export function palms(list) {
  GEO ||= shape(); MAT ||= std({ vertexColors: true, roughness: 0.8, side: THREE.DoubleSide }); const R = rng(9), m = new THREE.InstancedMesh(GEO, MAT, list.length), M = new THREE.Matrix4(), q = new THREE.Quaternion(), Y = new THREE.Vector3(0, 1, 0); list.forEach(([x, z, y], i) => { const k = 0.85 + R() * 0.4; m.setMatrixAt(i, M.compose(new THREE.Vector3(x, y - 0.1, z), q.setFromAxisAngle(Y, R() * 6.28), new THREE.Vector3(k, k * (0.9 + R() * 0.3), k))); }); m.computeBoundingSphere(); m.castShadow = true; m.layers.set(1); const s = m.boundingSphere; m.userData.near = (x, z) => Math.hypot(s.center.x - x, s.center.z - z) - s.radius < 900; return m;
}
