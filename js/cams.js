// Cameras: chase (drag to look around, wheel or pinch to zoom), eyes (first person, see pov.js), helm, from above, masthead, and a slow orbit behind the menu.
import * as THREE from 'three';

export const CAMS = ['chase', 'eyes', 'helm', 'above', 'mast'];
const V = (x, y, z) => new THREE.Vector3(x, y, z), D = Math.PI / 180, wrap = a => Math.atan2(Math.sin(a), Math.cos(a)), clamp = (v, a, b) => Math.min(b, Math.max(a, v));

const NONE = { left: 0, right: 0, top: 0, bottom: 0 };
export class Cams {
  constructor(el) {
    this.el0 = el; this.cam = new THREE.PerspectiveCamera(50, 1, 0.12, 15000); this.cam.layers.enable(1); this.mode = 'chase'; this.az = 0; this.el = 26 * D; this.zoom = 1; this.lookAz = 0; this.lookEl = 0; this.head = 0; this.pos = V(0, 5, 0); this.tgt = V(0, 0, 0); this.cut = true; this.shake = 0; this.inset = { left: 0, right: 0, top: 0, bottom: 0 }; this.ptr = new Map(); this.orbit = 0; this.view = [0, 0];
    el.addEventListener('pointerdown', e => { if (e.target !== el) return; this.ptr.set(e.pointerId, [e.clientX, e.clientY]); try { el.setPointerCapture(e.pointerId); } catch { /* gone already */ } });
    el.addEventListener('pointermove', e => {
      const p = this.ptr.get(e.pointerId); if (!p) return; const dx = e.clientX - p[0], dy = e.clientY - p[1];
      if (this.ptr.size === 2 && this.mode !== 'eyes') { const o = [...this.ptr].find(([k]) => k !== e.pointerId)[1], a = Math.hypot(p[0] - o[0], p[1] - o[1]), b = Math.hypot(e.clientX - o[0], e.clientY - o[1]); if (a > 8 && b > 8) this.dolly(a / b); } else this.turn(dx, dy); p[0] = e.clientX; p[1] = e.clientY;
    });
    const up = e => this.ptr.delete(e.pointerId); el.addEventListener('pointerup', up); el.addEventListener('pointercancel', up); el.addEventListener('lostpointercapture', up);
    el.addEventListener('wheel', e => { e.preventDefault(); this.dolly(Math.exp(clamp(e.deltaY, -80, 80) * 0.0022)); }, { passive: false });
  }
  turn(dx, dy) { if (this.mode !== 'eyes') { dx *= this.feel ?? 1; dy *= this.feel ?? 1; } if (this.mode === 'eyes') { if (document.pointerLockElement !== this.el0) this.pov?.look(dx, dy, 0.0042); } else if (this.mode === 'helm' || this.mode === 'mast') { this.lookAz = wrap(this.lookAz + dx * 0.0042); this.lookEl = clamp(this.lookEl + dy * 0.0035, -1.2, this.mode === 'mast' ? 1.3 : 0.6); this.idle = 0; } else { this.az = wrap(this.az - dx * 0.0055); this.el = clamp(this.el + dy * 0.0045, 0.04, 1.5); this.touched = true; } }
  ahead() { if (this.mode === 'eyes') return; this.lookAz = this.lookEl = 0; this.az = this.az0 || 0; this.el = this.rise || 25 * D; this.zoom = 1; this.touched = false; }
  dolly(k) { this.zoom = clamp(this.zoom * k, 0.45, this.mode === 'above' ? 6 : 5); }
  set(mode) { if (!CAMS.includes(mode) || mode === this.mode) return; this.mode = mode; this.lookAz = this.lookEl = 0; this.cut = true; if (mode === 'above') this.zoom = Math.max(1, this.zoom); }
  next() { this.set(CAMS[(CAMS.indexOf(this.mode) + 1) % CAMS.length]); return this.mode; }
  // a new round: look from the open side, so the quay is behind the boat and the gap stays visible
  begin(round) { const s = round.sim.s, g = round.goal.g, tx = g.x ?? s.x, tz = g.z ?? s.z, bearing = Math.atan2(tx - s.x, -(tz - s.z)), rel = wrap(bearing - s.h), side = Math.hypot(tx - s.x, tz - s.z) < 3 ? (s.x > 0 ? 1 : -1) : -Math.sign(rel || 1); this.az = this.az0 = side * 20 * D; const sc = round.sc || {}, wide = sc.free || sc.easy || sc.far || sc.sail || g.type === 'survive'; this.el = this.rise = (this.tall ? wide ? 12 : 21 : 25) * D; /* upright there is room for the horizon and the whole mast */ this.zoom = 1; this.head = s.h; this.cut = true; this.fo = null; this.touched = false; this.lookAz = this.lookEl = 0; }
  bump(v) { if (this.steady) return; this.shake = Math.min(1, this.shake + v * 0.9); }

  update(dt, { model, sim, water, floor, menu, reduced, focus }) { // focus: [x, z] of the people, once there is no boat to look at // floor(x, z) → height of whatever is under the camera
    if (this.pov?.on) { this.shake = 0; this.cut = true; this.pov.view(this.cam, dt, reduced); this.pos.copy(this.cam.position); return; }
    const tall = this.tall = clamp((1 - this.cam.aspect) / 0.4, 0, 1), s = sim.s, b = sim.b, k = b.loa / 8, cam = this.cam, y = water.lvl ?? water.h; let pos, tgt, fov = 50; model.group.updateWorldMatrix(true, false); model.body.updateWorldMatrix(true, false);
    this.lev = this.cut ? y : (this.lev || 0) + (y - (this.lev || 0)) * (1 - Math.exp(-dt * 1.6)); // over a big sea the camera rises and falls too, a little later than the boat
    if (menu) { this.orbit += dt * (reduced ? 0 : 0.035); const a = s.h + 0.9 + Math.sin(this.orbit) * 0.75, d = 15.5 * k * clamp(0.9 / cam.aspect, 1, 1.5); pos = V(s.x + Math.sin(a) * d, 3.1 * k + Math.sin(this.orbit * 0.7) * 0.7, s.z - Math.cos(a) * d); tgt = V(s.x, 1.9 * k, s.z); fov = 42; } else if (this.mode === 'chase') {
      fov += 14 * tall; const fo = this.fo ||= { k: 0, x: s.x, z: s.z }; fo.k = clamp(fo.k + (focus ? dt : -dt) * 0.5, 0, 1); if (focus) { const q = fo.k <= dt ? 1 : 1 - Math.exp(-dt * 0.9); fo.x += (focus[0] - fo.x) * q; fo.z += (focus[1] - fo.z) * q; } const fk = fo.k * fo.k * (3 - 2 * fo.k), fx = s.x + (fo.x - s.x) * fk, fz = s.z + (fo.z - s.z) * fk; if (!focus) this.head += wrap(s.h - this.head) * (1 - Math.exp(-dt * 1.7)); const a = this.head + Math.PI + this.az, d = 13.2 * k * this.zoom * clamp(0.9 / cam.aspect, 1, 1.6 - 0.32 * tall), c = Math.cos(this.el); pos = V(fx + Math.sin(a) * d * c, 1.1 * k + Math.sin(this.el) * d, fz - Math.cos(a) * d * c); tgt = V(fx + Math.sin(s.h) * 1.2 * k * (1 - fk), 1.35 * k - 0.7 * fk, fz - Math.cos(s.h) * 1.2 * k * (1 - fk));
    } else if (this.mode === 'above') { const d = 27 * k * this.zoom, a = this.touched ? this.head + this.az : 0; pos = V(s.x - Math.sin(a) * 0.02 * d, y + d, s.z + Math.cos(a) * 0.02 * d); tgt = V(s.x, 0, s.z); } else {
      const mast = this.mode === 'mast', e = mast ? V(0, (model.mastTop ? model.mastTop.y : 11 * k) + 1.5, (model.mastTop ? model.mastTop.z : 0) + 1.3) : (model.eye ? model.eye.clone() : b.wheel ? V(0.45, b.freeStern + 1.95, b.loa * 0.36) : V(0.32, 2.45 * Math.sqrt(k), b.loa * 0.43)); pos = model.body.localToWorld(e); fov = mast ? 62 : 64;
      const yaw = this.lookAz, pit = this.lookEl + (mast ? -1.18 : -0.13); if (!this.ptr.size && !mast) { this.idle = (this.idle || 0) + dt; if (this.idle > 4) { this.lookAz *= Math.exp(-dt * 1.2); this.lookEl *= Math.exp(-dt * 1.2); } }
      const f = V(Math.sin(yaw) * Math.cos(pit), Math.sin(pit), -Math.cos(yaw) * Math.cos(pit)); tgt = pos.clone().add(f.applyQuaternion(model.group.quaternion).multiplyScalar(10));
    }
    if (menu || this.mode === 'chase') { pos.y += this.lev; tgt.y += this.lev; }
    const rigid = this.mode === 'helm' || this.mode === 'mast'; if (menu || !rigid) { const under = floor(pos.x, pos.z); pos.y = Math.max(pos.y, 0.55 + Math.max(0, water.height(pos.x, pos.z, sim.env.t)), under + 1.1); }
    if (this.cut || rigid && !menu) { this.pos.copy(pos); this.tgt.copy(tgt); this.cut = false; } else { const q = 1 - Math.exp(-dt * (menu ? 2.5 : 7)); this.pos.lerp(pos, q); this.tgt.lerp(tgt, 1 - Math.exp(-dt * 9)); if (this.pos.distanceTo(pos) > 60) this.cut = true; }
    cam.position.copy(this.pos); if (this.shake > 0.01) { this.shake *= Math.exp(-dt * 5); if (!reduced) { const w = this.shake * 0.09 * k; cam.position.x += Math.sin(sim.time * 61) * w; cam.position.y += Math.sin(sim.time * 73) * w; } } else this.shake = 0;
    cam.up.set(0, 1, 0); if (this.mode === 'above' && !menu) { const a = this.touched ? this.head + this.az : 0; cam.up.set(Math.sin(a), 0, -Math.cos(a)); } cam.lookAt(this.tgt); if (rigid && !menu) cam.rotateZ(-(s.roll + water.rl) * 0.35);
    if (Math.abs(cam.fov - fov) > 0.01) { cam.fov = fov; cam.updateProjectionMatrix(); }
  }
  // keep the boat in the middle of the part of the window the panels leave free
  frame(w, h, dt = 1) { const eyes = this.pov?.on, i = eyes ? NONE : this.inset, q = eyes ? 1 : 1 - Math.exp(-dt * 6); this.view[0] += ((i.left - i.right) / 2 - this.view[0]) * q; this.view[1] += ((i.top - i.bottom) / 2 - this.view[1]) * q; const c = this.cam; c.aspect = w / h; c.near = eyes ? 0.07 : 0.12; // your own hands are close
     c.setViewOffset(w, h, -this.view[0], -this.view[1], w, h); }
}
