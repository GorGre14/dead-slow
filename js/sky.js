// Time of day: sun, sky dome, clouds and haze. The dome is drawn once into a cube map that also lights the scene.
import * as THREE from 'three';
import { AIR } from './kit.js';

export const TIMES = {
  morning: { az: 98, el: 17, sun: '#ffe2ba', sunI: 3.3, top: '#3f78bd', mid: '#a9c8dd', low: '#e9dcc6', glow: '#ffdca6', haze: '#a9c1d2', hazeK: 0.0004, env: 0.66, exp: 1.04, cloud: 0.34, cloudLit: '#fff3e2', cloudSh: '#aab6c6', scat: [0.006, 0.075, 0.085], abs: [0.42, 0.12, 0.11] },
  midday: { az: 192, el: 56, sun: '#fff5e4', sunI: 3.9, top: '#1f62b5', mid: '#7fb2dc', low: '#cfe2ea', glow: '#fff4dc', haze: '#93bbd9', hazeK: 0.00027, env: 0.7, exp: 0.95, cloud: 0.3, cloudLit: '#ffffff', cloudSh: '#b4c3d3', scat: [0.004, 0.105, 0.12], abs: [0.4, 0.09, 0.075] },
  golden: { az: 262, el: 13, sun: '#ffc27c', sunI: 3.5, top: '#3a6ba6', mid: '#b9c3c4', low: '#f6cf9a', glow: '#ffc886', haze: '#c9b7a6', hazeK: 0.0004, env: 0.62, exp: 1.06, cloud: 0.42, cloudLit: '#ffe3bd', cloudSh: '#a59aa6', scat: [0.008, 0.07, 0.078], abs: [0.42, 0.13, 0.12] },
  overcast: { az: 205, el: 42, sun: '#e9edf0', sunI: 1.15, top: '#8697a6', mid: '#aab7c0', low: '#c6ced2', glow: '#d4dadd', haze: '#a3b0b8', hazeK: 0.0009, env: 0.95, exp: 0.92, cloud: 1.0, cloudLit: '#d3dade', cloudSh: '#8b98a3', scat: [0.008, 0.06, 0.064], abs: [0.44, 0.15, 0.14] },
  dusk: { az: 284, el: 3.2, sun: '#ff9a5a', sunI: 1.5, top: '#1d3767', mid: '#7a86a5', low: '#f0a36a', glow: '#ff9d5c', haze: '#6d6b85', hazeK: 0.0006, env: 0.6, exp: 1.25, cloud: 0.55, cloudLit: '#f5a878', cloudSh: '#4c526b', scat: [0.002, 0.012, 0.019], abs: [0.45, 0.16, 0.14], night: 1 },
  night: { az: 158, el: 31, sun: '#b9cdf2', sunI: 0.62, top: '#050b1c', mid: '#101d38', low: '#26344f', glow: '#3d5078', haze: '#17233a', hazeK: 0.0005, env: 0.85, exp: 1.5, cloud: 0.26, cloudLit: '#33415f', cloudSh: '#111a2d', scat: [0.0006, 0.004, 0.007], abs: [0.45, 0.16, 0.14], night: 1, stars: 1 },
};
export const sunVector = (t, rot = 0) => { const a = (t.az - rot) * Math.PI / 180, e = t.el * Math.PI / 180; return new THREE.Vector3(Math.sin(a) * Math.cos(e), Math.sin(e), -Math.cos(a) * Math.cos(e)); };

const FRAG = `
varying vec3 vD; uniform vec3 top, mid, low, glow, sunC, lit, sh, sunD, haze; uniform float cover, sunI, stars;
float h2(vec2 p){ p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
float n2(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.-2.*f); return mix(mix(h2(i), h2(i+vec2(1,0)), f.x), mix(h2(i+vec2(0,1)), h2(i+vec2(1,1)), f.x), f.y); }
float fbm(vec2 p){ float s = 0., a = .5; mat2 m = mat2(1.6,1.2,-1.2,1.6); for (int i = 0; i < 6; i++) { s += a * n2(p); p = m * p; a *= .5; } return s; }
void main(){
  vec3 d = normalize(vD); float y = max(d.y, 0.0), c = max(dot(d, sunD), 0.0);
  vec3 col = mix(low, mid, smoothstep(0.0, 0.16, y)); col = mix(col, top, pow(smoothstep(0.02, 0.85, y), 0.62));
  float side = pow(max(dot(normalize(vec2(d.x, d.z) + 1e-5), normalize(vec2(sunD.x, sunD.z))) * .5 + .5, 0.0), 2.0);
  col = mix(col, mix(mid, col, .55), (1.0 - side) * (1.0 - smoothstep(0.0, .35, y)));
  col += glow * (pow(c, 5.0) * .16 + pow(c, 40.0) * .35) * (1.0 - .8 * step(.99, cover));
  if (stars > 0. && d.y > 0.) { vec2 g = d.xz / (1. + d.y) * 260.; vec2 i = floor(g); float r = h2(i), m = pow(h2(i + 7.), 5.); vec2 o = fract(g) - .3 - .4 * vec2(h2(i + 3.), h2(i + 5.)); col += vec3(.85, .9, 1.) * step(.9, r) * exp(-dot(o, o) * 70.) * (.08 + 1.3 * m) * smoothstep(.02, .3, d.y) * stars; }
  if (d.y > 0.0) {
    vec2 q = d.xz / (d.y + .16); vec2 wq = q * .95 + vec2(3.7, 1.9); wq += .35 * vec2(fbm(q * .8 + 4.), fbm(q * .8 + 9.));
    float f = fbm(wq * vec2(1.0, 1.5)), e = fbm((wq + sunD.xz * .10) * vec2(1.0, 1.5));
    float a = smoothstep(.62 - cover * .32, .86 - cover * .26, f); float l = clamp(.62 + (f - e) * 5.5, 0., 1.);
    float ci = smoothstep(.45, .9, fbm(q * vec2(.35, 2.2) + 20.)) * .28 * (1. - step(.99, cover)); col = mix(col, lit, ci * smoothstep(.02, .2, y));
    vec3 cc = mix(sh, lit, l) + glow * pow(c, 8.0) * .45 * (1. - a * .6); col = mix(col, cc, a * smoothstep(.015, .16, y) * (.94));
  }
  col = mix(mix(haze, low, .45), col, smoothstep(-.005, .07, d.y)); if (d.y < 0.0) col = haze * mix(1.0, .35, smoothstep(0.0, -.4, d.y));
  float disc = stars > 0. ? smoothstep(.99988, .99991, c) * .05 : smoothstep(.99993, .99997, c); col += sunC * disc * 90.0 * step(cover, .99) * step(0., d.y);
  gl_FragColor = vec4(col, 1.0);
}`;

export class Sky {
  constructor(renderer, scene) {
    this.r = renderer; this.scene = scene; const C = () => ({ value: new THREE.Color() });
    this.u = { top: C(), mid: C(), low: C(), glow: C(), sunC: C(), lit: C(), sh: C(), haze: C(), sunD: { value: new THREE.Vector3() }, cover: { value: 0 }, sunI: { value: 1 }, stars: { value: 0 } };
    const m = new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, toneMapped: false, uniforms: this.u, vertexShader: 'varying vec3 vD; void main(){ vD = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }', fragmentShader: FRAG });
    this.dome = new THREE.Scene(); this.dome.add(new THREE.Mesh(new THREE.SphereGeometry(10, 48, 32), m));
    this.rt = new THREE.WebGLCubeRenderTarget(1024, { type: THREE.HalfFloatType, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter }); this.cam = new THREE.CubeCamera(0.1, 50, this.rt); this.pm = new THREE.PMREMGenerator(renderer);
    this.sun = new THREE.DirectionalLight('#fff', 3); this.sun.castShadow = true; const s = this.sun.shadow; s.mapSize.set(2048, 2048); s.bias = -0.0003; s.normalBias = 0.035; s.camera.near = 1; s.camera.far = 260; scene.add(this.sun, this.sun.target); this.fill = new THREE.HemisphereLight('#bcd3ee', '#7b7768', 0.35); scene.add(this.fill);
  }
  set(name, rot = 0) { // rot: how far the local frame is turned from true north
    if (this.name === name && this.rot === rot) return; this.name = name; this.rot = rot; const t = this.t = TIMES[name], u = this.u; u.top.value.set(t.top); u.mid.value.set(t.mid); u.low.value.set(t.low); u.glow.value.set(t.glow); u.sunC.value.set(t.sun); u.lit.value.set(t.cloudLit); u.sh.value.set(t.cloudSh); u.haze.value.set(t.haze); u.cover.value = t.cloud; u.sunI.value = t.sunI; u.stars.value = t.stars || 0; const d = sunVector(t, rot); u.sunD.value.copy(d); this.dir = d;
    this.cam.update(this.r, this.dome); this.scene.background = this.rt.texture; const old = this.env; this.env = this.pm.fromCubemap(this.rt.texture); this.scene.environment = this.env.texture; this.scene.environmentIntensity = t.env; if (old) old.dispose();
    AIR.uHaze.value.set(t.haze); AIR.uHazeK.value = t.hazeK; AIR.uSunGlow.value.set(t.glow); AIR.uSunDir.value.copy(d); AIR.uScatter.value.setRGB(...t.scat); AIR.uAbs.value.set(...t.abs);
    this.sun.color.set(t.sun); this.sun.intensity = t.sunI; this.fill.intensity = 0.25 + (t.night ? 0.2 : 0);
  }
  // keep the shadow box around the boat, snapped to texels so edges do not crawl
  follow(x, z, half) {
    const s = this.sun.shadow, c = s.camera; if (this.half !== half) { this.half = half; c.left = c.bottom = -half; c.right = c.top = half; c.updateProjectionMatrix(); }
    const st = half * 2 / s.mapSize.x * 8; x = Math.round(x / st) * st; z = Math.round(z / st) * st; this.sun.target.position.set(x, 0, z); this.sun.position.set(x, 0, z).addScaledVector(this.dir, 120); if (this.dir.y < 0.12) this.sun.position.y += 6;
  }
}
