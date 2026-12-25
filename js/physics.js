// Three-degree-of-freedom manoeuvring model (surge, sway, yaw) plus roll, with real forces in newtons.
// World axes: x east, z south. Heading h is a compass bearing in radians, clockwise from north (-z).
// Body axes: x forward, y starboard. Yaw rate r is positive when turning to starboard.
import { RHO, RHOA, G, KN, hullOutline, fenderPoints, cleats } from './boats.js';
import { Seakeeping } from './seakeeping.js';
import { dropAnchor, stepAnchor } from './anchor.js';
import { USUAL } from './workshop.js';
import { Wreck } from './wreck.js';
import { shape, newShape } from './trim.js';

const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
const sgn = v => v < 0 ? -1 : 1;
export const FENDER = 0.27;

// Force on a symmetric foil whose chord is turned by delta from the centreline.
// (a, b): velocity of the foil through the water. Returns force per 0.5*rho*area in f[0], f[1].
const f = [0, 0];
function foil(a, b, delta, CLa) {
  const V2 = a * a + b * b;
  if (V2 < 1e-9) { f[0] = f[1] = 0; return f; }
  const V = Math.sqrt(V2), sd = Math.sin(delta), cd = Math.cos(delta);
  const vn = a * sd + b * cd, vc = a * cd - b * sd;
  const sa = vn / V, ca = Math.abs(vc / V), al = Math.asin(Math.min(1, Math.abs(sa)));
  const stall = al < 0.3 ? 1 : al < 0.62 ? 1 - (al - 0.3) / 0.32 * 0.55 : 0.45;
  const cn = CLa * Math.abs(sa) * ca * stall + 1.25 * sa * sa;
  const n = -sgn(vn) * cn * V2, t = -0.012 * vc * V;
  f[0] = n * sd + t * cd; f[1] = n * cd - t * sd;
  return f;
}

// Lift and drag of a soft sail against angle of attack, degrees
const SA = [0, 6, 14, 24, 34, 48, 65, 90], SL = [0, 0.35, 1.05, 1.42, 1.25, 0.95, 0.6, 0.05], SD = [0.1, 0.09, 0.14, 0.28, 0.5, 0.82, 1.08, 1.22];
function lut(X, Y, x) { if (x <= X[0]) return Y[0]; for (let i = 1; i < X.length; i++) if (x <= X[i]) { const k = (x - X[i - 1]) / (X[i] - X[i - 1]); return Y[i - 1] + (Y[i] - Y[i - 1]) * k; } return Y[Y.length - 1]; }

export function centroid(p) { let x = 0, z = 0; for (const q of p) { x += q[0]; z += q[1]; } return [x / p.length, z / p.length]; }

// Signed distance and outward normal from a point to a convex polygon
export function pointPoly(px, pz, pts, out) {
  let best = 1e18, bi = -1, cx = 0, cz = 0, inside = true; const n = pts.length; let s = pts.wind;
  if (!s) { let area = 0; for (let i = 0; i < n; i++) { const a = pts[i], b = pts[(i + 1) % n]; area += a[0] * b[1] - b[0] * a[1]; } s = area > 0 ? 1 : -1; if (!pts.moving) pts.wind = s; }
  for (let i = 0, a = pts[n - 1]; i < n; i++) {
    const b = pts[i], ex = b[0] - a[0], ez = b[1] - a[1], L2 = ex * ex + ez * ez; if (L2 < 1e-9) continue;
    const rx = px - a[0], rz = pz - a[1], k = clamp((rx * ex + rz * ez) / L2, 0, 1), dx = rx - ex * k, dz = rz - ez * k, d = dx * dx + dz * dz, side = (ex * rz - ez * rx) * s; if (side < 0) inside = false;
    if (d < best) { best = d; bi = i; cx = px - dx; cz = pz - dz; }
    a = b;
  }
  const d = Math.sqrt(best); let nx, nz; if (d > 1e-6 && !inside) { nx = (px - cx) / d; nz = (pz - cz) / d; } else { const a = pts[(bi + n - 1) % n], b = pts[bi], ex = b[0] - a[0], ez = b[1] - a[1], l = Math.sqrt(ex * ex + ez * ez); nx = ez / l * s; nz = -ex / l * s; }
  out.d = inside ? -d : d; out.nx = nx; out.nz = nz; out.cx = cx; out.cz = cz; return out;
}

export class Sim {
  constructor({ boat, world, env, start }) {
    this.b = boat; this.world = world; this.env = env;
    this.outline = hullOutline(boat); this.fenders = fenderPoints(boat); this.cl = cleats(boat);
    this.R = boat.loa / 2 + 1;
    if (boat.dry) this.b = { ...boat }; // a boat from the workshop: her weight changes with who is on board, so every sim has its own record
    this.people = 5; this.water = 0; this.weigh();
    this.wet = boat.wet || boat.loa * boat.beam * 0.72;
    this.vHull = 1.25 * Math.sqrt(boat.lwl || boat.loa * 0.92);
    this.s = {
      x: start.x, z: start.z, h: start.h * Math.PI / 180, u: (start.kn || 0) * KN, v: 0, r: 0, roll: 0, p: 0,
      rpm: boat.idle, gear: 0, gearT: 0, rudder: 0, thr: 0, main: start.main || 0, jib: start.jib || 0, boom: 0, clew: 0, side: 1, awa: 0, aws: 0, mainAoa: 0, jibAoa: 0, stw: 0, leeway: 0, ob: 0,
      heave: 0, vHeave: 0, pitch: 0, vPitch: 0, surf: 0, crewY: 0, wings: 0, fly: 0, wet: 1, up: 0,
    };
    { const w = env.windAt(start.x, start.z), S = Math.sin(this.s.h), C = Math.cos(this.s.h), s = this.s; s.awa = Math.atan2(-(w[0] * C + w[1] * S), -((w[0] * S - w[1] * C) - s.u)); s.side = sgn(s.awa); s.boom = s.clew = Math.min(40, Math.abs(s.awa) * 28) * s.side; }
    this.ctl = { lever: start.lever || 0, wheel: 0, thruster: 0, mainUp: !!start.main, jibOut: !!start.jib, sheet: start.sheet ?? 0.6, jibSheet: null, mainAt: null, jibAt: null, kicker: null, backstay: null, run: true }; // kicker, backstay: null when the crew sets them (trim.js). jibSheet: the jib's own sheet, null when it follows the main. mainAt, jibAt: how far up a sail is held by hand, null when the crew hoists. run: the motor is running
    this.engineOk = true; this.time = 0;
    this.lines = []; this.anchor = null;
    this.F = {}; this.events = []; this.contacts = new Map();
    this.damage = 0; this.hits = []; this.maxImpact = 0; this.worstLine = 0;
    this.hv = this.outline.map(() => [0, 0]); this.hv.moving = true; this.near = []; this.nearT = 0;
    this.q = { d: 0, nx: 0, nz: 0, cx: 0, cz: 0 }; this.depth = 99; this.shoal = null; this.agT = -9;
    this.X = this.Y = this.N = this.K = 0; this.shape = newShape();
    this.light = false; this.sea = null; this.ride = new Seakeeping(this.b); this.flat = false; this.swing = null; this.wreck = new Wreck(this);
    const c = [0, 0]; env.streamAt(start.x, start.z, c); // start speed is through the water
    const fx = Math.sin(this.s.h), fz = -Math.cos(this.s.h);
    this.s.u += c[0] * fx + c[1] * fz; this.s.v += c[0] * -fz + c[1] * fx;
  }

  // What she weighs now. The usual crew is in the boat record; more people, and water in the bilge (sim.water, kg), make her heavier and tippier.
  weigh() {
    const b = this.b, crowd = Math.max(0, this.people - USUAL) * 75, W = crowd + this.water; if (W === this._W) return; this._W = W;
    if (b.dry) { b.mass = b.dry + W; b.gm = Math.max(0.16, (b.gm0 * b.dry - crowd * 0.95 - this.water * 0.35) / b.mass); }
    const m = b.mass; this.mx = m * (1 + b.addX); this.my = m * (1 + b.addY); this.Iz = m * (b.gyr * b.loa) ** 2 * (1 + b.addR);
    this.Krol = m * G * b.gm; this.Ix = m * G * Math.max(b.gm, b.gm0 ?? b.gm) / 4.2; this.Drol = 0.22 * 2 * Math.sqrt(this.Krol * this.Ix);
  }

  toWorld(xb, yb) { const { x, z, h } = this.s, S = Math.sin(h), C = Math.cos(h); return [x + S * xb + C * yb, z - C * xb + S * yb]; }
  toBody(wx, wz) { const { x, z, h } = this.s, S = Math.sin(h), C = Math.cos(h), dx = wx - x, dz = wz - z; return [dx * S - dz * C, dx * C + dz * S]; }
  velAt(xb, yb) { const { u, v, r, h } = this.s, a = u - r * yb, b = v + r * xb, S = Math.sin(h), C = Math.cos(h); return [a * S + b * C, -a * C + b * S]; }
  get sog() { return Math.hypot(this.s.u, this.s.v); }

  // Apply a world-frame force at a body point, z arm h above the water for heel
  push(fx, fz, xb, yb, arm = 0.6) {
    const S = Math.sin(this.s.h), C = Math.cos(this.s.h), Xb = fx * S - fz * C, Yb = fx * C + fz * S;
    this.X += Xb; this.Y += Yb; this.N += xb * Yb - yb * Xb; this.K += Yb * arm;
  }

  step(dt) {
    const b = this.b, s = this.s, c = this.ctl, F = this.F;
    this.time += dt; if (this.b.dry) this.weigh();
    const wet = b.foil ? s.wet : 1; // share of her weight still carried by the hull
    this.X = this.Y = this.N = this.K = 0;

    // Wheel: the rudder follows the wheel, stiffer under load
    const want = c.wheel * b.rudderMax;
    s.rudder += clamp(want - s.rudder, -b.wheelRate * dt, b.wheelRate * dt);

    // Engine and gearbox. The lever passes through neutral, and the clutch takes a moment.
    const on = this.engineOk && c.run, lv = on ? c.lever : 0, wantGear = Math.abs(lv) < 0.07 ? 0 : sgn(lv);
    if (wantGear !== s.gear) {
      if (s.gear !== 0) { s.gear = 0; s.gearT = 0.55; this.events.push({ t: 'gear', g: 0 }); }
      else if (s.gearT > 0) s.gearT -= dt;
      else if (s.rpm < b.idle * 1.35) { s.gear = wantGear; s.gearT = 0.4; if (wantGear) this.events.push({ t: 'gear', g: wantGear }); }
    } else if (s.gearT > 0) s.gearT -= dt;
    const lvA = clamp((Math.abs(lv) - 0.1) / 0.9, 0, 1), top = lv < 0 ? 0.85 : 1;
    const rpmWant = !on ? 0 : s.gear === wantGear ? b.idle + lvA * (b.maxRpm * top - b.idle) : b.idle;
    s.rpm += (rpmWant - s.rpm) * Math.min(1, dt / (rpmWant > s.rpm ? 0.75 : 0.45));

    // Velocity through the water
    const S = Math.sin(s.h), C = Math.cos(s.h), st = this.env.streamAt(s.x, s.z, this._st || (this._st = [0, 0])), wv = this.sea || this.env.sea;
    if (!this.light && wv?.flow) { const q = wv.flow(s.x, s.z, this.env.t, this._fl || (this._fl = [0, 0])); this.still(q); st[0] += q[0] * 0.7; st[1] += q[1] * 0.7; } // water in a crest runs with the wave, in a trough against it
    const uc = st[0] * S - st[1] * C, vc = st[0] * C + st[1] * S;
    const u = s.u - uc, v = s.v - vc, r = s.r;

    // Hull resistance ahead: friction, prop drag, wave-making near hull speed
    const wall = Math.pow(Math.abs(u) / this.vHull, 6) * b.mass * 0.16, skim = Math.max(0, Math.abs(u) / this.vHull - 1.6), wave = b.plane ? wall / (1 + wall / (b.mass * G * b.plane * (1 + 0.5 * skim * skim))) : wall; // a light hull climbs over her own bow wave and planes
    const Ap = Math.PI * b.propD * b.propD / 4;
    let X = -0.5 * RHO * 0.0062 * this.wet * (0.03 + 0.97 * wet) * (u < 0 ? 1.5 : 1) * u * Math.abs(u) - 14 * u - sgn(u) * wave * wet * wet;
    if (s.gear === 0) X -= 0.5 * RHO * b.propDrag * Ap * u * Math.abs(u);
    // Side resistance, integrated along the hull so that yaw and sway damp each other properly
    let Y = 0, N = 0; const NS = 10, dx = b.loa * 0.92 / NS;
    for (let i = 0; i < NS; i++) {
      const x = (i + 0.5 - NS / 2) * dx, vy = v + r * x, d = b.canoe * (1 - Math.pow(Math.abs(x) / (b.loa * 0.52), 3) * 0.5);
      const q = (-0.5 * RHO * b.cdCross * d * dx * vy * Math.abs(vy) - 9 * dx * vy) * (0.12 + 0.88 * wet);
      Y += q; N += q * x;
    }
    // Keel. No way on means no lift, so she slides sideways until she moves.
    let ky = 0;
    for (const k of b.keel) {
      foil(u, v + r * k.x, 0, b.keelCLa); const q = 0.5 * RHO * k.a;
      X += f[0] * q; Y += f[1] * q; N += f[1] * q * k.x; ky += f[1] * q;
    }
    F.keel = ky; if (b.foil) X -= this.wings(dt, u);

    // Propeller
    let T = 0, race = 0; const n = s.rpm / 60 / b.gearRatio;
    if (s.gear && n > 0.5) {
      const J = clamp(s.gear * u * 0.88 / (n * b.propD), -0.9, 1.3), kt = clamp(0.33 * (1 - J / 0.86), -0.08, 0.5);
      T = RHO * n * n * Math.pow(b.propD, 4) * kt * s.gear * (s.gear < 0 ? b.asternEff : 1);
    }
    F.thrust = T;
    if (b.outboard) { // on its bracket off the centreline, and the helmsman can swing it by the handle
      s.ob = (s.ob || 0) + clamp(c.thruster * 0.72 - (s.ob || 0), -1.6 * dt, 1.6 * dt); const tx = T * Math.cos(s.ob), ty = -T * Math.sin(s.ob);
      X += tx; Y += ty; N += b.propX * ty - b.propY * tx; F.obY = ty;
    } else X += T;
    // Prop walk: a right-handed propeller drags the stern to port in astern, worst before she gathers way
    let W = 0;
    if (T < 0) W = T * b.walk / (1 + (u / 1.3) ** 2); else if (T > 0) W = T * b.walk * 0.22 / (1 + (u / 1.0) ** 2);
    Y += W; N += W * b.propX * 1.35; F.walk = W;

    // Waves push, twist and lift her. The forecast runs without them.
    const sea = this.light ? null : this.ride.step(this, dt), heel = Math.abs(s.roll); if (sea) { const q = this._wf || (this._wf = [0, 0]); q[0] = S * sea.X + C * sea.Y; q[1] = S * sea.Y - C * sea.X; const k = this.still(q); X += F.wave = S * q[0] - C * q[1]; Y += C * q[0] + S * q[1]; N += sea.N * k; }
    const bite = this.parts.rudder * (sea ? Math.max(sea.stern, 0.9 * s.fly) : 1) * clamp(1 - (heel - 0.5) / 0.7, 0.2, 1); // laid over or lifted out by a wave, the rudder loses its grip

    // Rudder: part of it sits in the propeller race when going ahead
    const vr = v + r * b.rudX, d = s.rudder, eff = (u < 0 ? b.rudAstern : 1) * bite;
    let ry = 0, rx = 0;
    foil(u * 0.93, vr, d, b.rudCLa); let q = 0.5 * RHO * b.rudA * (T > 0 ? 1 - b.wash : 1) * eff; rx += f[0] * q; ry += f[1] * q;
    if (T > 0) {
      race = Math.sqrt(Math.max(0, u) ** 2 + 1.05 * T / (RHO * Ap)); foil(race, vr * 0.7, d, b.rudCLa); q = 0.5 * RHO * b.rudA * b.wash;
      // a deflected jet cannot push harder than a share of the thrust that made it
      const m = Math.hypot(f[0], f[1]) * q, cap = T * b.jet; if (m > cap) q *= cap / m; rx += f[0] * q; ry += f[1] * q;
    }
    if (c.backJib && u < 0.3) { ry *= 0.15; rx *= 0.15; } // stuck and drifting astern, the helmsman lets the tiller go with her instead of fighting the jib
    X += rx; Y += ry; N += ry * b.rudX; F.rudder = ry; F.race = race;

    // Bow thruster loses bite as she gathers way
    s.thr += clamp(c.thruster - s.thr, -4 * dt, 4 * dt);
    const Th = b.thruster * s.thr * clamp(1 - Math.abs(u) / 2.6, 0.1, 1); Y += Th; N += Th * b.thrX; F.thruster = Th;

    // Wind on hull, rig and furled sails
    const w = this.env.windAt(s.x, s.z, this._w || (this._w = [0, 0]));
    const wx = (w[0] * S - w[1] * C) - s.u, wy = (w[0] * C + w[1] * S) - s.v, V = Math.hypot(wx, wy);
    s.aws = V; s.awa = Math.atan2(-wy, -wx); // apparent wind angle, positive from starboard
    const qa = 0.5 * RHOA * V, trim = 1 - 0.12 * s.jib - 0.3 * s.main; // a set mainsail shelters the mast and boom
    const wfx = qa * wx * b.cx, wfy = qa * wy * b.cy * trim, ce = b.ceX * (1 - s.jib * 0.8) + b.ceK * b.loa * (V > 0.01 ? -wx / V : 0);
    X += wfx; Y += wfy; N += wfy * ce; this.K += wfy * b.ceH; F.wind = wfy; F.windX = wfx; F.ce = ce;

    // Sails
    shape(this, dt);
    s.main += c.mainAt != null ? clamp(c.mainAt - s.main, -dt / 1.1, dt / 1.4) : clamp((c.mainUp ? 1 : 0) - s.main, -dt / 4, dt / 7); s.jib += c.jibAt != null ? clamp(c.jibAt - s.jib, -dt / 0.9, dt / 1.2) : clamp((c.jibOut ? 1 : 0) - s.jib, -dt / 4, dt / 4);
    const A = Math.abs(s.awa) * 57.2958, side = sgn(s.awa); F.sail = 0; F.sailX = 0;
    if (Math.abs(s.awa) > 0.05 && (side === s.side || Math.abs(s.awa) < 2.92)) { if (side !== s.side && !this.light && s.main > 0.5) this.swing = { from: s.boom, down: A > 90, V, t: 0 }; s.side = side; } // by the lee she holds on for a while, then the boom comes over all at once
    const mLim = 5 + (1 - c.sheet) * 77, jLim = 11 + (1 - (c.jibSheet ?? c.sheet)) * 62;
    s.boom += (Math.min(mLim, Math.min(A, 82)) * s.side - s.boom) * Math.min(1, dt * (this.swing?.down ? 1.6 + V * 0.45 : 2.6)); if (this.swing) this.boomOver(dt, V);
    s.clew += (Math.min(Math.max(jLim, b.jibMin || 11), Math.min(A, 80)) * s.side - s.clew) * Math.min(1, dt * 3.2);
    s.mainAoa = Math.max(0, A - Math.abs(s.boom)); s.jibAoa = Math.max(0, A - Math.abs(s.clew));
    const swingK = A > 145 ? 0.8 - (A - 145) / 35 * 1.7 : 0.8; // reaching, the sails damp the rolling; dead downwind they feed it
    const lay = Math.cos(s.roll) ** 2; // laid over, she shows less sail to the wind
    const sail = (area, aoa, xce, zce) => {
      if (area < 0.3 || V < 0.05) return;
      let a = Math.abs(s.awa), V2 = V * V; if (!this.light) { const y = wy - s.p * zce * swingK, q = Math.atan2(-y, -wx) * side; V2 = wx * wx + y * y; if (q > 0) { aoa = Math.max(0, aoa + (q - a) * 57.2958); a = q; } } // the rig swings through the air as she rolls
      const q = 0.5 * RHOA * V2 * area * lay, L = lut(SA, SL, aoa) * q, D = lut(SA, SD, aoa) * q;
      const fx = L * Math.sin(a) - D * Math.cos(a), fy = -side * (L * Math.cos(a) + D * Math.sin(a));
      X += fx; Y += fy; N += fy * xce; this.K += fy * zce; F.sail += fy; F.sailX += fx;
    };
    // The jib is blanketed by the main dead downwind
    sail(b.mainA * this.parts.main * s.main * s.main, s.mainAoa, b.mastX - b.loa * 0.126 + (b.ceShift || 0), b.zMain || b.loa * 0.52);
    sail(b.jibA * this.parts.jib * s.jib * (A > 150 ? 1 - (A - 150) / 30 * 0.7 : 1), s.jibAoa, b.mastX + b.loa * 0.152 + (b.ceShift || 0), b.zJib || b.loa * 0.45);

    // caught head to wind: the crew holds the jib out and it pushes the bow round, to starboard for +1
    if (c.backJib && s.jib > 0.5) { const fy = c.backJib * 0.5 * RHOA * V * V * b.jibA * 1.1; Y += fy; N += fy * b.loa * 0.34; X -= Math.abs(fy) * 0.25; s.clew += (c.backJib * 24 - s.clew) * Math.min(1, dt * 5); }
    N -= F.sailX * b.loa * 0.42 * Math.sin(s.roll); // heeled over, the drive acts out to leeward and rounds her up

    this.X += X; this.Y += Y; this.N += N;
    if (!this.light) { this.doLines(dt); stepAnchor(this, dt); this.doContacts(dt); this.wreck.step(dt); } else if (this.touch) this.touch(dt); // the skipper's own forecast knows about fenders

    // Rigid body with added mass. The Munk term tries to turn her broadside to her own motion.
    const du = (this.X + this.my * v * r) / this.mx, dv = (this.Y - this.mx * u * r) / this.my;
    const dr = (this.N - 0.35 * (this.my - this.mx) * u * v) / this.Iz;
    s.u += (du + r * vc) * dt; s.v += (dv - r * uc) * dt; s.r += dr * dt;
    // Roll: positive is heeled to starboard. Side force below the water rolls her the other way from windage.
    // The crew climbs to the high side as she heels, and their weight holds her up.
    const lee = -s.roll * s.side, hike = s.main + s.jib > 0.5 && lee > 0.05 ? clamp((lee - 0.05) / 0.25, 0, 1) * b.beam * 0.42 * s.side : 0; s.crewY += clamp(hike - s.crewY, -0.7 * dt, 0.7 * dt);
    this.K += Math.min(this.people, USUAL) * 75 * G * s.crewY * Math.cos(s.roll);
    if (this.people > USUAL) this.K += (this.people - USUAL) * 75 * G * 0.17 * clamp(s.roll / 0.4, -1, 1); // no room on the rail for the rest: they slide down to the low side
    s.p += (this.K * 1.0 + ky * -0.45 * b.draft * -1 - this.mx * u * r * 0.25 * -1 - this.Krol * this.wreck.right(s.roll - (sea ? sea.roll : 0)) * (b.foil ? wet : 1) - (b.foil ? s.fly * b.mass * G * b.foil.arm * Math.sin(s.roll) : 0) - this.Drol * (1 + Math.abs(u) * 0.12) * s.p) / this.Ix * dt;
    { const lim = this.wreck.limit; s.roll = clamp(s.roll + s.p * dt, -lim, lim); }
    if (!this.light) { if (!this.flat && heel > 0.87) { this.flat = true; this.events.push({ t: 'knockdown', v: Math.min(1, heel) }); } else if (this.flat && heel < 0.5) this.flat = false; }
    s.h += s.r * dt;
    const S2 = Math.sin(s.h), C2 = Math.cos(s.h);
    s.x += (s.u * S2 + s.v * C2) * dt; s.z += (-s.u * C2 + s.v * S2) * dt;
    s.stw = u; s.leeway = v;
  }

  // The wings come down when she sails and fold up in harbour, at anchor and over shoals. Returns their drag; seakeeping.js does the lifting.
  wings(dt, u) {
    const b = this.b, w = b.foil, s = this.s; if (!this.light) { const down = this.parts.foils > 0 && s.main + s.jib > 0.5 && !this.lines.length && !this.anchor && (this.depth > b.draft + 0.8 || s.fly > 0.3) && s.gear === 0; s.wings += clamp((down ? 1 : 0) - s.wings, -dt / 2.5, dt / 2.5); }
    if (s.wings < 0.02) return 0; const q = 0.5 * RHO * u * u, L = s.fly * b.mass * G; return sgn(u) * s.wings * (q * (w.S * w.cd + 0.004) + (q > 200 ? Math.min(L * 0.16, L * L / (q * Math.PI * (2 * w.span) ** 2 * 0.8)) : 0));
  }

  // ---- Mooring lines: tension only, nylon stretch, hauled by hand and then by winch
  addLine(o) { const l = { state: 'fast', tension: 0, haul: 0, max: 0, EA: 95000, ...o }; if (l.rest == null) l.rest = this.lineLen(l) + 0.25; this.lines.push(l); return l; }
  lineLen(l) { const p = this.toWorld(l.bp[0], l.bp[1]); return Math.hypot(l.shore[0] - p[0], l.shore[1] - p[1]); }
  dropLine(id) { const i = this.lines.findIndex(l => l.id === id); if (i >= 0) { this.lines.splice(i, 1); this.events.push({ t: 'letgo', id }); } }
  doLines(dt) {
    for (let i = this.lines.length - 1; i >= 0; i--) {
      const l = this.lines[i], p = this.toWorld(l.bp[0], l.bp[1]), dx = l.shore[0] - p[0], dz = l.shore[1] - p[1], D = Math.hypot(dx, dz) || 1e-6;
      if (l.haul > 0) { const q = l.tension / this.b.mass; const w = this.velAt(l.bp[0], l.bp[1]), rate = l.auto && (w[0] * dx + w[1] * dz) / D > 0.16 ? 0.04 : q < 0.24 ? (l.auto ? 0.24 : 0.5) : q < 0.5 ? 0.14 : q < 0.95 ? 0.04 : 0; l.rest = Math.max(0.35, Math.min(l.rest, D + 0.02) - rate * dt); }
      else if (l.haul < 0) l.rest = Math.min(l.rest + 0.6 * dt, l.maxLen || 26);
      const e = D - l.rest; l.D = D;
      if (e > 0) {
        const k = l.EA / Math.max(2.5, l.rest), vel = this.velAt(l.bp[0], l.bp[1]), rate = -(vel[0] * dx + vel[1] * dz) / D;
        l.tension = Math.max(0, k * e + rate * 0.3 * Math.sqrt(k * this.b.mass));
        this.push(l.tension * dx / D, l.tension * dz / D, l.bp[0], l.bp[1], 0.2);
        if (l.tension > this.b.mass * 4.6) { this.lines.splice(i, 1); this.events.push({ t: 'part', id: l.id }); this.damage += 120; continue; }
      } else l.tension = 0;
      l.max = Math.max(l.max, l.tension); this.worstLine = Math.max(this.worstLine, l.tension);
    }
  }

  dropAnchor() { dropAnchor(this); }

  // The boom on its way across. Going downwind it arrives with a bang, and the harder it blows the harder it lands.
  boomOver(dt, V) {
    const s = this.s, w = this.swing; w.t += dt; if (Math.sign(s.boom) !== s.side || Math.abs(s.boom) < Math.min(20, Math.abs(w.from) * 0.5)) { if (w.t > 6) this.swing = null; return; }
    const v = clamp((Math.abs(w.from) + Math.abs(s.boom)) / 130 * V / 11, 0, 1); this.swing = null; if (w.down) { s.p -= s.side * v * 0.45; this.events.push({ t: 'gybe', v, side: s.side }); } else this.events.push({ t: 'tack', side: s.side });
  }

  // ---- Contact with pontoons, quays, piles, rocks and other boats
  // Close to a quay the wave and its echo cancel: the water there goes up and down but not in and out. Takes that part out of v.
  still(v) { const w = this.wall; if (!w || w.k >= 1) return 1; const a = (v[0] * w.nx + v[1] * w.nz) * (1 - w.k); v[0] -= a * w.nx; v[1] -= a * w.nz; return w.k; }
  findWall() {
    const s = this.s, q = this._wq || (this._wq = {}), w = this.wall || (this.wall = { k: 1, nx: 0, nz: 0 }); let d = 7;
    for (const o of this.near) if (o.kind === 'quay' && o.pts) { pointPoly(s.x, s.z, o.pts, q); if (q.d < d) { d = q.d; w.nx = q.nx; w.nz = q.nz; } }
    const x = Math.max(0, d / 7); w.k = x * x * (3 - 2 * x);
  }
  doContacts(dt) {
    this.nearT -= dt; const s = this.s;
    if (this.nearT <= 0) { this.nearT = 0.25; const r = this.R + 2; this.near = this.world.near ? this.world.near(s.x, s.z, r) : this.world.obstacles.filter(o => (o.cx - s.x) ** 2 + (o.cz - s.z) ** 2 < (o.R + r) ** 2); this.findWall(); this.sound(); }
    if (this.shoal) this.ground(dt);
    if (!this.near.length) return;
    const S = Math.sin(s.h), C = Math.cos(s.h);
    this.outline.forEach((p, i) => { this.hv[i][0] = s.x + S * p[0] + C * p[1]; this.hv[i][1] = s.z - C * p[0] + S * p[1]; });
    let ax = 1e9, bx = -1e9, az = 1e9, bz = -1e9; for (const p of this.hv) { if (p[0] < ax) ax = p[0]; if (p[0] > bx) bx = p[0]; if (p[1] < az) az = p[1]; if (p[1] > bz) bz = p[1]; }
    ax -= FENDER; az -= FENDER; bx += FENDER; bz += FENDER;
    for (const o of this.near) {
      const q0 = o.box || (o.box = o.pts ? [Math.min(...o.pts.map(p => p[0])), Math.max(...o.pts.map(p => p[0])), Math.min(...o.pts.map(p => p[1])), Math.max(...o.pts.map(p => p[1]))] : [o.x - o.r, o.x + o.r, o.z - o.r, o.z + o.r]); if (q0[0] > bx || q0[1] < ax || q0[2] > bz || q0[3] < az) continue;
      if (o.soft) { // a float that is caught under the hull or behind the rudder dips under after a moment instead of holding the boat
        const k = this.contacts.get(o); if (k && this.time - Math.max(k.f, k.h) < 0.2) { k.since ??= this.time; if (this.time - k.since > 4) { k.dip = this.time + 5; k.since = null; } } else if (k) k.since = null; if (k && k.dip > this.time) continue;
      }
      let hit = 0, imp = 0, fend = 0, fimp = 0, at = null;
      const contact = (px, pz, nx, nz, pen, k, dk, mu) => {
        const bp = this.toBody(px, pz), vel = this.velAt(bp[0], bp[1]); if (o.vel) { vel[0] -= o.vel[0]; vel[1] -= o.vel[1]; } const vn = vel[0] * nx + vel[1] * nz, tx = -nz, tz = nx, vt = vel[0] * tx + vel[1] * tz;
        const fn = Math.max(0, k * pen - dk * vn), ft = -mu * fn * clamp(vt / 0.04, -1, 1);
        this.push(fn * nx + ft * tx, fn * nz + ft * tz, bp[0], bp[1], o.h ? o.h * 0.7 : 0.4);
        return [-vn, Math.abs(ft * vt), Math.abs(vt)];
      };
      const M = this.b.mass, kh = M * 34, ch = M * 3.2, kf = M * 5.4, cf = M * 1.5;
      // fenders first
      for (const fp of this.fenders) {
        const px = s.x + S * fp.x + C * fp.y, pz = s.z - C * fp.x + S * fp.y; let q = this.q;
        if (o.r != null) { const dx = px - o.x, dz = pz - o.z, d = Math.hypot(dx, dz) || 1e-6; q.d = d - o.r; q.nx = dx / d; q.nz = dz / d; }
        else pointPoly(px, pz, o.pts, q);
        if (q.d < FENDER && q.d > -0.6) {
          const pen = FENDER - q.d, k = kf * (1 + Math.max(0, pen - 0.14) * 9), res = contact(px, pz, q.nx, q.nz, pen, k, cf, 0.25);
          fend = Math.max(fend, pen); if (res[0] > fimp) fimp = res[0]; at = at || [px - q.nx * q.d, pz - q.nz * q.d];
        }
      }
      if (o.r != null) {
        pointPoly(o.x, o.z, this.hv, this.q); const q = this.q;
        if (q.d < o.r) { const pen = Math.min(0.5, o.r - q.d), res = contact(q.cx, q.cz, -q.nx, -q.nz, pen, kh * (o.soft || 1), ch * (o.soft || 1), 0.3); hit = pen; imp = res[0]; at = [q.cx, q.cz]; if (!o.soft) this.scrape(res, dt, o); }
      } else {
        const m = this.sat(this.hv, o.pts);
        if (m) {
          const { nx, nz, sB, sA } = m; let k = 0;
          for (const p of this.hv) { const dep = sB - (p[0] * nx + p[1] * nz); if (dep > 0 && this.inside(p, o.pts)) { const res = contact(p[0], p[1], nx, nz, Math.min(dep, 0.5), kh, ch, 0.3); hit = Math.max(hit, dep); imp = Math.max(imp, res[0]); at = p; k++; this.scrape(res, dt, o); } }
          for (const p of o.pts) { const dep = p[0] * nx + p[1] * nz - sA; if (dep > 0 && this.inside(p, this.hv)) { const res = contact(p[0], p[1], nx, nz, Math.min(dep, 0.5), kh, ch, 0.3); hit = Math.max(hit, dep); imp = Math.max(imp, res[0]); at = p; k++; this.scrape(res, dt, o); } }
        }
      }
      // log fresh touches
      const c = this.contacts.get(o) || { f: -9, h: -9 };
      if (fend) { if (this.time - c.f > 0.8) { this.maxImpact = Math.max(this.maxImpact, o.soft ? Math.min(0.35, fimp * 0.3) : fimp); this.events.push({ t: 'fender', v: fimp, kind: o.kind, at: [...at] }); if (fimp > 0.04) this.hits.push({ time: this.time, v: fimp, kind: o.kind, hull: false, x: at[0], z: at[1] }); } c.f = this.time; }
      if (hit) {
        if (this.time - c.h > 0.8 && !o.soft) {
          const v = Math.max(0, imp), kf2 = o.kind === 'boat' ? 1.7 : o.kind === 'rock' ? 3 : o.kind === 'quay' ? 1.3 : 1;
          const cost = v < 0.05 ? 0 : Math.round(140 * Math.pow(v / 0.1, 1.55) * kf2 / 10) * 10; this.damage += cost; this.maxImpact = Math.max(this.maxImpact, v);
          this.events.push({ t: 'hull', v, kind: o.kind, cost, at: [...at] }); this.hits.push({ time: this.time, v, kind: o.kind, hull: true, cost, x: at[0], z: at[1] }); this.wreck.hit(v, o.kind, at);
        }
        c.h = this.time;
      }
      this.contacts.set(o, c);
    }
  }
  // Depth sounder, and what happens when the keel finds the bottom
  sound() {
    const w = this.world, s = this.s; if (!w.depth) return; const d = this.depth = w.depth(s.x, s.z), k = this.b.draft - d; if (k <= 0) { this.shoal = null; return; }
    const gx = w.depth(s.x + 2, s.z) - w.depth(s.x - 2, s.z), gz = w.depth(s.x, s.z + 2) - w.depth(s.x, s.z - 2), l = Math.hypot(gx, gz) || 1; if (!this.shoal && this.time - this.agT > 3) { const v = this.sog, cost = v < 0.3 ? 0 : Math.round(180 * Math.pow(v, 1.5) / 10) * 10; this.damage += cost; this.maxImpact = Math.max(this.maxImpact, v * 0.5); this.events.push({ t: 'aground', v, cost, kind: 'bottom', at: [s.x, s.z] }); this.hits.push({ time: this.time, v: v * 0.5, kind: 'bottom', hull: v > 0.3, cost, x: s.x, z: s.z }); this.wreck.touch(v); }
    this.agT = this.time; this.shoal = { k: Math.min(1, k * 1.6), x: -gx / l, z: -gz / l }; // direction in which it gets shallower
  }
  ground() { const q = this.shoal, v = this.velAt(0, 0), V = Math.hypot(v[0], v[1]) || 1e-6, up = (v[0] * q.x + v[1] * q.z) / V, F = this.b.mass * 2.6 * q.k * (up > 0 ? 1 : 0.12) * Math.min(1, V / 0.05); this.push(-v[0] / V * F, -v[1] / V * F, 0, 0, -0.8); this.N -= this.s.r * this.Iz * q.k * 1.5; }
  scrape(res, dt, o) { const e = res[1] * dt * 0.012 * (o.kind === 'boat' ? 1.6 : 1); this.damage += e; this.scraping = Math.max(this.scraping || 0, res[2]); }
  inside(p, poly) { let s = 0; for (let i = 0, n = poly.length; i < n; i++) { const a = poly[i], b = poly[(i + 1) % n], c = (b[0] - a[0]) * (p[1] - a[1]) - (b[1] - a[1]) * (p[0] - a[0]); if (Math.abs(c) < 1e-9) continue; if (s === 0) s = Math.sign(c); else if (Math.sign(c) !== s) return false; } return true; }
  sat(A, B) {
    let best = 1e9, bx = 0, bz = 0, bsA = 0, bsB = 0;
    for (let pass = 0; pass < 2; pass++) {
      const P = pass ? B : A;
      for (let i = 0; i < P.length; i++) {
        const a = P[i], b = P[(i + 1) % P.length]; let nx = b[1] - a[1], nz = a[0] - b[0]; const l = Math.hypot(nx, nz); if (l < 1e-6) continue; nx /= l; nz /= l;
        let a0 = 1e9, a1 = -1e9, b0 = 1e9, b1 = -1e9;
        for (const p of A) { const d = p[0] * nx + p[1] * nz; if (d < a0) a0 = d; if (d > a1) a1 = d; }
        for (const p of B) { const d = p[0] * nx + p[1] * nz; if (d < b0) b0 = d; if (d > b1) b1 = d; }
        const o1 = b1 - a0, o2 = a1 - b0; if (o1 <= 0 || o2 <= 0) return null;
        if (o1 < best) { best = o1; bx = nx; bz = nz; bsB = b1; bsA = a0; }
        if (o2 < best) { best = o2; bx = -nx; bz = -nz; bsB = -b0; bsA = -a1; }
      }
    }
    return { nx: bx, nz: bz, sB: bsB, sA: bsA, depth: best };
  }

  // Where she will be if nobody touches anything: same model, run ahead without lines or contact
  predict(sec = 9, dt = 0.06, every = 0.75) {
    const save = { s: { ...this.s }, F: { ...this.F }, t: this.env.t, adv: [...this.env.adv], time: this.time, ev: this.events };
    this.light = true; this.events = []; const out = []; let next = every;
    for (let t = 0; t < sec; t += dt) { this.step(dt); if (t + dt >= next) { out.push([this.s.x, this.s.z, this.s.h]); next += every; } }
    this.light = false; this.s = save.s; this.F = save.F; this.events = save.ev; this.env.t = save.t; this.env.adv = save.adv; this.time = save.time;
    return out;
  }
}
