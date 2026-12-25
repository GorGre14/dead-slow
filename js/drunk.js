// How drunk you are, and what that does to you. Plain numbers, no three.js and no page, so the boat, the club and the tests can all use it.
//
//   drink(kind, k = 1)      one swallow of 'beer', 'can', 'havana' (rum and cola), 'rum', 'wine', 'spritz', 'vodka' or 'water'
//   shock(v)                cold water or a slap: clears the head for a while, 0 .. 1
//   update(dt)              once a frame, in seconds of play
//   level                   0 sober .. 1 cannot stand;  stage: 0 .. 4, name: what friends would call it
//   sway                    { yaw, pitch, roll, x, y } radians and metres, to add to the camera
//   stagger                 { x, y } m/s to the right and forward, to add to walking
//   aimLag                  seconds the eyes trail behind the hand
//   eyes                    { double, blur, tunnel, warm, lids }, each 0 .. 1, for whoever draws the picture
//   slur(text)              what comes out of the mouth
//   events                  'stage' { stage, up }, 'hic', 'out' and 'awake', to be emptied by the reader
//   save() / load(o)        to carry the evening somewhere else
const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v)), S = (a, b, v) => { v = clamp((v - a) / (b - a)); return v * v * (3 - 2 * v); }, { sin, exp, PI } = Math;

// grams of alcohol in a swallow. A bottle of beer is six of them
const GRAMS = { beer: 2.2, can: 2.2, havana: 3.4, rum: 9, wine: 3.4, spritz: 2, vodka: 9, water: 0 };
// An evening has to fit into a quarter of an hour: a swallow counts double, and it comes and goes about thirty times faster than in life
const STRENGTH = 2, WATER = 53 /* litres of a body that alcohol spreads through */, ABSORB = 1 / 22, BURN = 0.0024, FULL = 2.4 /* g/l at level 1 */, OUT = 6.5 /* seconds the lights are out */;
export const STAGES = ['sober', 'tipsy', 'merry', 'drunk', 'wasted'], AT = [0, 0.1, 0.32, 0.58, 0.82];

// The crew and the club use a continuous level instead of the player's stage.
export const DRUNK_LEVEL = AT[3];

export class Drunk {
  constructor({ calm = false, random = Math.random } = {}) {
    this.calm = calm; this.random = random; this.t = random() * 100; this.stomach = 0; this.blood = 0; this.clear = 0; this.level = 0; this.stage = 0; this.hicT = 20; this.hic = 0; this.lurch = [0, 0]; this.lurchT = 3; this.out = 0; this.blink = 0; this.blinkT = 6; this.warned = false; this.events = [];
    this.sway = { yaw: 0, pitch: 0, roll: 0, x: 0, y: 0 }; this.stagger = { x: 0, y: 0 }; this.aimLag = 0; this.eyes = { double: 0, blur: 0, tunnel: 0, warm: 0, lids: 0 };
  }
  get name() { return STAGES[this.stage]; }
  get asleep() { return this.out > 0; }
  drink(kind, k = 1) { if (kind === 'water') { this.stomach *= 1 - 0.2 * k; this.blood = Math.max(0, this.blood - 0.05 * k); } else this.stomach += (GRAMS[kind] ?? 2) * STRENGTH * k / WATER; }
  shock(v = 1) { this.clear = Math.max(this.clear, clamp(v)); }
  save() { return { stomach: this.stomach, blood: this.blood }; }
  load(o) { this.stomach = +o?.stomach || 0; this.blood = +o?.blood || 0; this.level = clamp(this.blood / FULL); this.stage = this.find(this.level); return this; }
  find(v) { let n = 0; while (n < 4 && v >= AT[n + 1]) n++; return n; }

  update(dt) {
    if (!(dt > 0)) return; this.t += dt; const t = this.t, take = this.stomach * (1 - exp(-dt * ABSORB)); this.stomach -= take; this.blood = Math.max(0, this.blood + take - BURN * dt); this.clear *= exp(-dt / 14);
    const want = clamp(this.blood / FULL) * (1 - 0.55 * this.clear); this.level += (want - this.level) * (1 - exp(-dt * 1.5)); if (this.level < 1e-4 && want === 0) this.level = 0;
    // a little slack, so nobody flickers between two stages
    const L = this.level, n = this.find(L), down = this.stage > 0 && L < AT[this.stage] - 0.03; if (n > this.stage || down) { const up = n > this.stage; if (n !== this.stage) { this.stage = n; this.events.push({ t: 'stage', stage: n, up }); } }
    if (this.out > 0) { this.out -= dt; if (this.out <= 0) { this.out = 0; this.stomach = 0; this.blood = FULL * 0.5; this.level = 0.5; this.stage = this.find(0.5); this.events.push({ t: 'awake' }); } } else if (L > 0.97) { this.out = OUT; this.events.push({ t: 'out' }); }
    this.body(dt, t, L); this.look(dt, t, L);
  }
  // the legs and the sense of balance: slow and wide, never quite regular, with a lurch now and then
  body(dt, t, L) {
    const a = S(0.08, 1, L), k = this.calm ? 0.25 : 1, w = this.sway; w.roll = k * a * (0.075 * sin(t * 1.13) + 0.045 * sin(t * 0.71 + 1.7)); w.pitch = k * a * (0.035 * sin(t * 0.93 + 0.6) + 0.02 * sin(t * 1.71)); w.yaw = k * a * (0.06 * sin(t * 0.59 + 2.1) + 0.03 * sin(t * 1.37)); w.x = k * a * (0.05 * sin(t * 1.13 + 0.35) + 0.02 * sin(t * 0.47)); w.y = -k * a * 0.02 * (1 + sin(t * 0.83));
    this.lurchT -= dt; if (this.lurchT <= 0) { this.lurchT = 1.4 + 4 * this.random(); if (L > 0.3) { const q = this.random() * 2 * PI, v = 0.75 * S(0.3, 1, L); this.lurch = [Math.cos(q) * v, sin(q) * v * 0.7]; } } const f = exp(-dt * 1.6); this.lurch[0] *= f; this.lurch[1] *= f;
    this.stagger.x = a * 0.28 * sin(t * 0.97 + 1) + this.lurch[0]; this.stagger.y = a * 0.12 * sin(t * 0.61) + this.lurch[1]; if (this.asleep) this.stagger.x = this.stagger.y = 0; this.aimLag = 0.22 * a;
    this.hicT -= dt; if (this.hicT <= 0) { this.hicT = (L > 0.4 ? 9 : 16) * (0.6 + 1.4 * this.random()); if (L > 0.25 && !this.asleep) { this.hic = 1; this.events.push({ t: 'hic' }); } } this.hic *= exp(-dt * 9); w.pitch += k * 0.035 * this.hic; w.y += k * 0.012 * this.hic;
  }
  // the eyes: first everything is warmer and lovelier, then the two pictures come apart and drift together again, then the edges go
  look(dt, t, L) {
    const e = this.eyes; e.warm = S(0.05, 0.4, L); e.double = S(0.4, 0.95, L) * (0.35 + 0.65 * (0.5 + 0.5 * sin(t * 0.53 + 0.8 * sin(t * 0.21)))); e.blur = S(0.5, 1, L) * (0.4 + 0.6 * (0.5 + 0.5 * sin(t * 0.37 + 2))); e.tunnel = S(0.45, 1, L);
    this.blinkT -= dt; if (this.blinkT <= 0) { this.blinkT = 3 + 6 * this.random(); if (L > 0.55) this.blink = 1; } this.blink = Math.max(0, this.blink - dt / 0.9); const heavy = 0.22 * S(0.6, 1, L), nod = this.blink > 0 ? sin(PI * this.blink) * S(0.5, 0.9, L) : 0;
    e.lids = this.asleep ? S(0, 1.2, OUT - this.out) * S(0, 0.9, this.out) : clamp(heavy + nod); if (this.asleep) e.lids = Math.max(e.lids, this.out > 0.9 && OUT - this.out > 1.2 ? 1 : 0);
  }
  // s turns to sh, the ends of words go missing, and somebody repeats a syllable. Short words and names stay readable
  slur(text) {
    const L = this.level; if (L < 0.32) return text; const p = S(0.25, 1, L), R = this.random; return text.split(' ').map(w => {
      if (w.length < 3) return w; if (R() < p * 0.75) w = w.replace(/s(?![hs])/, 'sh').replace(/S(?!h)/, 'Sh'); if (R() < p * 0.3) w = w.replace(/([aeiou])(?=[^aeiou]*$)/, '$1$1'); if (R() < p * 0.35) w = w.replace(/ing\b/, "in'"); if (R() < p * 0.12) w = w[0] + '-' + w; return w; }).join(' ') + (L > 0.55 && R() < 0.4 ? ' *hic*' : '');
  }
}
