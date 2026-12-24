// Spray off the bow: sheets of drops when she drops into a wave, a steady fan on each side once she planes. Drops fly in still air and are carried by the wind.
import * as THREE from 'three';
import { halfBreadth } from './boats.js';

const N = 2200, VERT = `attribute vec2 aS; varying float vA; uniform float uPx; void main(){ vec4 p = modelViewMatrix * vec4(position, 1.0); vA = aS.y; gl_PointSize = clamp(aS.x * uPx / max(0.6, -p.z), 0.0, 90.0); gl_Position = aS.y > 0.0 ? projectionMatrix * p : vec4(2.0, 2.0, 2.0, 1.0); }`;
const FRAG = `varying float vA; uniform vec3 uCol; void main(){ vec2 q = gl_PointCoord - .5; float r = dot(q, q) * 4.0; if (r > 1.0) discard; float a = (1.0 - r) * (1.0 - r) * vA; gl_FragColor = vec4(uCol * a, a); }`;

export class Spray {
  constructor(sim) {
    this.sim = sim; this.p = new Float32Array(N * 3); this.v = new Float32Array(N * 3); this.s = new Float32Array(N * 2); this.life = new Float32Array(N); this.T = new Float32Array(N).fill(1); this.sz = new Float32Array(N); this.i = 0; this.owe = 0; this.burst = 0; this.live = 0;
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(this.p, 3)); g.setAttribute('aS', new THREE.BufferAttribute(this.s, 2)); this.u = { uPx: { value: 800 }, uCol: { value: new THREE.Color(1, 1, 1) } };
    this.group = new THREE.Points(g, new THREE.ShaderMaterial({ uniforms: this.u, vertexShader: VERT, fragmentShader: FRAG, transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor })); this.group.frustumCulled = false; this.group.renderOrder = 9; this.group.layers.set(1); this.group.visible = false;
  }
  // where a wing's arm cuts the surface: a thin plume to each side
  plume(k) { const { sim } = this, s = sim.s, f = sim.b.foil, side = Math.random() < 0.5 ? -1 : 1, aft = Math.random() < 0.25, w = aft ? sim.toWorld(-sim.b.loa / 2 - 0.2, 0) : sim.toWorld(-0.1, side * f.y), S = Math.sin(s.h), C = Math.cos(s.h), i = this.i, o = i * 3; this.i = (i + 1) % N; const out = (Math.random() - 0.5) * 2.4, fwd = s.u * (0.1 + Math.random() * 0.35), up = 0.8 + Math.random() * 3.2 * k; this.p[o] = w[0]; this.p[o + 1] = s.heave - (s.up || 0) + 0.04; this.p[o + 2] = w[1]; this.v[o] = S * fwd + C * out; this.v[o + 1] = up; this.v[o + 2] = -C * fwd + S * out; this.life[i] = 0; this.T[i] = 0.4 + Math.random() * 0.4 + up * 0.12; this.sz[i] = Math.random() < 0.1 ? 0.09 + Math.random() * 0.1 : 0.02 + Math.random() * 0.04; }
  drop(k) { // one drop from a point along the forward third of the waterline, k: how hard it is thrown
    const { sim } = this, s = sim.s, b = sim.b, side = Math.random() < 0.5 ? -1 : 1, t = 0.66 + Math.random() * 0.3, x = (t - 0.5) * b.loa, y = side * halfBreadth(b, t) * b.beam * 0.46, w = sim.toWorld(x, y), S = Math.sin(s.h), C = Math.cos(s.h), i = this.i; this.i = (i + 1) % N;
    const out = side * (1 + Math.random() * 1.8) * (0.7 + k), fwd = Math.max(0, s.u) * (0.35 + Math.random() * 0.35), up = (1.0 + Math.random() * 2.6) * (0.55 + k), o = i * 3;
    this.p[o] = w[0]; this.p[o + 1] = 0.08 + s.heave + x * s.pitch - y * s.roll; this.p[o + 2] = w[1]; this.v[o] = S * fwd + C * out; this.v[o + 1] = up; this.v[o + 2] = -C * fwd + S * out; this.life[i] = 0; this.T[i] = 0.5 + Math.random() * 0.5 + up * 0.16; this.sz[i] = (Math.random() < 0.12 ? 0.10 + Math.random() * 0.16 : 0.022 + Math.random() * 0.05) * (0.8 + k * 0.7);
  }
  // light: brightness of white foam in this light, px: drawing height divided by twice the tangent of half the field of view
  update(dt, ev, { light, px }) {
    const { sim } = this, s = sim.s; for (const e of ev) if (e.t === 'slam' || e.t === 'touchdown') this.burst = Math.max(this.burst, 0.3 + e.v);
    const fan = Math.max(0, Math.min(1, (Math.abs(s.stw) - 2.7) / 3.2)) * (sim.b.foil ? Math.min(1, s.wet) : 1); if (s.fly > 0.5) { this.owe2 = Math.min(60, (this.owe2 || 0) + 420 * Math.min(1, s.stw / 9) * dt); while (this.owe2 >= 1) { this.owe2--; this.plume(Math.min(1, s.stw / 11)); } } this.owe = Math.min(400, this.owe + (fan * fan * 1100 + this.burst * 3600) * dt); while (this.owe >= 1) { this.owe--; this.drop(Math.max(fan * 0.8, this.burst)); } this.burst = Math.max(0, this.burst - dt * 4);
    const w = sim.env.windAt(s.x, s.z, this._w || (this._w = [0, 0])), drag = Math.exp(-dt * 1.5), sea = sim.sea || sim.env.sea; let live = 0;
    for (let i = 0; i < N; i++) { const o = i * 3, T = this.T[i]; if (this.life[i] >= T || !this.sz[i]) { this.s[i * 2 + 1] = 0; continue; } live++; this.life[i] += dt; const k = this.life[i] / T, v = this.v, p = this.p;
      v[o] = w[0] + (v[o] - w[0]) * drag; v[o + 2] = w[1] + (v[o + 2] - w[1]) * drag; v[o + 1] -= 9.81 * dt; p[o] += v[o] * dt; p[o + 1] += v[o + 1] * dt; p[o + 2] += v[o + 2] * dt; if (v[o + 1] < 0 && p[o + 1] < (sea ? s.heave - 0.6 - (s.fly > 0.2 ? Math.max(0, s.up) : 0) : 0)) this.life[i] = T;
      this.s[i * 2] = this.sz[i] * (1 + k * 1.8); this.s[i * 2 + 1] = (this.sz[i] > 0.09 ? 0.24 : 0.9) * Math.min(1, k * 8) * (1 - k); }
    this.group.visible = live > 0; if (!live) return; this.u.uPx.value = px; this.u.uCol.value.setRGB(0.86 * light, 0.92 * light, 0.94 * light); const a = this.group.geometry.attributes; a.position.needsUpdate = a.aS.needsUpdate = true;
  }
  dispose() { this.group.geometry.dispose(); this.group.material.dispose(); }
}
