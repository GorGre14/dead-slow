// What stands about in the streets of Koper and is only drawn close by: palms and parked cars.
import * as THREE from 'three';
import { std } from './kit.js';
import { rng } from './env.js';
import { ground, houses, mainland } from './geo.js';
import { palms } from './palms.js';
import { PALMS, PARKING } from './koper-map.js';

// one small hatchback, nose to +x, 74 triangles: painted body and roof, dark glass, wheels and lamps
function car() {
  const pos = [], col = [], W = [1, 1, 1], G = [0.02, 0.028, 0.035], T = [0.012, 0.012, 0.013], quad = (c, ...q) => { for (const i of [0, 1, 2, 0, 2, 3]) { pos.push(...q[i]); col.push(...c); } };
  // rings of the shell from the sill up: rear x, front x, half width, height at the rear, height at the front
  const ring = ([a, b, w, y, v]) => [[a, y, w], [b, v, w], [b, v, -w], [a, y, -w]], wall = (p, q, c) => { for (let i = 0; i < 4; i++) { const j = (i + 1) % 4; quad(c, p[i], p[j], q[j], q[i]); } };
  const sill = ring([-2.05, 2.05, 0.84, 0.26, 0.26]), belly = ring([-2.12, 2.12, 0.89, 0.62, 0.55]), waist = ring([-2.02, 1.9, 0.82, 0.93, 0.78]), glass = ring([-1.92, 1.0, 0.77, 0.93, 0.89]), roof = ring([-1.5, 0.12, 0.6, 1.44, 1.46]);
  wall(sill, belly, W); wall(belly, waist, W); quad(W, ...waist); wall(glass, roof, G); quad(W, ...roof);
  for (const x of [-1.28, 1.3]) for (const s of [1, -1]) { const P = k => [x + Math.cos(k * Math.PI / 3) * 0.33, 0.33 + Math.sin(k * Math.PI / 3) * 0.33, s * 0.9]; for (const k of [0, 3]) quad(T, ...(s > 0 ? [P(k), P(k + 1), P(k + 2), P(k + 3)] : [P(k + 3), P(k + 2), P(k + 1), P(k)])); }
  for (const z of [0.6, -0.6]) { quad([0.9, 0.9, 0.82], [2.13, 0.56, z + 0.17], [2.13, 0.56, z - 0.17], [2.06, 0.68, z - 0.17], [2.06, 0.68, z + 0.17]); quad([0.35, 0.01, 0.01], [-2.13, 0.64, z - 0.14], [-2.13, 0.64, z + 0.14], [-2.07, 0.82, z + 0.14], [-2.07, 0.82, z - 0.14]); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.computeVertexNormals(); return g;
}
function cars() {
  const R = rng(31), D = Math.PI / 180, H = houses().filter(h => h[0] > 5700 && h[0] < 6000 && h[1] > -1620 && h[1] < -980), free = (x, z) => !H.some(h => Math.hypot(x - h[0], z - h[1]) < Math.hypot(h[2], h[3]) / 2 + 4);
  const L = []; for (const [x, z, len, dep, deg, gap] of PARKING) { const c = Math.cos(deg * D), s = Math.sin(deg * D); for (let j = 0, v = 3; v < dep; v += j++ % 2 ? 11 : 5) for (let u = 1; u < len; u += 2.6) { const X = x + u * c - v * s, Z = z + u * s + v * c; if (R() < gap || mainland.at(X, Z).d < 12 || !free(X, Z)) continue; L.push([X, Z, deg * D + Math.PI / 2 * (j % 2 ? 1 : -1)]); } }
  const COL = ['#e9ebec', '#e4e6e7', '#dfe1e2', '#b9bec2', '#a4abb0', '#7e868c', '#4a5157', '#2b2f33', '#8c2a25', '#2c5484'].map(c => new THREE.Color(c)), M = new THREE.Matrix4(), m = new THREE.InstancedMesh(car(), std({ vertexColors: true, roughness: 0.4 }), L.length); L.forEach(([x, z, h], i) => { m.setMatrixAt(i, M.makeRotationY(-h).setPosition(x, ground(x, z) + 0.05, z)); m.setColorAt(i, COL[Math.floor(R() * COL.length)]); }); m.computeBoundingSphere(); m.layers.set(1); return m;
}
export function koperStreet() {
  const group = new THREE.Group(), p = palms(PALMS()), c = cars(); group.name = 'koper street'; group.add(p, c);
  return { group, near(x, z) { const d = Math.hypot(x - 5830, z + 1330); p.visible = d < 620 && p.userData.near(x, z); c.visible = d < 520; } };
}
