// Poses that never stand still: dancing, laughing, telling a story, swimming. people.js lays these over the pose underneath.
//
// POSED_MOVES has the pose each move starts from, in the same terms as the table in people.js. Extra flags: up: 1 = upright in the water, so the head may look around.
// MOVES[name](b, A, H, F, t): b counts beats of the music, t seconds. They add to the pose:
//   A(joint, x, y, z)   radians, as in people.js
//   H(x, y, rx, ry, rz) the hips: metres to the right and up, then radians
//   F(i, x, f, y, p)    a foot, 0 left, 1 right: metres to the right, forward and up, then pitch
const { sin, cos, tanh, max, abs, PI } = Math, UP = v => max(0, v);

const deck = { g: 0.3, legs: [0.95, 0.13, 0.02, -0.02] }, water = { l: 1, y: 0, g: 0.05 };
export const POSED_MOVES = {
  danceStep: { ...deck, chest: [-0.03, 0, 0], shL: [0.45, 0, -0.28], shR: [0.45, 0, 0.28], elL: [1.45, 0, 0], elR: [1.45, 0, 0], haL: [0, -0.6, 0.1], haR: [0, 0.6, -0.1] },
  danceUp: { ...deck, g: 0.1, chest: [0.05, 0, 0], head: [0.08, 0, 0], shL: [2.65, 0, -0.42], shR: [2.65, 0, 0.42], elL: [0.55, 0, 0], elR: [0.55, 0, 0] },
  danceFist: { ...deck, g: 0.9, legs: [0.94, 0.17, 0.1, -0.08], shR: [2.3, 0, 0.25], elR: [0.85, 0, 0], shL: [0.4, 0, -0.25], elL: [1.3, 0, 0], haL: [0, -0.6, 0.1] },
  danceTwist: { ...deck, g: 0.5, legs: [0.9, 0.12, 0.05, -0.05], spine: [-0.08, 0, 0], shL: [0.5, 0, -0.3], shR: [0.5, 0, 0.3], elL: [1.5, 0, 0], elR: [1.5, 0, 0] },
  danceSprinkler: { ...deck, g: 0.15, legs: [0.93, 0.18, 0.06, -0.04], shL: [2.2, 0, -1.0], elL: [2.25, 0, 0], shR: [1.5, 0, 0.35], elR: [0.06, 0, 0], haR: [0, 0.6, 0] },
  danceDisco: { ...deck, g: 0.5, legs: [0.94, 0.17, 0.04, -0.04], shL: [-0.5, -0.35, -0.6], elL: [1.45, 0, 0], haL: [0, -0.6, 0.5], shR: [1.5, 0, 0.1], elR: [0.2, 0, 0], haR: [0, 0.8, 0] },
  danceGuitar: { ...deck, g: 0.6, legs: [0.91, 0.21, 0.12, -0.1], spine: [0.1, 0, 0], chest: [0.08, 0, 0], shL: [0.85, 0, -0.75], elL: [1.1, 0, 0], haL: [0, -1.2, 0], shR: [0.12, 0.5, 0.3], elR: [1.45, 0, 0], haR: [0, 0.8, 0] },
  sitDance: { s: 1, g: 0.1, legs: [0.11, 0.13, 0.42, 0.46], spine: [0.04, 0, 0], shL: [2.5, 0, -0.4], shR: [2.5, 0, 0.4], elL: [0.6, 0, 0], elR: [0.6, 0, 0] },
  sitClap: { s: 1, g: 0.05, legs: [0.11, 0.13, 0.42, 0.46], spine: [0, 0, 0], chest: [-0.08, 0, 0], shL: [0.75, -0.5, -0.05], shR: [0.75, 0.5, 0.05], elL: [1.3, 0, 0], elR: [1.3, 0, 0], haL: [0, -0.4, 0], haR: [0, 0.4, 0] },
  bail: { g: 1, legs: [0.8, 0.2, 0.1, -0.1], spine: [-0.5, 0, 0], chest: [-0.3, 0, 0], neck: [0.15, 0, 0], head: [0.2, 0, 0], shL: [0.9, 0, -0.1], shR: [0.75, 0, 0.1], elL: [0.4, 0, 0], elR: [0.3, 0, 0], haL: [0, -0.8, 0.1], haR: [0, 0.6, -0.1] }, // a bucket, and a reason to hurry
  duck: { g: 0.6, legs: [0.5, 0.18, 0.2, -0.16, 0, -0.6], spine: [-0.45, 0, 0], chest: [-0.35, 0, 0], head: [-0.1, 0, 0], shL: [2.0, 0, -0.5], shR: [2.0, 0, 0.5], elL: [2.1, 0, 0], elR: [2.1, 0, 0] },
  // a boat with nobody on it to impress
  mope: { s: 1, g: 0.35, legs: [0.11, 0.17, 0.42, 0.46], spine: [-0.3, 0, 0], chest: [-0.34, 0, 0], neck: [-0.12, 0, 0], head: [-0.22, 0, 0], shL: [0.95, 0, -0.06], shR: [0.95, 0, 0.06], elL: [0.75, 0, 0], elR: [0.75, 0, 0], haL: [0, -0.6, 0.35], haR: [0, 0.6, -0.35] },
  chin: { s: 1, g: 0.75, legs: [0.11, 0.17, 0.42, 0.46], spine: [-0.26, 0, 0], chest: [-0.3, 0, 0], neck: [0.02, 0, 0], head: [0.1, 0, 0.14], shL: [1.0, 0.25, 0.02], elL: [2.25, 0, 0], haL: [-0.2, -0.4, 0], shR: [0.9, 0, 0.06], elR: [0.8, 0, 0], haR: [0, 0.6, -0.3] },
  railMope: { s: 1, g: 0.35, spine: [-0.2, 0, 0], chest: [-0.36, 0, 0], neck: [-0.1, 0, 0], head: [-0.2, 0, 0], hpL: [1.42, 0, -0.1], hpR: [1.42, 0, 0.14], knL: [-1.25, 0, 0], knR: [-1.08, 0, 0], ftL: [-0.35, 0, 0], ftR: [-0.3, 0, 0], shL: [0.8, 0, -0.08], shR: [0.8, 0, 0.08], elL: [0.75, 0, 0], elR: [0.75, 0, 0], haL: [0, -0.8, 0.25], haR: [0, 0.8, -0.25] },
  gloom: { g: 0.15, legs: [0.985, 0.1, 0.05, -0.04], spine: [-0.09, 0, 0], chest: [-0.2, 0, 0], neck: [-0.1, 0, 0], head: [-0.3, 0, 0], shL: [0.14, 0, -0.04], shR: [0.14, 0, 0.04], elL: [0.16, 0, 0], elR: [0.16, 0, 0], haL: [0, -0.5, 0.1], haR: [0, 0.5, -0.1] },
  // off the boat
  leap: { ...water, shL: [2.2, 0, -0.7], shR: [2.2, 0, 0.7], elL: [0.4, 0, 0], elR: [0.4, 0, 0], hpL: [0.9, 0, -0.1], hpR: [0.2, 0, 0.1], knL: [-1.2, 0, 0], knR: [-0.6, 0, 0], ftL: [-0.5, 0, 0], ftR: [-0.6, 0, 0] },
  bomb: { ...water, g: 0.7, spine: [-0.42, 0, 0], chest: [-0.4, 0, 0], head: [-0.2, 0, 0], shL: [1.25, 0, -0.12], shR: [1.25, 0, 0.12], elL: [0.75, 0, 0], elR: [0.75, 0, 0], hpL: [2.15, 0, -0.08], hpR: [2.15, 0, 0.08], knL: [-2.3, 0, 0], knR: [-2.3, 0, 0], ftL: [-0.3, 0, 0], ftR: [-0.3, 0, 0] },
  dive: { ...water, g: 0, chest: [0.05, 0, 0], head: [-0.15, 0, 0], shL: [2.95, 0, 0.01], shR: [2.95, 0, -0.01], elL: [0.05, 0, 0], elR: [0.05, 0, 0], ftL: [-1.1, 0, 0], ftR: [-1.1, 0, 0], hpL: [0, 0, -0.03], hpR: [0, 0, 0.03] },
  star: { ...water, g: 0, chest: [0.12, 0, 0], head: [0.15, 0, 0], shL: [0.4, 0, -2.2], shR: [0.4, 0, 2.2], elL: [0.1, 0, 0], elR: [0.1, 0, 0], hpL: [0.15, 0, -0.65], hpR: [0.15, 0, 0.65], knL: [-0.1, 0, 0], knR: [-0.1, 0, 0], ftL: [-0.8, 0, 0], ftR: [-0.8, 0, 0] },
  tread: { ...water, up: 1, spine: [-0.05, 0, 0], chest: [-0.06, 0, 0], head: [0.1, 0, 0], shL: [0.85, 0, -0.75], shR: [0.85, 0, 0.75], elL: [0.6, 0, 0], elR: [0.6, 0, 0], haL: [0, -1.4, 0], haR: [0, 1.4, 0], hpL: [0.65, 0, -0.32], hpR: [0.65, 0, 0.32], knL: [-1.05, 0, 0], knR: [-1.05, 0, 0], ftL: [-0.4, 0, 0], ftR: [-0.4, 0, 0] },
  railWave: { s: 1, g: 0.2, spine: [0.02, 0, 0], chest: [-0.08, 0, 0.05], hpL: [1.42, 0, -0.1], hpR: [1.42, 0, 0.14], knL: [-1.25, 0, 0], knR: [-1.08, 0, 0], ftL: [-0.35, 0, 0], ftR: [-0.3, 0, 0], shL: [2.5, 0, -0.45], elL: [0.55, 0, 0], shR: [0.35, 0, 0.16], elR: [0.9, 0, 0], haR: [0, 1.1, -0.1] },
  swimWave: { ...water, up: 1, chest: [0, 0, 0.08], head: [0.15, 0, 0], shL: [0.85, 0, -0.8], elL: [0.6, 0, 0], haL: [0, -1.4, 0], shR: [2.7, 0, 0.35], elR: [0.4, 0, 0], hpL: [0.65, 0, -0.32], hpR: [0.65, 0, 0.32], knL: [-1.05, 0, 0], knR: [-1.05, 0, 0], ftL: [-0.4, 0, 0], ftR: [-0.4, 0, 0] },
  splashing: { ...water, up: 1, chest: [-0.1, 0, 0], shL: [0.95, 0, -0.45], shR: [0.95, 0, 0.45], elL: [0.35, 0, 0], elR: [0.35, 0, 0], haL: [0.6, -1, 0], haR: [0.6, 1, 0], hpL: [0.5, 0, -0.32], hpR: [0.5, 0, 0.32], knL: [-1, 0, 0], knR: [-1, 0, 0] },
  crawl: { ...water, hips: [-1.42, 0, 0], neck: [0.2, 0, 0], head: [0.35, 0, 0], shL: [0, 0, -0.12], shR: [0, 0, 0.12], elL: [0.18, 0, 0], elR: [0.18, 0, 0], ftL: [-1.0, 0, 0], ftR: [-1.0, 0, 0], knL: [-0.15, 0, 0], knR: [-0.15, 0, 0] },
  breast: { ...water, hips: [-1.42, 0, 0], neck: [0.25, 0, 0], head: [0.45, 0, 0], shL: [2.75, 0, 0.02], shR: [2.75, 0, -0.02], elL: [0.12, 0, 0], elR: [0.12, 0, 0], haL: [0, -0.5, 0], haR: [0, 0.5, 0], ftL: [-0.9, 0, 0], ftR: [-0.9, 0, 0] },
  floating: { ...water, hips: [1.42, 0, 0], spine: [0.05, 0, 0], neck: [-0.05, 0, 0], shL: [0.15, 0, -1.35], shR: [0.15, 0, 1.35], elL: [0.15, 0, 0], elR: [0.15, 0, 0], hpL: [0.08, 0, -0.18], hpR: [0.08, 0, 0.18], knL: [-0.15, 0, 0], knR: [-0.15, 0, 0], ftL: [-0.7, 0, 0], ftR: [-0.7, 0, 0] },
  climb: { ...water, g: 0.9, spine: [-0.12, 0, 0], head: [0.25, 0, 0], shL: [1.75, 0, -0.12], shR: [1.75, 0, 0.12], elL: [0.75, 0, 0], elR: [0.75, 0, 0], hpL: [0.75, 0, -0.08], hpR: [0.75, 0, 0.08], knL: [-1.0, 0, 0], knR: [-1.0, 0, 0] },
};

export const MOVES = {
  danceStep(b, A, H, F) { // step and touch
    const s = sin(PI * b), c = cos(2 * PI * b), l = UP(s) ** 2, r = UP(-s) ** 2; H(0.1 * s, -0.012 + 0.018 * c, 0, 0.08 * s, -0.07 * s); A('spine', 0, 0, 0.1 * s); A('chest', 0, 0.16 * s, 0.04 * s); A('head', -0.05 * c, 0, -0.06 * s);
    A('shL', 0.3 * s, 0, -0.1 * l); A('shR', -0.3 * s, 0, 0.1 * r); A('elL', 0.18 * c); A('elR', 0.18 * c); F(0, 0.11 * l, 0, 0.06 * sin(PI * l), -0.45 * l); F(1, -0.11 * r, 0, 0.06 * sin(PI * r), -0.45 * r);
  },
  danceUp(b, A, H, F) { // arms in the air
    const s = sin(PI * b), k = cos(PI * b), c = cos(2 * PI * b); H(0.075 * s, -0.015 + 0.015 * c, 0, 0.12 * k, -0.09 * s); A('spine', 0, 0, 0.13 * s); A('chest', 0, -0.1 * k, 0.05 * s); A('head', 0, 0, -0.12 * s);
    A('shL', 0, 0, 0.24 * s); A('shR', 0, 0, 0.24 * s); A('elL', 0.25 * c); A('elR', -0.25 * c); F(0, 0, 0, 0, -0.3 * UP(s)); F(1, 0, 0, 0, -0.3 * UP(-s));
  },
  danceFist(b, A, H, F) { // jumping with a fist in the air
    const c = cos(2 * PI * b), h = UP(-c); H(0, -0.03 + 0.05 * h, 0, 0, 0); A('spine', 0.04 * c); A('head', 0.13 * c); A('shR', -0.3 * c); A('elR', 0.55 * c); A('shL', 0.12 * c); F(0, 0, 0, 0.035 * h, -0.25 * h); F(1, 0, 0, 0.035 * h, -0.25 * h);
  },
  danceTwist(b, A, H, F) {
    const s = sin(PI * b), c = cos(2 * PI * b); H(0.03 * s, -0.025 * c - 0.02 * sin(PI * b / 8) ** 2, 0, 0.5 * s, 0); A('spine', 0, -0.45 * s, 0); A('chest', 0, -0.4 * s, 0); A('head', 0, 0.3 * s, 0); A('shL', 0.35 * s); A('shR', -0.35 * s); F(0, 0, 0.05 * s, 0, -0.22); F(1, 0, -0.05 * s, 0, -0.22);
  },
  danceSprinkler(b, A, H) { // the garden sprinkler, a classic of the profession
    const u = (b / 8 % 1 + 1) % 1, k = u < 0.75 ? Math.floor(u / 0.75 * 6) / 5 : 1 - (u - 0.75) / 0.25, e = u < 0.75 ? k - 0.2 * (1 - tanh(6 * (u / 0.75 * 6 % 1))) : k, y = 0.75 - 1.5 * e, c = cos(2 * PI * b); H(0, -0.02 + 0.02 * c, 0, y * 0.35, 0); A('spine', 0, y * 0.45, 0); A('chest', 0, y * 0.45, 0); A('head', -0.06 * c, y * 0.2, 0);
  },
  danceDisco(b, A, H, F) { // Saturday night
    const q = tanh(3.2 * sin(PI * b / 2 + 0.4)), c = cos(2 * PI * b); H(-0.09 * q, -0.015 + 0.015 * c, 0, -0.12 * q, 0.1 * q); A('spine', 0, -0.15 * q, -0.1 * q); A('chest', 0, -0.1 * q, 0); A('head', 0.1 * q, -0.25 * q, 0); A('shR', 0.85 * q, 0, 0.55 * q); A('elR', 0.1 - 0.1 * q); F(0, 0, 0, 0, -0.35 * UP(-q)); F(1, 0, 0, 0, -0.35 * UP(q));
  },
  danceGuitar(b, A, H) {
    const c = cos(2 * PI * b), s = sin(4 * PI * b); H(0, -0.03 + 0.03 * c, 0, 0, 0.03 * sin(PI * b / 2)); A('spine', 0.05 * c); A('neck', -0.14 * UP(c)); A('head', -0.22 * UP(c)); A('elR', 0.32 * s); A('shR', 0, 0.12 * s, 0); A('elL', 0.12 * sin(PI * b)); A('shL', 0.08 * sin(PI * b / 2));
  },
  sitDance(b, A) { const s = sin(PI * b), c = cos(2 * PI * b); A('spine', 0, 0, 0.13 * s); A('chest', 0, 0.12 * s, 0.05 * s); A('head', -0.06 * c, 0, -0.1 * s); A('shL', 0, 0, 0.26 * s); A('shR', 0, 0, 0.26 * s); A('elL', 0.2 * c); A('elR', 0.2 * c); },
  sitClap(b, A) { const c = cos(2 * PI * b), o = 0.5 - 0.5 * c; A('spine', 0, 0, 0.07 * sin(PI * b)); A('head', -0.08 * c); A('shL', 0, 0.42 * o - 0.1, -0.05 * o); A('shR', 0, -0.42 * o + 0.1, 0.05 * o); },
  sway(b, A) { const s = sin(PI * b), c = cos(2 * PI * b); A('spine', 0, 0, 0.06 * s); A('chest', 0, 0.05 * s, 0.03 * s); A('head', -0.07 * c, 0, -0.05 * s); }, // nodding along where they are

  // a long breath in, and all of it out again, with a shake of the head
  sigh(b, A, H, F, t) { const u = (t / 7.5) % 1, i = UP(sin(PI * (u / 0.22))) * (u < 0.22), o = u > 0.2 && u < 0.6 ? sin(PI * (u - 0.2) / 0.4) : 0; A('chest', 0.16 * i - 0.09 * o); A('spine', 0.06 * i - 0.05 * o); A('head', 0.16 * i - 0.12 * o, 0.16 * o * sin(t * 2.6), 0); A('shL', -0.05 * i, 0, -0.08 * i); A('shR', -0.05 * i, 0, 0.08 * i); },
  gloom(b, A, H, F, t) { const s = tanh(2.5 * sin(t * 0.45)), k = UP(sin(t * 0.9 + 1)) ** 6; H(0.05 * s, 0, 0, 0, -0.05 * s); A('spine', 0, 0, 0.05 * s); F(1, 0, 0.14 * k, 0.03 * k, -0.25 * k); }, // from one foot to the other, and a kick at nothing
  tipsy(b, A, H, F, t) { const x = sin(t * 0.83) + 0.5 * sin(t * 1.9), z = sin(t * 0.61 + 2); H(0.035 * x, 0, 0.05 * z, 0, -0.05 * x); A('spine', 0.05 * z, 0, -0.05 * x); A('chest', -0.05 * z, 0, -0.04 * x); A('head', 0.08 * sin(t * 0.7), 0, 0.1 * x); A('shL', 0.1 * z, 0, -0.08 * UP(x)); A('shR', -0.1 * z, 0, 0.08 * UP(-x)); },

  laugh(b, A, H, F, t) { const h = sin(t * 23) * (0.6 + 0.4 * sin(t * 3.1)); A('spine', 0.04 + 0.022 * h); A('chest', -0.06 + 0.035 * h); A('neck', 0.1); A('head', 0.16 + 0.05 * sin(t * 2.3)); A('shL', 0.03 * h); A('shR', 0.03 * h); },
  tell(b, A, H, F, t) { const k = 0.6 + 0.4 * sin(t * 1.7); A('elR', k * (0.45 + 0.35 * sin(t * 5.1))); A('shR', 0.22 * k, 0, 0.12 * sin(t * 3.7)); A('haR', 0, 0.4 * sin(t * 4.3), 0); A('elL', 0.2 * k * (1 + sin(t * 3.9))); A('head', 0.05 * sin(t * 5.6), 0.08 * sin(t * 1.9), 0.04 * sin(t * 2.7)); },

  bail(b, A, H, F, t) { const c = (t * 0.72) % 1, up = c < 0.35 ? 0 : c < 0.7 ? (c - 0.35) / 0.35 : 1 - (c - 0.7) / 0.3, k = up * up * (3 - 2 * up), dip = c < 0.35 ? sin(PI * c / 0.35) : 0, tw = c > 0.35 && c < 0.8 ? sin(PI * (c - 0.35) / 0.45) : 0; H(0, 0.1 * k - 0.1 * dip, 0, 0.15 * tw, 0); A('spine', 0.4 * k - 0.15 * dip, 0.1 * tw, 0); A('chest', 0.25 * k - 0.1 * dip, 0.15 * tw, 0); A('shR', 0.75 * k - 0.1 * dip); A('elR', 0.55 * k); A('shL', 0.6 * k); A('elL', 0.6 * k); A('head', -0.1 * k); },
  leap(b, A, H, F, t) { const s = sin(t * 11), c = cos(t * 11); A('shL', 0.5 * s, 0, 0.3 * c); A('shR', 0.5 * c, 0, -0.3 * s); A('hpL', 0.45 * s); A('hpR', -0.45 * s); },
  tread(b, A, H, F, t) { const s = sin(t * 3.4), c = cos(t * 3.4), k = sin(t * 5); A('shL', 0.12 * c, 0, 0.3 * s); A('shR', 0.12 * c, 0, -0.3 * s); A('haL', 0, 0.5 * c, 0); A('haR', 0, -0.5 * c, 0); A('hpL', 0.3 * k); A('hpR', -0.3 * k); A('knL', 0.4 * k); A('knR', -0.4 * k); },
  railWave(b, A, H, F, t) { const s = sin(t * 7.5); A('shL', 0, 0, 0.22 * s); A('elL', 0.12 * s); A('haL', 0, 0, 0.3 * s); A('chest', 0, 0, 0.03 * s); },
  swimWave(b, A, H, F, t) { const s = sin(t * 7), k = sin(t * 5); A('shR', 0, 0, 0.35 * s); A('elR', 0.2 * s); A('shL', 0, 0, 0.3 * sin(t * 3.4)); A('hpL', 0.3 * k); A('hpR', -0.3 * k); A('knL', 0.4 * k); A('knR', -0.4 * k); },
  splashing(b, A, H, F, t) { const s = sin(t * 9), k = sin(t * 5); A('shL', 0.5 * s); A('shR', 0.5 * s); A('spine', 0.06 * s); A('hpL', 0.3 * k); A('hpR', -0.3 * k); },
  crawl(b, A, H, F, t) {
    const w = t * 4.2, T2 = 2 * PI, a = o => { const x = ((o - w) % T2 + T2) % T2; return x; }, l = a(0), r = a(PI), k = sin(t * 13); H(0, 0, 0, 0.3 * sin(w), 0); A('shL', l); A('shR', r); A('elL', 0.25 + 1.0 * UP(-sin(l))); A('elR', 0.25 + 1.0 * UP(-sin(r))); A('chest', 0, 0.16 * sin(w), 0); A('head', 0, -0.35 * UP(sin(w / 2)) * abs(sin(w)), 0);
    A('hpL', 0.22 * k); A('hpR', -0.22 * k); A('knL', -0.12 - 0.12 * k); A('knR', -0.12 + 0.12 * k);
  },
  breast(b, A, H, F, t) { // glide, sweep out and down, hands together under the chin, kick
    const u = t * 0.62 % 1, s = (a, c) => { const v = Math.min(1, UP((u - a) / (c - a))); return v * v * (3 - 2 * v); }, out = s(0.3, 0.48) * (1 - s(0.52, 0.66)), pull = s(0.36, 0.62) * (1 - s(0.72, 0.98)), bend = s(0.46, 0.66) * (1 - s(0.72, 0.96)), knee = s(0.6, 0.82) * (1 - s(0.84, 0.95));
    for (const [n, e] of [['L', -1], ['R', 1]]) { A('sh' + n, -1.35 * pull, 0, e * 0.95 * out); A('el' + n, 1.5 * bend + 0.25 * out); A('ha' + n, 0.25 * out, e * -0.5 * out, 0); A('hp' + n, 0.85 * knee, 0, e * 0.55 * knee); A('kn' + n, -1.7 * knee); } A('chest', 0.18 * pull); A('head', 0.12 * pull);
  },
  floating(b, A, H, F, t) { const s = sin(t * 1.1); A('shL', 0, 0, 0.14 * s); A('shR', 0, 0, -0.14 * s); A('hpL', 0.06 * sin(t * 2.2)); A('hpR', -0.06 * sin(t * 2.2)); },
  climb(b, A, H, F, t) { const s = sin(t * 5.5); A('shL', 0.35 * s); A('elL', -0.4 * s); A('shR', -0.35 * s); A('elR', 0.4 * s); A('hpL', -0.55 * s); A('knL', 0.6 * s); A('hpR', 0.55 * s); A('knR', -0.6 * s); },
};
export const DANCES = Object.keys(MOVES).filter(k => k.startsWith('dance'));
