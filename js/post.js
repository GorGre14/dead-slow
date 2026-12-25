// Everything is drawn in linear light into a float buffer, then glare, tone curve and a trace of vignette on the way out.
import * as THREE from 'three';
// light in, picture out: the film curve every view shares
export const TONE = `vec3 aces(vec3 v){ v = mat3(.59719,.076,.0284,.35458,.90834,.13383,.04823,.01566,.83777) * v; vec3 a = v * (v + .0245786) - .000090537, c = v * (.983729 * v + .432951) + .238081; return clamp(mat3(1.60475,-.10208,-.00327,-.53108,1.10813,-.07276,-.07367,-.00605,1.07602) * (a / c), 0., 1.); }
      vec3 shown(vec3 c, float sat){ c = aces(c); float l = dot(c, vec3(.3, .59, .11)); c = mix(vec3(l), c, sat); c = mix(c * 12.92, 1.055 * pow(max(c, 0.), vec3(1. / 2.4)) - .055, step(.0031308, c)); float n = fract(sin(dot(gl_FragCoord.xy, vec2(12.9898, 78.233))) * 43758.5453); return c + (n - .5) / 255.; }`;
const V = 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }';
export class Post {
  constructor(r) {
    this.r = r; const T = { type: THREE.HalfFloatType, depthBuffer: false }; this.main = new THREE.WebGLRenderTarget(8, 8, { type: THREE.HalfFloatType, samples: 4, resolveDepthBuffer: false }); /* nobody reads its depth afterwards, so it need not leave the graphics chip */ this.a = new THREE.WebGLRenderTarget(8, 8, T); this.b = new THREE.WebGLRenderTarget(8, 8, T); this.oc = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1); this.s = new THREE.Scene(); this.q = new THREE.Mesh(new THREE.PlaneGeometry(2, 2)); this.q.frustumCulled = false; this.s.add(this.q);
    const M = (u, f) => new THREE.ShaderMaterial({ uniforms: u, vertexShader: V, fragmentShader: 'varying vec2 vUv;' + f, depthTest: false, depthWrite: false, toneMapped: false });
    this.bright = M({ t: { value: null }, px: { value: new THREE.Vector2() } }, 'uniform sampler2D t; uniform vec2 px; void main(){ vec3 s = vec3(0.); for (int i = 0; i < 4; i++) { vec2 o = vec2(float(i % 2), float(i / 2)) * 2. - 1.; vec3 c = min(texture2D(t, vUv + o * px).rgb, vec3(14.)); float l = max(c.r, max(c.g, c.b)); s += c * smoothstep(1.4, 3.2, l); } gl_FragColor = vec4(s * .25, 1.); }');
    this.blur = M({ t: { value: null }, d: { value: new THREE.Vector2() } }, 'uniform sampler2D t; uniform vec2 d; void main(){ vec3 s = texture2D(t, vUv).rgb * .2; for (int i = 1; i < 6; i++) { float w = exp(-float(i * i) * .09) * .2; s += (texture2D(t, vUv + d * float(i) * 1.5).rgb + texture2D(t, vUv - d * float(i) * 1.5).rgb) * w; } gl_FragColor = vec4(s * .62, 1.); }');
    this.out = M({ t: { value: this.main.texture }, b: { value: null }, e: { value: 1 }, g: { value: 0.35 }, dim: { value: 1 }, sat: { value: 1.06 } }, `uniform sampler2D t, b; uniform float e, g, dim, sat;
      ${TONE}
      void main(){ vec3 c = texture2D(t, vUv).rgb + texture2D(b, vUv).rgb * g; vec2 q = vUv - .5; c *= e * 1.55 * (1. - dot(q, q) * .32) * dim; gl_FragColor = vec4(shown(c, sat), 1.); }`);
  }
  size(w, h, samples = 4) { if (this.main.samples !== samples) { this.main.samples = samples; this.main.dispose(); } this.main.setSize(w, h); this.a.setSize(w >> 2, h >> 2); this.b.setSize(w >> 2, h >> 2); this.bright.uniforms.px.value.set(1 / w, 1 / h); this.w = w >> 2; this.h = h >> 2; }
  pass(m, to) { this.q.material = m; this.r.setRenderTarget(to); this.r.render(this.s, this.oc); }
  // eyes: js/senses.js while you look out of somebody's head, and then it draws the last pass itself
  finish(exp, dim = 1, eyes = null) { const { bright: B, blur: L, out: O } = this; B.uniforms.t.value = this.main.texture; this.pass(B, this.a); for (const k of [1, 2.4]) { L.uniforms.t.value = this.a.texture; L.uniforms.d.value.set(k / this.w, 0); this.pass(L, this.b); L.uniforms.t.value = this.b.texture; L.uniforms.d.value.set(0, k / this.h); this.pass(L, this.a); } if (eyes) return eyes.draw(this, exp * dim); O.uniforms.b.value = this.a.texture; O.uniforms.e.value = exp; O.uniforms.dim.value = dim; this.pass(O, null); }
}
