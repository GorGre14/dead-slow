// What can be seen, for the things that are drawn by the hundred in one call and so escape three.js's own culling.
// Seen from above the view is a wedge. The mirror looks along the same wedge, so one test serves both; what only throws its shadow
// into the picture is caught by lit().
export class Wedge {
  constructor() { this.all = true; this.yaw = 0; this.half = Math.PI; this.sun = false; }
  // pad: radians added on both sides. frame: test points in world metres instead of the round's own. light: a DirectionalLight with a shadow
  aim(cam, { pad = 0.05, frame = null, light = null } = {}) {
    const e = cam.matrixWorld.elements, P = cam.projectionMatrix.elements, x = e[12], z = e[14], o = frame ? frame.world(0, 0) : null, turn = (a, b) => { if (!frame) return [a, b]; const w = frame.world(a, b); return [w[0] - o[0], w[1] - o[1]]; };
    [this.x, this.z] = frame ? frame.world(x, z) : [x, z]; this.all = false;
    // looking so far up or down that straight up or down is in the picture: every direction can be
    for (const s of [1, -1]) { const d = -e[9] * s; if (d > 1e-6 && Math.abs(e[1] * s / d * P[0] - P[8]) < 1.1 && Math.abs(e[5] * s / d * P[5] - P[9]) < 1.1) this.all = true; }
    const c = []; for (const i of [-1, 1]) for (const j of [-1, 1]) { const a = (i + P[8]) / P[0], b = (j + P[9]) / P[5]; c.push(turn(a * e[0] + b * e[4] - e[8], a * e[2] + b * e[6] - e[10])); }
    const m = c.reduce((s, v) => { const l = Math.hypot(v[0], v[1]) || 1; return [s[0] + v[0] / l, s[1] + v[1] / l]; }, [0, 0]); let half = 0; for (const v of c) half = Math.max(half, Math.abs(Math.atan2(m[0] * v[1] - m[1] * v[0], m[0] * v[0] + m[1] * v[1]))); half += pad; if (half > 1.5) this.all = true;
    const y = this.yaw = Math.atan2(m[1], m[0]); this.half = this.all ? Math.PI : half; this.ax = -Math.sin(y - half); this.az = Math.cos(y - half); this.bx = Math.sin(y + half); this.bz = -Math.cos(y + half);
    this.sun = !!light; if (light) { const t = light.target.position, q = light.position, r = this.reach = light.shadow.camera.right, h = turn(q.x - t.x, q.z - t.z), v = q.y - t.y, l = Math.hypot(h[0], h[1], v) || 1, g = Math.hypot(h[0], h[1]) || 1; [this.tx, this.tz] = frame ? frame.world(t.x, t.z) : [t.x, t.z]; this.rx = h[1] / g; this.rz = -h[0] / g; this.ux = -h[0] * v / g / l; this.uy = g / l; this.uz = -h[1] * v / g / l; this.reach = r + 3; }
    return this;
  }
  // a ball of radius r standing at x, z
  sees(x, z, r) { if (this.all) return true; x -= this.x; z -= this.z; return x * this.ax + z * this.az > -r && x * this.bx + z * this.bz > -r; }
  lit(x, y, z, r) { if (!this.sun) return false; x -= this.tx; z -= this.tz; r += this.reach; return Math.abs(x * this.rx + z * this.rz) < r && Math.abs(x * this.ux + y * this.uy + z * this.uz) < r; }
}
