// What it is like to look out of a head instead of a camera: the pupil that opens and closes, the sun that dazzles and leaves its mark,
// eyes that go soft at the edges, salt water on the face or on the sunglasses, blinking, and eyes that have had a few.
// No camera work here: the view belongs to pov.js. Everything is done on the finished picture, after post.js has collected the light.
//
//   update(dt, o)     once a frame, after the camera has moved; o: { on, cam, sky, env, sim, spray, weather, party, pov, deep, sound, reduced }
//   splash(k, x, y)   water in the face, 0 .. 1, from the direction x, y in the picture (-1 .. 1)
//   bare              true in the water: nobody dives with their sunglasses on
//   glasses           null: whatever the person you are is wearing; true or false: put on or taken off
//   draw(post, exp)   called by Post.finish
import * as THREE from 'three';
import { TONE } from './post.js';

const clamp = (v, a = 0, b = 1) => v < a ? a : v > b ? b : v, R = Math.random, ease = (dt, k) => 1 - Math.exp(-dt * k), MAX = 56;
const V = 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }', lin = c => 0.3 * c.r + 0.59 * c.g + 0.11 * c.b;
const pass = (u, f) => new THREE.ShaderMaterial({ uniforms: u, vertexShader: V, fragmentShader: 'varying vec2 vUv;' + f, depthTest: false, depthWrite: false, toneMapped: false }), U = v => ({ value: v }), V2 = () => new THREE.Vector2();

export class Senses {
  constructor() {
    const T = { type: THREE.HalfFloatType, depthBuffer: false }, near = { ...T, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter }, rt = (w, h, o = T) => new THREE.WebGLRenderTarget(w, h, o);
    this.on = false; this.glasses = null; this.wet = 0; this.film = 0; this.lash = 0; this.lids = 0; this.blinkT = 9; this.hold = 0; this.owe = 0; this.warm = 0; this.shade = 0; this.cut = true; this.time = 0; this.was = 0; this.drops = [];
    this.soft = rt(8, 8); this.tmp = rt(8, 8); this.pupil = [rt(1, 1, near), rt(1, 1, near)]; this.retina = [rt(96, 54), rt(96, 54)]; this.water = rt(8, 8); this.n = 0;
    // a soft copy of the picture: what is out of focus, and what the pupil measures
    this.mSoft = pass({ t: U(null), px: U(V2()) }, 'uniform sampler2D t; uniform vec2 px; void main(){ vec3 s = vec3(0.); for (int i = 0; i < 4; i++) { vec2 o = vec2(float(i % 2), float(i / 2)) * 2. - 1.; vec3 c = texture2D(t, vUv + o * px).rgb; s += all(lessThan(abs(c), vec3(1e4))) ? min(max(c, 0.), vec3(16.)) : vec3(0.); } gl_FragColor = vec4(s * .25, 1.); }');
    this.mBlur = pass({ t: U(null), d: U(V2()) }, 'uniform sampler2D t; uniform vec2 d; void main(){ vec3 s = texture2D(t, vUv).rgb; float w = 1.; for (int i = 1; i < 6; i++) { float k = exp(-float(i * i) * .1); s += (texture2D(t, vUv + d * float(i) * 1.4).rgb + texture2D(t, vUv - d * float(i) * 1.4).rgb) * k; w += 2. * k; } gl_FragColor = vec4(s / w, 1.); }');
    // the pupil: one texel that remembers. r: the light it has got used to (log), g: how much of the sun gets past sails, heads and clouds
    this.mPupil = pass({ was: U(null), soft: U(null), sharp: U(null), sun: U(new THREE.Vector4()), dt: U(0), cut: U(1), ref: U(-2) }, `uniform sampler2D was, soft, sharp; uniform vec4 sun; uniform float dt, cut, ref;
      void main(){ float s = 0., w = 0.; for (int j = 0; j < 9; j++) for (int i = 0; i < 16; i++) { vec2 p = (vec2(float(i), float(j)) + .5) / vec2(16., 9.), q = (p - .5) * vec2(1.7, 1.2); float k = exp(-dot(q, q) * 3.2), l = min(dot(texture2D(soft, p).rgb, vec3(.3, .59, .11)), 5.); s += log(max(l, 1e-4)) * k; w += k; } s /= w;
        vec4 o = texture2D(was, vec2(.5)); if (!(o.r > -20. && o.r < 20.)) o = vec4(ref, 0., 0., 1.); if (!(s > -20. && s < 20.)) s = o.r; float r = s > o.r ? 3.4 : .85; o.r = mix(o.r, s, max(cut, 1. - exp(-dt * r)));
        if (sun.w > .2) { float v = 0.; for (int i = 0; i < 16; i++) { float a = float(i) * 2.4, d = sqrt((float(i) + .5) / 16.); vec3 c = texture2D(sharp, sun.xy + vec2(cos(a), sin(a) * sun.w) * d * sun.z).rgb; v += smoothstep(9., 26., max(c.r, max(c.g, c.b))) / 16.; } o.g = mix(o.g, clamp(v * 1.7, 0., 1.), max(cut, 1. - exp(-dt * 14.))); } else if (sun.w < -.5) o.g = mix(o.g, 0., 1. - exp(-dt * 3.));
        gl_FragColor = vec4(o.rg, 0., 1.); }`);
    // the retina: where the sun stood, it stays a while, and it moves with the eye
    this.mRetina = pass({ was: U(null), pupil: U(null), sun: U(new THREE.Vector4()), asp: U(1.7), dt: U(0), cut: U(1) }, 'uniform sampler2D was, pupil; uniform vec4 sun; uniform float asp, dt, cut; void main(){ float o = texture2D(was, vUv).r * exp(-dt / 3.2) * (1. - cut), v = texture2D(pupil, vec2(.5)).g; if (sun.w > .2) { vec2 d = (vUv - sun.xy) * vec2(asp, 1.); o += v * exp(-dot(d, d) / .0011) * dt * 1.5; } gl_FragColor = vec4(min(o, 1.), 0., 0., 1.); }');
    // drops: rg which way they bend the light, b their body
    const g = this.geo = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, -1, 1, 0, 1, 1, 0], 3)); g.setIndex([0, 1, 2, 1, 3, 2]); this.dA = new THREE.InstancedBufferAttribute(new Float32Array(MAX * 4), 4); this.dB = new THREE.InstancedBufferAttribute(new Float32Array(MAX * 3), 3); g.setAttribute('a', this.dA); g.setAttribute('b', this.dB); g.instanceCount = 0;
    this.mDrop = new THREE.ShaderMaterial({ uniforms: { asp: U(1.7) }, transparent: true, depthTest: false, depthWrite: false, toneMapped: false, vertexShader: 'attribute vec4 a; attribute vec3 b; uniform float asp; varying vec2 q; varying vec3 vB; void main(){ q = position.xy; vB = b; gl_Position = vec4(a.xy + position.xy * vec2(a.z / asp, a.z * a.w), 0., 1.); }',
      fragmentShader: 'varying vec2 q; varying vec3 vB; void main(){ float an = atan(q.y, q.x), w = 1. + .10 * sin(an * 2. + vB.y * 40.) + .07 * sin(an * 3. + vB.y * 90.), r = length(q) * 1.18 * w, m = smoothstep(1., vB.z, r); if (m <= 0.) discard; gl_FragColor = vec4(q * m, m, m * vB.x); }' });
    this.dropScene = new THREE.Scene(); const m = new THREE.Mesh(g, this.mDrop); m.frustumCulled = false; this.dropScene.add(m); this.clear = new THREE.Color(); 
    const u = this.u = { t: U(null), b: U(null), soft: U(null), pupil: U(null), ret: U(null), wat: U(null), e: U(1), ref: U(-2), iP: U(new THREE.Matrix4()), sunV: U(new THREE.Vector3(0, 0, 1)), sunC: U(new THREE.Color()), sunI: U(0), asp: U(1.7), time: U(0), lids: U(0), film: U(0), lash: U(0), shade: U(0), warm: U(0), glow: U(new THREE.Color()), dbl: U(0), blur: U(0), tun: U(0), boozy: U(0), sunP: U(V2()) };
    this.see = pass(u, `uniform sampler2D t, b, soft, pupil, ret, wat; uniform float e, ref, sunI, asp, time, lids, film, lash, shade, warm, dbl, blur, tun, boozy; uniform mat4 iP; uniform vec3 sunV, sunC, glow; uniform vec2 sunP;
      ${TONE}
      float h1(float x){ return fract(sin(x * 127.1) * 43758.5453); } float n1(float x){ float i = floor(x), f = fract(x); f = f * f * (3. - 2. * f); return mix(h1(i), h1(i + 1.), f); }
      float n2(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); float a = i.x + i.y * 57.; return mix(mix(h1(a), h1(a + 1.), f.x), mix(h1(a + 57.), h1(a + 58.), f.x), f.y); }
      void main(){
        vec2 q = vUv - .5, uv = vUv; vec4 P = texture2D(pupil, vec2(.5)), w = texture2D(wat, vUv); float vis = P.g, edge = smoothstep(.16, .62, length(q * vec2(1.15, 1.)));
        if (film > .001) { float s = n2(vec2(uv.x * 9., uv.y * 3.2 + time * .55)) - .5, r = n2(vec2(uv.x * 23. + 7., uv.y * 5. + time * .9)) - .5; uv += vec2(s * .9 + r * .5, s) * film * .035; } // a sheet of water running down
        uv -= w.xy * .17; vec2 dd = vec2(.011 * dbl, .0022 * dbl); vec3 c = texture2D(t, uv - dd).rgb, z = texture2D(soft, uv - dd).rgb; if (dbl > .001) { c = mix(c, texture2D(t, uv + dd).rgb, .46); z = mix(z, texture2D(soft, uv + dd).rgb, .46); }
        if (!all(lessThan(abs(c), vec3(1e4)))) c = z;
        float un = clamp(edge * (.5 + .5 * tun) + blur * .85 + film * .8 + w.z * .82, 0., 1.); c = mix(c, z, un); c = mix(c, z, .05 + .10 * warm + .16 * boozy); c += texture2D(b, uv).rgb * (.36 + .16 * warm + .4 * boozy); // the edge of sight has never been sharp
        c = c * (1. + w.z * .12 - 1.1 * w.y) + max(z, 0.) * .5 * smoothstep(.25, .6, -w.y + w.x * .3) * w.z; // each drop is a small dark-rimmed lens with the sky in it upside down
        float gain = clamp(exp((ref - P.r) * .46), .5, 2.1);
        // the sun: light scattered inside the eye. A veil over everything, fine needles close in, and a few long streaks through the lashes
        if (sunI > .001) { vec4 r4 = iP * vec4(vUv * 2. - 1., 1., 1.); vec3 ray = normalize(r4.xyz); float cs = clamp(dot(ray, sunV), -1., 1.), th = degrees(acos(cs)), k = vis * sunI * (1. - .62 * shade); vec2 d = (vUv - sunP) * vec2(asp, 1.); float an = atan(d.y, d.x), look = smoothstep(.86, .995, sunV.z * -1.);
          float veil = .20 * exp(-th / 24.) + 1.6 * exp(-th / 4.2) + 9. * exp(-th * th / 2.2), hair = n1(an * 38. + time * .3) * n1(an * 91. - time * .2), ray1 = pow(n1(an * 5.1 + 3.), 5.) * (.35 + .65 * look), halo = exp(-pow((th - 3.6) / .8, 2.)) * .05;
          c += sunC * k * (veil + hair * 4.5 * exp(-th / 2.8) + ray1 * 1.1 * exp(-th / 10.) * (1. + 2. * lash) + halo); c = mix(c, c * mix(vec3(1.), glow, .5), k * .5 * exp(-th / 38.)); }
        float af = texture2D(ret, vUv).r * (1. - .8 * vis * smoothstep(.12, .0, length((vUv - sunP) * vec2(asp, 1.)))); c = c * mix(vec3(1.), vec3(.42, .72, .66), af) + vec3(.004, .035, .03) * af / max(e, .1);
        c *= mix(vec3(1.), glow, .22 * warm); c *= mix(vec3(1.), vec3(1.10, .99, .84), boozy * .8);
        c *= mix(vec3(1.), vec3(.80, .74, .60), shade); // brown lenses
        c *= e * 1.55 * gain * (1. - dot(q, q) * .34); c *= 1. - tun * .93 * smoothstep(.12, .62, length(q));
        float x = abs(q.x) * 2., y = abs(q.y + .03 * lids) * 2., op = (1. - lids) * 1.55 - x * x * .36 * (1. - .4 * lids); float open = 1. - smoothstep(op - .16, op, y); // eyelids, with lashes too close to be sharp
        if (lids > .02) open *= 1. - .35 * smoothstep(op - .42, op - .05, y) * n1(uv.x * 46. + q.y * 5.); if (lids > .995) open = 0.;
        gl_FragColor = vec4(shown(c, 1.1 + .06 * warm) * (lids > .02 ? open : 1.), 1.);
      }`);
  }
  size(w, h) { if (this.w === w && this.h === h) return; this.w = w; this.h = h; this.soft.setSize(w >> 2, h >> 2); this.tmp.setSize(w >> 2, h >> 2); this.water.setSize(w >> 2, h >> 2); }
  swap() { this.glasses = !this.worn; this.worn = this.glasses; this.sound?.mix.shot('crew/glasses', .12) || this.sound?.puff(3000, 2, 0.03, 0.05); return this.glasses; }
  begin() { this.cut = true; this.sheet = null; this.drops.length = 0; this.film = this.lash = this.wet = this.lids = this.hold = 0; this.blinkT = 9; }

  // ---- water on the face
  splash(k, x = 0, y = 0, sound = null) {
    if (!(k > 0) || !this.on) return; k = Math.min(1, k); const n = Math.round(2 + 20 * k * k + 4 * k); for (let i = 0; i < n; i++) this.drop(clamp(x * 0.6 + (R() - 0.5) * 2.2, -1.05, 1.05), clamp(y * 0.6 + (R() - 0.5) * 2.2, -1.05, 1.05), (0.02 + R() * R() * 0.13) * (0.7 + k * 0.6)); this.wet = Math.min(1, this.wet + k * 0.7);
    if (k > 0.35) { this.film = Math.max(this.film, (k - 0.25) * (this.worn ? 0.55 : 1)); this.lash = Math.max(this.lash, k); this.blink(k > 0.7 ? 2 : 1); } const S = sound || this.sound; if (S) { S.puff(2400, 0.7, 0.10 + 0.2 * k, 0.05 + 0.2 * k, 'bandpass', 0, 0.004); if (k > 0.4) S.puff(700, 0.6, 0.35, 0.22 * k, 'lowpass', 0.01, 0.01); }
  }
  drop(x, y, r) { if (this.drops.length >= MAX) this.drops.shift(); const worn = this.worn; this.drops.push({ x, y, r, s: R(), age: 0, T: (worn ? 7 + R() * 10 : 1.4 + R() * 2.4) * (0.7 + r * 5), run: r > 0.07 ? 0.3 + R() : 0, v: 0, soft: worn ? 0.6 : 0.25, tall: 1 }); }
  blink(n = 1) { if (this.reduced || this.blinkT < 0.9) return; this.blinkT = 0; this.blinks = n; }

  update(dt, o) {
    const on = !!o.on; if (on && !this.on) this.begin(); this.on = on; this.sound = o.sound; this.reduced = o.reduced; if (!on) return; const { cam, sky, pov, deep } = o, T = sky.t, u = this.u; this.time += dt; this.dt = (this.dt || 0) + dt; const me = pov?.me?.o, sunny = !T.night && !T.rain; this.worn = !this.bare && (this.glasses ?? !!me?.shades) && (sunny || this.glasses === true);
    this.shade += ((this.worn ? 1 : 0) - this.shade) * ease(dt, 9); const under = deep?.under || 0;
    // where the sun stands in the picture, and in the head
    const v = this._v ||= new THREE.Vector3(), full = T.cloud >= 0.99; v.copy(sky.dir).transformDirection(cam.matrixWorldInverse); u.sunV.value.copy(v); u.iP.value.copy(cam.projectionMatrixInverse); const p = this._p ||= new THREE.Vector4(); p.set(v.x, v.y, v.z, 0).applyMatrix4(cam.projectionMatrix); const front = v.z < -0.05; u.sunP.value.set(front ? p.x / p.w * 0.5 + 0.5 : 9, front ? p.y / p.w * 0.5 + 0.5 : 9);
    const S = u.sunP.value, inn = front && S.x > 0.004 && S.x < 0.996 && S.y > 0.004 && S.y < 0.996, hit = !full && !T.stars && sky.dir.y > 0; this.sunAt = [S.x, S.y, 0.0036 / Math.tan(cam.fov * Math.PI / 360), !hit || under > 0.5 ? -1 : inn ? cam.aspect : 0]; u.sunI.value = hit ? clamp(T.sunI / 3.5, 0.35, 1.1) * (1 - under) : 0; u.sunC.value.set(T.sun); u.asp.value = cam.aspect;
    // low sun, long memory: the lower it stands the warmer the whole evening
    const low = hit ? clamp(1 - (sky.dir.y - 0.05) / 0.32) : 0; u.warm.value = low; u.glow.value.set(T.glow); { const g = u.glow.value; g.multiplyScalar(1 / Math.max(0.05, lin(g))).lerp(new THREE.Color(1, 1, 1), 0.55); }
    // the light these skies were painted for, so that the pupil only answers to what is brighter or darker than that
    this.ref = Math.log(0.42 * Math.max(0.02, lin(sky.u.mid.value) * 0.5 + lin(sky.u.low.value) * 0.5)) + (T.stars ? 0.9 : 0); u.ref.value = this.ref;
    this.weather(dt, o, under);
    // eyelids
    this.blinkT += dt; if (this.blinks > 1 && this.blinkT > 0.24) { this.blinks--; this.blinkT = 0; } const b = this.blinkT / 0.2, bl = b < 1 ? Math.sin(b * Math.PI) ** 0.7 * 0.97 : 0, drunk = pov?.drunk || 0, E = pov?.eyes || { double: clamp((drunk - 0.35) * 1.3), blur: clamp(drunk - 0.5), tunnel: clamp((drunk - 0.55) * 0.9), warm: drunk * 0.8, lids: 0 };
    const stare = hit && !this.worn ? clamp((-v.z - 0.9) / 0.09) * u.sunI.value * 0.12 : 0, wind = this.windy || 0; this.hold += (stare + wind * 0.12 + this.film * 0.14 - this.hold) * ease(dt, 5); const lids = E.lids || 0; u.lids.value = lids >= 0.995 ? 1 : Math.max(lids, bl, this.hold);
    u.dbl.value = E.double || 0; u.blur.value = E.blur || 0; u.tun.value = E.tunnel || 0; u.boozy.value = E.warm || 0; u.film.value = this.film; u.lash.value = this.lash; u.shade.value = this.shade; u.time.value = this.time % 1000;
  }
  // spray, rain and a head coming up out of the sea
  weather(dt, o, under) {
    const { cam, env, sim, spray, weather: W, party, deep, sky } = o, e = cam.position, s = sim.s, w = env.windAt(e.x, e.z, this._w ||= [0, 0]), f = this._f ||= new THREE.Vector3(); cam.getWorldDirection(f);
    const vx = s.u * Math.sin(s.h), vz = -s.u * Math.cos(s.h), ax = w[0] - vx, az = w[1] - vz, aw = Math.hypot(ax, az), into = aw > 0.3 ? -(ax * f.x + az * f.z) / aw : 0; this.windy = clamp((aw - 11) / 10) * clamp(into * 1.4);
    if (dt > 0 && under < 0.5) {
      // the bow drops into a wave, and what it throws up comes aft on the wind a moment later
      for (const q of o.ev || []) if (q.t === 'slam') { const S = Math.sin(s.h), C = Math.cos(s.h), aft = aw > 0.5 ? clamp((-ax * S + az * C) / aw + 0.25) : 0, d = Math.max(1, sim.b.loa * 0.42 - ((e.x - s.x) * S - (e.z - s.z) * C)), k = (0.25 + 0.75 * q.v) * aft * clamp((aw - 3) / 9) * clamp(1.5 - d / 9, 0.2, 1); if (k > 0.12 && !this.sheet) this.sheet = { t: 0.25 + d / Math.max(4, aw), k }; }
      if (this.sheet && (this.sheet.t -= dt) < 0) { const k = this.sheet.k; this.sheet = null; this.splash(k * (0.35 + 0.65 * clamp(into + 0.3)), 0, -0.2); }
      let hit = 0, hx = 0, hy = 0; const see = (x, y, z, k, r) => { const dx = x - e.x, dy = y - e.y, dz = z - e.z, d2 = dx * dx + dy * dy + dz * dz; if (d2 > r * r) return; const a = dx * f.x + dy * f.y + dz * f.z; if (a < -0.05) return; hit += k; const m = cam.matrixWorld.elements; hx += (dx * m[0] + dy * m[1] + dz * m[2]) * k; hy += (dx * m[4] + dy * m[5] + dz * m[6]) * k; };
      if (spray?.live) { const P = spray.p, L = spray.life, TT = spray.T, z = spray.sz; for (let i = 0; i < L.length; i++) if (z[i] && L[i] < TT[i]) see(P[i * 3], P[i * 3 + 1], P[i * 3 + 2], z[i] > 0.09 ? 2.2 : 0.8, 1.15); }
      if (W?.p && W.wasLive) { const Q = W.p; for (let i = 0; i < Q.life.length; i++) if (Q.life[i] > 0) see(Q.x[i * 3], Q.x[i * 3 + 1], Q.x[i * 3 + 2], Q.g[i] < 1 ? 0.35 : 1.2, 0.8 + Q.a[i * 3] * 0.35); }
      if (party?.wetting) { for (const q of party.wetting.splice(0)) { const d = Math.hypot(q.x - e.x, q.y - e.y, q.z - e.z), k = q.k * clamp(1.4 - d / 2.6); if (k > 0.05) this.splash(k * 0.8, 0, -0.4); } }
      this.owe += hit * dt * 5; if (hit && this.owe > 1) { const k = clamp(this.owe / 14), n = Math.hypot(hx, hy) || 1; this.gather = (this.gather || 0) + this.owe; this.owe = 0; if (k > 0.06 && this.blinkT > 0.9) { this.splash(clamp(0.18 + this.gather / 22), hx / n, hy / n); this.gather = 0; } else this.drop(hx / n * 0.7 * R() + (R() - 0.5) * 1.3, hy / n * 0.7 * R() + (R() - 0.5) * 1.3, 0.014 + R() * 0.045); }
      const rain = (sky.t.rain || 0) * (o.below ? 0 : 1), rate = rain * (1.2 + 5 * clamp(into) * clamp(aw / 9) + 4 * clamp(f.y * 2)); this.rainOwe = (this.rainOwe || 0) + rate * dt; while (this.rainOwe > 1) { this.rainOwe--; this.drop((R() - 0.5) * 2.1, (R() - 0.5) * 2.1, 0.012 + R() * R() * 0.05); }
      const wet = deep?.wet || 0; if (wet > 0.8 && !(this.was > 0.8)) { this.film = 1; this.lash = 1; this.splash(1, 0, 0.3); } this.was = wet;
    } else if (under >= 0.5) { this.film *= Math.exp(-dt * 6); for (const d of this.drops) d.age += dt * 12; }
    this.film *= Math.exp(-dt * (this.worn ? 2.6 : 1.7)); if (this.film < 0.004) this.film = 0; this.lash *= Math.exp(-dt * 0.22); this.wet *= Math.exp(-dt * 0.12); this.gather = (this.gather || 0) * Math.exp(-dt * 1.5);
    // drops sit, then the heavy ones let go and run, faster when the wind is in the face
    const A = this.dA.array, B = this.dB.array; let n = 0; for (let i = this.drops.length - 1; i >= 0; i--) { const d = this.drops[i]; d.age += dt; if (d.age > d.T || d.y < -1.2) { this.drops.splice(i, 1); continue; } if (d.run && d.age > d.run) { d.v += (0.10 + d.r * 5 - d.v) * ease(dt, 1.5) * (0.4 + 0.6 * Math.abs(Math.sin(d.age * 3 + d.s * 9))); d.y -= d.v * dt; d.x += Math.sin(d.age * 2.3 + d.s * 20) * 0.02 * dt; d.tall += (1.5 - d.tall) * ease(dt, 2); d.r *= Math.exp(-dt * 0.14); } }
    for (const d of this.drops) { const k = n * 4, j = n * 3; A[k] = d.x; A[k + 1] = d.y; A[k + 2] = d.r; A[k + 3] = d.tall; B[j] = Math.min(1, d.age * 12) * clamp((d.T - d.age) / (d.T * 0.4)); B[j + 1] = d.s; B[j + 2] = d.soft; n++; } this.geo.instanceCount = n; this.dA.needsUpdate = this.dB.needsUpdate = true;
  }

  // ---- the last pass, in place of the one in post.js
  draw(post, exp) {
    const r = post.r, w = post.main.width, h = post.main.height, u = this.u, dt = this.dt || 0, cut = this.cut ? 1 : 0, i = this.n, j = this.n = 1 - i, sun = this.sunAt || [0, 0, 0, -1]; this.size(w, h); this.dt = 0; this.cut = false;
    let m = this.mSoft; m.uniforms.t.value = post.main.texture; m.uniforms.px.value.set(1 / w, 1 / h); post.pass(m, this.soft); m = this.mBlur; for (const k of [1, 1.8]) { m.uniforms.t.value = this.soft.texture; m.uniforms.d.value.set(k * 4 / w, 0); post.pass(m, this.tmp); m.uniforms.t.value = this.tmp.texture; m.uniforms.d.value.set(0, k * 4 / h); post.pass(m, this.soft); }
    m = this.mPupil; let q = m.uniforms; q.was.value = this.pupil[i].texture; q.soft.value = this.soft.texture; q.sharp.value = post.main.texture; q.sun.value.set(...sun); q.sun.value.z /= Math.max(1e-3, this.u.asp.value); q.dt.value = dt; q.cut.value = cut; q.ref.value = this.ref; post.pass(m, this.pupil[j]);
    m = this.mRetina; q = m.uniforms; q.was.value = this.retina[i].texture; q.pupil.value = this.pupil[j].texture; q.sun.value.set(...sun); q.asp.value = u.asp.value; q.dt.value = dt; q.cut.value = cut; post.pass(m, this.retina[j]);
    { const c = this.clear, a = r.getClearAlpha(); r.getClearColor(c); r.setRenderTarget(this.water); r.setClearColor(0, 0); r.clear(); if (this.geo.instanceCount) { this.mDrop.uniforms.asp.value = u.asp.value; const ac = r.autoClear; r.autoClear = false; r.render(this.dropScene, post.oc); r.autoClear = ac; } r.setClearColor(c, a); }
    u.t.value = post.main.texture; u.b.value = post.a.texture; u.soft.value = this.soft.texture; u.pupil.value = this.pupil[j].texture; u.ret.value = this.retina[j].texture; u.wat.value = this.water.texture; u.e.value = exp; post.pass(this.see, null);
  }
}
