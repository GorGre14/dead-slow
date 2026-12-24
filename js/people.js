// The crew: how they move. What they look like comes from a body: js/human.js (realistic) or the simple stand-in at the end of this file.
//
// PERSON, the interface everything else uses (company.js, the boats' steerHand):
//   new Person(look, Body?)          look: an entry of CREW. Body: class with { j, dim, group, grip, settle(dt) }, such as Human; without it the stand-in is used
//   g                                Object3D to add to the boat's `body` group. Its origin is the point between the hip joints
//   place([x, y, z, facing, pose, drop])   be there at once. x, y, z: the deck between the feet, or the seat under them; facing: clockwise from the bow;
//                                    drop: for a seat, how far below it the feet rest (0 = on the same deck, null = legs hang)
//   walk(points, spot)               go through [x, y, z, duck?] points and end on that spot; `moving` tells when they are done
//   pose = 'name'                    one of POSES, taken up smoothly; hurry = true walks faster
//   gaze = [x, y, z] | null          what to look at;  talk(seconds) moves the mouth;  smile = 0 .. 1
//   lean, pitch                      radians the body should turn about the boat's z (aft) and x (starboard) axes to stay upright
//   beat                             beats of the music so far, for the dances;  twirl()  once round on the spot
//   say, laugh                       seconds of talking and laughing left;  still = true keeps the hands quiet while talking
//   blue, tipsy                      sighs now and then;  0 .. 1, how unsteady the drinks have made them. smile may be negative
//   free, spin                       off the deck (jumping, swimming): pos is then the hips, and spin tips the whole body over backwards
//   drive = { step, v, face, duck } | null   somebody else moves pos (pov.js): metres walked this frame, speed, facing, 0 .. 1 bent down
//   gripTo = { L, R }                fingers around something held, or null for what the pose wants
//   update(dt, t)                    once per frame, and after it
//   reach('L' | 'R', Vector3, w)     puts a hand on a point in the boat's coordinates
//   hold('L' | 'R', prop, P, Q, w, dt, pole?)   takes a prop from held() in that hand, fingers around it, and brings it to position P and turn Q in the world
//   hand('L' | 'R', out?)            world position of the grip;  grip.L / grip.R: fingers, 0 open .. 1 fist
//   dim                              { hipY, upperArm, foreArm, thigh, shin, foot, hand, shoulder, hip, height, eye, head } in metres
//
// JOINTS. Metres, radians. The figure faces -z, its own left is -x, y is up. Standing straight, arms and legs hang along -y, palms to the thighs, thumbs forward.
// Every joint's axes are then parallel to the figure's. Angles are [x, y, z], Euler order XYZ, relative to the parent:
//   +x swings a limb forward (elbows bend with +x, knees with -x) and tips the hips, spine or head backwards;  +y turns to the left;  +z tips the top to the left, so
//   an arm lifts sideways with -z on the left and +z on the right.  Hand: x bends in the elbow's plane, y twists the forearm, z closes towards the palm (left +, right -)
//   hips > spine > chest > neck > head > jaw;  chest > clL > shL > elL > haL;  hips > hpL > knL > ftL > toL;  the same with R
// Legs are not posed by angles: a pose says where the feet stand and how high the hips are, and the leg is solved for the body's own size. So soles stay on the deck.
import * as THREE from 'three';
import { Builder, std, mats } from './kit.js';
import { MOVES, POSED_MOVES } from './moves.js';
import { gripOf } from './grips.js';

const RIG = { // the stand-in, for 1.78 m
  hips: [null, 0, 0, 0], spine: ['hips', 0, 0.1, 0], chest: ['spine', 0, 0.2, 0], neck: ['chest', 0, 0.245, 0.002], head: ['neck', 0, 0.085, -0.012], jaw: ['head', 0, 0.05, -0.03],
  clL: ['chest', -0.03, 0.185, 0], shL: ['clL', -0.155, 0, 0], elL: ['shL', 0, -0.28, 0], haL: ['elL', 0, -0.255, 0], clR: ['chest', 0.03, 0.185, 0], shR: ['clR', 0.155, 0, 0], elR: ['shR', 0, -0.28, 0], haR: ['elR', 0, -0.255, 0],
  hpL: ['hips', -0.09, -0.02, 0], knL: ['hpL', 0, -0.43, 0], ftL: ['knL', 0, -0.385, 0], toL: ['ftL', 0, -0.045, -0.12], hpR: ['hips', 0.09, -0.02, 0], knR: ['hpR', 0, -0.43, 0], ftR: ['knR', 0, -0.385, 0], toR: ['ftR', 0, -0.045, -0.12],
};
const LEGS = ['hpL', 'hpR', 'knL', 'knR'], POSED = ['spine', 'chest', 'neck', 'head', 'shL', 'elL', 'haL', 'shR', 'elR', 'haR'];

// Poses. Angles for the upper body, and legs: [hip height, half stance, left foot forward, right foot forward, left foot pitch, right foot pitch, toes out].
// Hip height is a fraction of standing, or metres above the seat for s (sits) and l (lies). Feet in metres for 1.78 m. Without legs, hp / kn / ft angles are used. g: grip
const PROPPED = { l: 1, y: 0.11, hips: [1.32, 0, 0], spine: [-0.22, 0, 0], chest: [-0.2, 0, 0], neck: [-0.15, 0, 0], head: [-0.3, 0, 0], hpL: [0.2, 0, 0.1], hpR: [0.31, 0, -0.17], knL: [-0.05, 0, 0], knR: [-0.12, 0, 0], ftL: [-0.45, 0.15, 0], ftR: [-0.4, -0.15, 0] };
const P = {
  stand: { g: 0.2, legs: [0.992, 0.1, 0.03, -0.02], shL: [0.02, 0, -0.1], shR: [0.02, 0, 0.1], elL: [0.24, 0, 0], elR: [0.24, 0, 0], haL: [0, -0.35, 0.08], haR: [0, 0.35, -0.08] },
  ready: { g: 0.45, legs: [0.93, 0.17, 0.12, -0.12], spine: [-0.08, 0, 0], chest: [-0.05, 0, 0], head: [0.1, 0, 0], shL: [0.3, 0, -0.18], shR: [0.3, 0, 0.18], elL: [0.95, 0, 0], elR: [0.95, 0, 0], haL: [0, -0.5, 0.1], haR: [0, 0.5, -0.1] },
  hip: { g: 0.35, legs: [0.985, 0.11, 0.0, 0.1], chest: [0, 0.06, 0], shL: [0.02, 0, -0.1], elL: [0.24, 0, 0], haL: [0, -0.35, 0.08], shR: [-0.55, 0.35, 0.62], elR: [1.5, 0, 0], haR: [0, 0.6, -0.5] },
  sit: { s: 1, g: 0.25, legs: [0.11, 0.13, 0.42, 0.46], spine: [0.04, 0, 0], chest: [-0.12, 0, 0], shL: [0.55, 0, -0.1], shR: [0.55, 0, 0.1], elL: [0.85, 0, 0], elR: [0.8, 0, 0], haL: [0, -1.0, 0.15], haR: [0, 1.0, -0.15] },
  kneesUp: { s: 1, g: 0.55, legs: [0.11, 0.1, 0.44, 0.42], spine: [-0.1, 0, 0], chest: [-0.28, 0, 0], neck: [0.12, 0, 0], head: [0.12, 0, 0], shL: [0.98, 0, -0.04], shR: [0.98, 0, 0.04], elL: [0.55, 0, 0], elR: [0.55, 0, 0], haL: [0, -0.5, 0.3], haR: [0, 0.5, -0.3] },
  lounge: { s: 1, g: 0.05, legs: [0.11, 0.12, 0.46, 0.72], spine: [0.22, 0, 0], chest: [0.1, 0, 0], head: [-0.22, 0, 0], shL: [-0.72, 0, -0.26], shR: [-0.72, 0, 0.26], elL: [0.08, 0, 0], elR: [0.08, 0, 0], haL: [-1.15, 0, 0], haR: [-1.15, 0, 0] },
  rail: { s: 1, g: 0.35, spine: [0.02, 0, 0], chest: [-0.14, 0, 0], hpL: [1.42, 0, -0.1], hpR: [1.42, 0, 0.14], knL: [-1.25, 0, 0], knR: [-1.08, 0, 0], ftL: [-0.35, 0, 0], ftR: [-0.3, 0, 0], shL: [0.35, 0, -0.16], shR: [0.35, 0, 0.16], elL: [0.9, 0, 0], elR: [0.9, 0, 0], haL: [0, -1.1, 0.1], haR: [0, 1.1, -0.1] },
  hike: { s: 1, g: 0.9, spine: [-0.22, 0, 0], chest: [-0.3, 0, 0], head: [0.32, 0, 0], hpL: [1.5, 0, -0.08], hpR: [1.5, 0, 0.08], knL: [-1.2, 0, 0], knR: [-1.2, 0, 0], ftL: [-0.3, 0, 0], ftR: [-0.3, 0, 0], shL: [1.25, 0, -0.2], shR: [1.25, 0, 0.2], elL: [0.4, 0, 0], elR: [0.4, 0, 0], haL: [0, -1.2, 0.1], haR: [0, 1.2, -0.1] },
  tillerL: { s: 1, g: 0.85, legs: [0.11, 0.15, 0.42, 0.46], spine: [0.0, 0.1, 0], chest: [-0.08, 0, 0], shL: [0.5, 0, -0.8], elL: [0.5, 0, 0], haL: [0, -0.5, 0], shR: [0.55, 0, 0.12], elR: [0.8, 0, 0], haR: [0, 1.0, -0.15] },
  tillerR: { s: 1, g: 0.85, legs: [0.11, 0.15, 0.46, 0.42], spine: [0.0, -0.1, 0], chest: [-0.08, 0, 0], shR: [0.5, 0, 0.8], elR: [0.5, 0, 0], haR: [0, 0.5, 0], shL: [0.55, 0, -0.12], elL: [0.8, 0, 0], haL: [0, -1.0, 0.15] },
  sheet: { s: 1, g: 0.95, legs: [0.11, 0.15, 0.4, 0.5], spine: [-0.04, 0, 0], chest: [-0.16, 0, 0], head: [0.2, 0, 0], shL: [0.75, 0, -0.1], shR: [0.55, 0, 0.12], elL: [0.8, 0, 0], elR: [1.25, 0, 0], haL: [0, -1.2, 0], haR: [0, 1.2, 0] },
  drink: { s: 1, g: 0.6, legs: [0.11, 0.15, 0.42, 0.5], spine: [0.08, 0, 0], chest: [0.0, 0, 0], head: [0.12, 0, 0], shL: [0.4, 0, -0.3], elL: [0.6, 0, 0], haL: [0, -1.0, 0.15], shR: [0.75, 0, 0.3], elR: [1.95, 0, 0], haR: [0.0, -0.35, -0.1] },
  wheel: { g: 0.85, legs: [0.975, 0.17, 0.06, -0.04], spine: [-0.04, 0, 0], shL: [0.8, 0, -0.2], shR: [0.8, 0, 0.2], elL: [0.8, 0, 0], elR: [0.8, 0, 0], haL: [0, -0.4, 0], haR: [0, 0.4, 0] },
  flex: { g: 1, legs: [0.985, 0.17, 0, 0, 0, 0, 0.35], chest: [0.1, 0.1, 0], head: [0, 0.45, 0], shR: [1.57, 0.12, 1.57], elR: [1.9, 0, 0], shL: [1.57, -0.12, -1.57], elL: [1.9, 0, 0], haL: [0.1, -0.2, 0.25], haR: [0.1, 0.2, -0.25] },
  cheer: { g: 0.95, legs: [0.985, 0.13, 0, 0], head: [0.14, 0, 0], chest: [0.08, 0, 0], shL: [2.75, 0, -0.25], shR: [2.75, 0, 0.25], elL: [0.4, 0, 0], elR: [0.4, 0, 0] },
  crouch: { g: 0.4, legs: [0.47, 0.15, 0.24, -0.16, 0, -0.75], spine: [-0.28, 0, 0], chest: [-0.24, 0, 0], neck: [0.15, 0, 0], head: [0.25, 0, 0], shL: [0.95, 0, -0.1], shR: [0.95, 0, 0.1], elL: [0.55, 0, 0], elR: [0.55, 0, 0], haL: [0, -0.8, 0.1], haR: [0, 0.8, -0.1] },
  fend: { legs: [0.52, 0.2, 0.26, -0.2, 0, -0.65], z: -0.06, spine: [-0.42, 0, 0], chest: [-0.3, 0, 0], neck: [0.2, 0, 0], head: [0.28, 0, 0], shL: [1.4, 0, -0.14], shR: [1.4, 0, 0.14], elL: [0.22, 0, 0], elR: [0.22, 0, 0], haL: [0.75, -0.9, 0], haR: [0.75, 0.9, 0] },
  haul: { g: 1, legs: [0.93, 0.14, 0.28, -0.24, 0, -0.25], z: 0.08, spine: [0.0, 0, 0], chest: [-0.08, 0, 0], shL: [1.05, 0, -0.08], shR: [0.7, 0, 0.08], elL: [0.65, 0, 0], elR: [1.35, 0, 0], haL: [0, -1.2, 0], haR: [0, 1.2, 0] },
  halyard: { g: 1, legs: [0.965, 0.13, 0.12, -0.14], spine: [0.02, 0, 0], neck: [0.15, 0, 0], head: [0.2, 0, 0], shL: [2.15, 0, -0.06], shR: [1.5, 0, 0.06], elL: [0.55, 0, 0], elR: [1.0, 0, 0] },
  throwA: { g: 0.85, legs: [0.95, 0.15, 0.2, -0.24, 0, -0.1], z: 0.08, spine: [0.04, -0.3, 0], chest: [0.04, -0.3, 0], shR: [-0.75, 0, 0.45], elR: [0.45, 0, 0], shL: [0.9, 0, -0.1], elL: [0.4, 0, 0], haR: [0, 0.8, 0] },
  throwB: { g: 0, legs: [0.94, 0.15, 0.3, -0.26, 0, -0.5], z: -0.08, spine: [-0.12, 0.2, 0], chest: [-0.12, 0.2, 0], shR: [1.8, 0, 0.1], elR: [0.18, 0, 0], shL: [-0.2, 0, -0.3], elL: [0.5, 0, 0], haR: [0.2, 1.2, 0.2] },
  brace: { g: 0.95, legs: [0.86, 0.26, 0.06, -0.06], spine: [-0.18, 0, 0], chest: [-0.16, 0, 0], head: [0.25, 0, 0], shL: [0.75, 0, -0.5], shR: [0.75, 0, 0.5], elL: [0.7, 0, 0], elR: [0.7, 0, 0], haL: [0, -1, 0], haR: [0, 1, 0] },
  stoop: { g: 0.4, legs: [0.84, 0.15, 0.12, -0.1], spine: [-0.3, 0, 0], chest: [-0.2, 0, 0], neck: [0.15, 0, 0], head: [0.25, 0, 0], shL: [0.45, 0, -0.2], shR: [0.45, 0, 0.2], elL: [0.7, 0, 0], elR: [0.7, 0, 0], haL: [0, -0.5, 0.1], haR: [0, 0.5, -0.1] },
  cling: { g: 1, legs: [0.4, 0.2, 0.12, -0.3, -0.1, -0.85], spine: [-0.5, 0, 0], chest: [-0.3, 0, 0], neck: [0.25, 0, 0], head: [0.4, 0, 0], shL: [1.7, 0, -0.15], shR: [1.7, 0, 0.15], elL: [0.35, 0, 0], elR: [0.35, 0, 0] },
  point: { g: 0.2, legs: [0.985, 0.12, 0.08, -0.05], chest: [0, 0.12, 0], shR: [1.45, 0, 0.12], elR: [0.1, 0, 0], haR: [0, 1.2, 0], shL: [0.02, 0, -0.14], elL: [0.35, 0, 0], haL: [0, -0.35, 0.08] },
  mast: { g: 0.6, legs: [0.985, 0.1, 0.0, 0.14, 0, -0.1], spine: [0.0, 0, 0.03], shR: [0.75, 0, 0.85], elR: [0.7, 0, 0], haR: [0, 0.3, 0], shL: [0.02, 0, -0.1], elL: [0.3, 0, 0], haL: [0, -0.35, 0.08] },
  prone: { l: 1, y: 0.105, g: 0.12, hips: [-1.5, 0, 0], spine: [0.12, 0, 0], chest: [0.34, 0, 0], neck: [0.2, 0, 0], head: [0.35, 0, 0], shL: [1.62, 0, -0.18], shR: [1.62, 0, 0.18], elL: [1.45, 0, 0], elR: [1.45, 0, 0], haL: [0, -1.4, 0.1], haR: [0, 1.4, -0.1], hpL: [-0.08, 0, -0.08], hpR: [-0.08, 0, 0.08], knL: [-0.05, 0, 0], knR: [-0.9, 0, 0], ftL: [-1.05, 0, 0], ftR: [-0.8, 0, 0] },
  flat: { l: 1, y: 0.105, g: 0.12, hips: [-1.55, 0, 0], spine: [0.02, 0, 0], neck: [0.05, 0.5, 0], head: [0.05, 0.75, 0], shL: [1.62, -0.5, -1.57], shR: [1.62, 0.5, 1.57], elL: [2.15, 0, 0], elR: [2.15, 0, 0], haL: [0, -0.2, 0], haR: [0, 0.2, 0], hpL: [-0.02, 0, -0.09], hpR: [-0.02, 0, 0.09], knL: [-0.04, 0, 0], knR: [-0.04, 0, 0], ftL: [-1.1, 0.2, 0], ftR: [-1.1, -0.2, 0] },
  supine: { l: 1, y: 0.115, g: 0.12, hips: [1.55, 0, 0], neck: [-0.1, 0, 0], head: [-0.15, 0, 0], shL: [2.6, 0, -0.55], elL: [1.9, 0, 0], shR: [0.02, 0, 0.35], elR: [0.25, 0, 0], haR: [0, 1.2, 0], hpL: [0.98, 0, -0.06], hpR: [0.02, 0, 0.1], knL: [-1.72, 0, 0], knR: [-0.05, 0, 0], ftL: [-0.75, 0, 0], ftR: [-0.65, 0, 0] },
  // on the back against a cushion, ankles crossed, elbows on the deck and something good in each hand; `bask` is the same with empty hands
  recline: { ...PROPPED, g: 0.45, shL: [-0.25, 0, -0.6], shR: [-0.25, 0, 0.6], elL: [1.75, 0, 0], elR: [1.75, 0, 0], haL: [0, -0.4, 0], haR: [0, 0.4, 0] },
  bask: { ...PROPPED, g: 0.12, shL: [-0.1, 0, -0.42], shR: [-0.3, 0, 0.55], elL: [1.0, 0, 0.55], elR: [0.3, 0, 0], haL: [0, 0.5, 0], haR: [0, 1.2, 0] },
};
Object.assign(P, POSED_MOVES);
export const POSES = Object.keys(P);
const clamp = (v, a, b) => v < a ? a : v > b ? b : v, S = (a, b, v) => { v = clamp((v - a) / (b - a), 0, 1); return v * v * (3 - 2 * v); }, wrap = a => { a %= 2 * Math.PI; return a > Math.PI ? a - 2 * Math.PI : a < -Math.PI ? a + 2 * Math.PI : a; }, V3 = (x, y, z) => new THREE.Vector3(x, y, z), QN = () => new THREE.Quaternion();
const TELL = new Set(['stand', 'hip', 'sit', 'lounge', 'rail', 'mast', 'drink', 'kneesUp', 'ready', 'mope', 'chin', 'railMope', 'gloom']); // poses with hands to spare
const ZERO = [0, 0, 0], A1 = V3(), A2 = V3(), A3 = V3(), M1 = new THREE.Matrix4(), E1 = new THREE.Euler(), Q1 = QN(), Q2 = QN(), Q3 = QN(), QL = QN(), QH = QN(), XX = V3(1, 0, 0), YY = V3(0, 1, 0), ZZ = V3(0, 0, 1);

export class Person {
  constructor(look, Body = null) {
    this.o = look; const b = this.body = Body ? new Body(look.id) : new Standin(look); this.j = b.j; this.dim = b.dim; this.grip = b.grip; this.K = b.dim.height / 1.78; this.g = new THREE.Group(); this.g.add(b.group); this.cur = {}; for (const n of POSED) this.cur[n] = [0, 0, 0];
    this.pose = 'stand'; this.pos = V3(); this.t = Math.random() * 9; this.path = []; this.face = this.wantFace = this.cyc = this.pace = this.duck = this.lean = this.pitch = this.yaw = this.nod = this.via = this.gait = this.say = this.smile = this.act = 0; this.gaze = null; this.hurry = false; this.work = 1; this.hipY = b.dim.hipY; this.hx = [0, 0, 0]; this.off = 0; this.ik = 1; this.feet = [0, 1].map(i => ({ x: (i ? 1 : -1) * 0.1, f: 0, p: 0, y: 0, o: 0.12 })); this.fk = [0, 1].map(() => [QN(), QN(), QN()]);
    this.beat = this.laugh = this.spin = this.tw = 0; this.tipsy = 0; this.blue = this.free = this.still = false; this.drive = null; this.gripTo = { L: null, R: null }; this.mw = {}; this.mo = Object.fromEntries([...POSED, ...LEGS].map(n => [n, [0, 0, 0]])); this.mh = [0, 0, 0, 0, 0]; this.mf = [[0, 0, 0, 0], [0, 0, 0, 0]];
    this.wear(look);
  }
  // things to wear or hold hang on the joints, so they fit either body
  wear(o) {
    const d = this.dim, e = [d.eye[0] - d.head[0], d.eye[1] - d.head[1], d.eye[2] - d.head[2]], ex = Math.abs(e[0]); if (o.shades && !this.body.shades) {
      const B = new Builder(), r = o.shades === 'round', w = r ? 0.0225 : 0.0285, h = r ? 0.0225 : 0.019, pw = r ? 2 : 3, y0 = e[1] - 0.001, z0 = e[2] - 0.0235, q = (s, a, k, dz = 0) => { const c = Math.cos(a), n = Math.sin(a), m = Math.pow(Math.pow(Math.abs(c), pw) + Math.pow(Math.abs(n), pw), -1 / pw) * k, x = m * c * w; return [s * (ex + 0.0015 + x), y0 + m * n * h * (r ? 1 : n > 0 ? 0.92 : 1.08), z0 + dz + 3.2 * (x + 0.022) ** 2]; };
      for (const s of [-1, 1]) { const rows = [0.02, 0.55, 1].map(k => { const v = []; for (let i = 0; i <= 20; i++) v.push(q(s, i / 20 * Math.PI * 2, k, -0.0022 * (1 - k * k))); return v; }); B.sheet('gloss', o.lens || '#0c0d10', rows, [0, y0, 0.05]); const rim = []; for (let i = 0; i < 20; i++) rim.push(q(s, i / 20 * Math.PI * 2, 1.03)); B.tube('gloss', o.rim || '#131417', rim, r ? 0.0019 : 0.0026, 24, 5, true); const a = q(s, r ? 0.15 : 0.35, 1.04); B.tube('gloss', o.rim || '#131417', [a, [s * (ex + 0.0425), a[1], a[2] + 0.02], [s * (ex + 0.0455), a[1] - 0.002, z0 + 0.075], [s * (ex + 0.044), a[1] - 0.018, z0 + 0.112]], 0.0019, 10, 4); }
      B.tube('gloss', o.rim || '#131417', [q(-1, Math.PI, 1.02), [0, y0 + 0.006, z0 - 0.001], q(1, Math.PI, 1.02)], 0.0019, 8, 5); this.shades = B.mesh(); this.j.head.add(this.shades); }
  }

  place(sp) { this.spot = sp; this.path = []; this.leg = null; this.pos.set(sp[0], sp[1], sp[2]); this.face = this.wantFace = -sp[3]; if (sp[4]) this.pose = this.was = sp[4]; this.via = 0; this.snap = true; }
  go(sp) { if (this.spot !== sp) this.walk([], sp); }
  walk(pts, sp) { this.path = [...pts, sp]; this.spot = sp; this.leg = null; }
  get moving() { return this.path.length > 0; }
  talk(s = 1.5) { this.say = s; }
  twirl() { if (!this.tw) this.tw = 1e-3; }
  // the hips leave the deck and become the point that is steered, or the feet come back onto it
  loose(v) { if (v === this.free) return; this.free = v; if (v) { this.path = []; this.spot = null; this.pos.y += this.hipY; this.hipY = 0; this.off = 0; this.via = 0; } else { this.hipY = this.dim.hipY * 0.8; this.pos.y -= this.hipY; this.spin = 0; this.up = 1; } }

  // dances, laughter and swimming strokes, faded in and out, summed into mo (joints), mh (hips) and mf (feet)
  motion(dt, name, q, snap) {
    const { mw, mo, mh, mf } = this; for (const n in mo) mo[n].fill(0); mh.fill(0); mf[0].fill(0); mf[1].fill(0); this.laugh = Math.max(0, this.laugh - dt); const on = { [name]: 1, laugh: this.laugh > 0, tell: this.say > 0 && !this.still && TELL.has(name), sway: this.nods && TELL.has(name), sigh: this.blue && !!name && !this.free, tipsy: name && !this.free ? this.tipsy : 0 }; for (const k in on) if (on[k] && MOVES[k]) mw[k] ??= 0;
    for (const k in mw) { const w = mw[k] = mw[k] + (+(on[k] || 0) - mw[k]) * (snap ? 1 : 1 - Math.exp(-dt * (this.free ? 9 : 5))); if (w < 0.005 && !on[k]) { delete mw[k]; continue; }
      MOVES[k](this.beat, (n, x, y = 0, z = 0) => { const a = mo[n]; a[0] += x * w; a[1] += y * w; a[2] += z * w; }, (...v) => { for (let i = 0; i < 5; i++) mh[i] += v[i] * w; }, (i, ...v) => { for (let c = 0; c < 4; c++) mf[i][c] += v[c] * w; }, q); }
    if (this.tw) { this.tw = Math.min(1, this.tw + dt / 1.5); if (this.tw >= 1) this.tw = 0; }
  }

  // Two-bone reach. w blends with the pose; pole: where the elbow should point, in the chest's axes
  reach(side, target, w = 1, pole = null) {
    const a = this.j['sh' + side], f = this.j['el' + side], c = a.parent, e = side === 'L' ? -1 : 1, U = this.dim.upperArm, F = this.dim.foreArm + this.dim.hand * 0.85; this.g.updateWorldMatrix(true, false); this.j.hips.updateWorldMatrix(true, true); const d = c.worldToLocal(this.g.parent.localToWorld(A1.copy(target))).sub(a.position), D = clamp(d.length(), 0.16, U + F - 0.006); d.normalize();
    const ca = (U * U + D * D - F * F) / (2 * U * D), sa = Math.sqrt(Math.max(0, 1 - ca * ca)), p = A2.set(...(pole || [e * 0.55, -1, 0.45])); p.addScaledVector(d, -p.dot(d)).normalize(); const E = A3.copy(d).multiplyScalar(ca).addScaledVector(p, sa), Y = E.clone().negate(), Z = d.clone().multiplyScalar(D).addScaledVector(E, -U); Z.addScaledVector(E, -Z.dot(E)).normalize().negate(); M1.makeBasis(V3().crossVectors(Y, Z), Y, Z); a.quaternion.slerp(Q1.setFromRotationMatrix(M1), w);
    f.quaternion.slerp(Q1.setFromAxisAngle(XX, Math.PI - Math.acos(clamp((U * U + F * F - D * D) / (2 * U * F), -1, 1))), w); const h = this.j['ha' + side].rotation; h.x *= 1 - w; h.z *= 1 - w;
  }
  // The arm for a wrist at d, in the axes of the collarbone: [upper arm, elbow bend]
  arm(side, d, pole) {
    const U = this.dim.upperArm, F = this.dim.foreArm, D = clamp(d.length(), 0.14, U + F - 0.004), u = d.clone().normalize(), ca = clamp((U * U + D * D - F * F) / (2 * U * D), -1, 1), p = V3(...pole); p.addScaledVector(u, -p.dot(u)).normalize(); const E = u.clone().multiplyScalar(ca).addScaledVector(p, Math.sqrt(1 - ca * ca)), Y = E.clone().negate(), Z = u.multiplyScalar(D).addScaledVector(E, -U); Z.addScaledVector(E, -Z.dot(E)).normalize().negate(); M1.makeBasis(V3().crossVectors(Y, Z), Y, Z);
    return [QN().setFromRotationMatrix(M1), QN().setFromAxisAngle(XX, Math.PI - Math.acos(clamp((U * U + F * F - D * D) / (2 * U * F), -1, 1)))];
  }
  hold(side, prop, P, Q, w = 1, dt = 1 / 60, pole = null) {
    const j = this.j, G = gripOf(this.body, side, prop), h = j['ha' + side], a = j['sh' + side], f = j['el' + side], e = side === 'L' ? -1 : 1, st = (this.hs ||= {})[side] ||= {}, po = pole || [e * 0.55, -1, 0.3]; if (prop.parent !== h) { h.add(prop); st.phi = undefined; } if (this.body.holds) this.body.holds[side] = { fingers: G.fingers, w };
    const gi = G.q.clone().invert(), W = QN(), C = QN(), spin = QN(), hq = QN(), at = V3(), sh = V3(), solve = phi => { // the prop may turn about its own length: phi is where the wrist is
      hq.copy(Q).multiply(spin.setFromAxisAngle(YY, phi)).multiply(gi); at.copy(P).sub(V3().copy(G.p).applyQuaternion(hq)).sub(sh).applyQuaternion(C); const [u, b] = this.arm(side, at, po), want = QN().copy(C).multiply(hq), rel = u.clone().multiply(b).invert().multiply(want); return { u, b, rel }; };
    for (let k = 0; k < 2; k++) { // twice, because the collarbone follows the arm
      a.getWorldPosition(sh); a.parent.getWorldQuaternion(W); C.copy(W).invert();
      if (!k) { if (st.phi === undefined || (st.n = (st.n || 0) + 1) % 8 === 0) { let best = 1e9, to = 0; for (let i = 0; i < 16; i++) { const phi = i / 8 * Math.PI, { rel: r } = solve(phi), bend = 2 * Math.acos(clamp(Math.hypot(r.y, r.w), 0, 1)), tw = wrap(2 * Math.atan2(r.y, r.w)), c = bend * bend + 0.35 * Math.max(0, Math.abs(tw) - 0.8) ** 2 + (st.phi === undefined ? 0 : 0.06 * Math.abs(wrap(phi - st.phi))); if (c < best) { best = c; to = phi; } } st.to = to; st.phi ??= to; } st.phi = wrap(st.phi + clamp(wrap(st.to - st.phi), -1.2, 1.2) * Math.min(1, dt * 6)); }
      const s = solve(st.phi); if (!k) { st.a0 = a.quaternion.clone(); st.f0 = f.quaternion.clone(); st.h0 = h.quaternion.clone(); } a.quaternion.copy(st.a0).slerp(s.u, w); f.quaternion.copy(st.f0).slerp(s.b, w); h.quaternion.copy(st.h0).slerp(s.rel, w); this.body.settle(0); a.parent.updateWorldMatrix(false, true);
    }
    prop.position.copy(G.p); prop.quaternion.copy(G.q).multiply(spin.setFromAxisAngle(YY, -st.phi)); prop.updateWorldMatrix(true, true);
  }
  hand(side, out = V3()) { const h = this.j['ha' + side]; h.updateWorldMatrix(true, false); return h.localToWorld(out.set(side === 'L' ? 0.02 : -0.02, -this.dim.hand * 0.85, -0.01)); }

  update(dt, t) {
    if (this.body.holds) this.body.holds.L = this.body.holds.R = null; this.t += dt; const j = this.j, D = this.dim, K = this.K, want = this.path.length ? 'stand' : P[this.pose] ? this.pose : 'stand', q = this.t, snap = this.snap; this.snap = false;
    if (this.was !== want) { const a = P[this.was] || P.stand, b = P[want]; if (!snap && !this.free && ((a.l || 0) !== (b.l || 0) || (a.s && !b.s))) this.via = b.l || a.l ? 0.8 : 0.35; this.was = want; } if (this.via > 0) this.via -= dt; // lying down and getting up go through a crouch
    // walking: speed eases in and out, the feet turn over with the distance covered
    const T = this.path[0], go = T ? null : this.drive; let step = 0; if (go) { this.pace = go.v; this.wantFace = go.face; step = go.step; } else if (T && this.via <= 0) {
      const dx = T[0] - this.pos.x, dz = T[2] - this.pos.z, d = Math.hypot(dx, dz), top = (this.hurry ? this.fast || 1.75 : 1.05) * (1 - 0.35 * this.duck), v = this.path.length === 1 ? Math.min(top, 0.3 + d * 2.2) : top; this.pace += (v - this.pace) * Math.min(1, dt * 5); if (d > 0.05) this.wantFace = Math.atan2(-dx, -dz); step = Math.min(d, this.pace * dt * (Math.abs(wrap(this.wantFace - this.face)) > 1.1 ? 0.25 : 1)); if (!this.leg) this.leg = [Math.max(d, 1e-3), this.pos.y];
      if (d > 1e-4) { this.pos.x += dx / d * step; this.pos.z += dz / d * step; } const u = 1 - (d - step) / Math.max(this.leg[0], d, 1e-3); this.pos.y = this.leg[1] + (T[1] - this.leg[1]) * S(0.15, 0.85, u); if (d - step < 0.02) { this.pos.set(T[0], T[1], T[2]); this.path.shift(); this.leg = null; }
    } else { this.pace *= Math.max(0, 1 - dt * 6); if (!T && this.spot) this.wantFace = -this.spot[3]; }
    const stride = (0.75 + 0.5 * Math.min(this.pace, 1.6)) * K * (1 - 0.25 * this.duck); this.cyc = (this.cyc + step / stride + 1) % 1; this.duck += ((T && (T[3] === true || this.stoop) ? 1 : go ? go.duck : 0) - this.duck) * Math.min(1, dt * 5); this.gait += (((T || go) && this.via <= 0 ? clamp(this.pace / 0.6, 0, 1) : 0) - this.gait) * Math.min(1, dt * 9); this.face += wrap(this.wantFace - this.face) * (snap ? 1 : Math.min(1, dt * (T || go && go.v > 0.2 ? 9 : 5)));
    const name = this.via > 0 ? 'crouch' : want, B = P[name], low = !!(B.s || B.l), W = this.gait, k = this.duck, r = snap ? 1 : 1 - Math.exp(-dt * (this.free ? 10 : low || this.via > 0 ? 5.5 : 8.5)), flat = B.l && !B.up, drop = B.s && this.spot ? this.spot[5] ?? (B.legs && !T ? 0 : null) : 0;
    // the eyes: neck first, then the chest, then the waist
    let yaw = 0, nod = 0; if (this.gaze) { const dx = this.gaze[0] - this.pos.x, dy = this.gaze[1] - this.pos.y - this.hipY - D.eye[1], dz = this.gaze[2] - this.pos.z; yaw = wrap(Math.atan2(-dx, -dz) - this.face); if (Math.abs(yaw) > 2.5) yaw = this.yaw < 0 ? -2.2 : 2.2; yaw = flat ? 0 : clamp(yaw, -2, 2); nod = flat ? 0 : clamp(Math.atan2(dy, Math.hypot(dx, dz)), -0.5, 0.35); } else if (!T && name !== 'flat' && !(this.free && flat)) yaw = Math.sin(q * 0.37 + K * 90) * 0.35 + Math.sin(q * 0.13 + K * 40) * 0.3; const lr = snap ? 1 : 1 - Math.exp(-dt * 3.4); this.yaw += (yaw - this.yaw) * lr; this.nod += (nod - this.nod) * lr; const rest = lim => Math.sign(this.yaw) * Math.max(0, Math.abs(this.yaw) - lim);
    // staying upright on a heeled deck, split into the person's own axes
    const c0 = Math.cos(this.face), s0 = Math.sin(this.face), Lz = this.lean * c0 + this.pitch * s0, Lx = -this.lean * s0 + this.pitch * c0; this.act += ((name === 'haul' || name === 'halyard' || name === 'cheer' || name === 'flex' ? 1 : 0) - this.act) * Math.min(1, dt * 6);
    this.motion(dt, T || this.via > 0 ? '' : name, q, snap); const MO = this.mo, MH = this.mh;
    // upper body: the pose, eased, with walking, hauling and looking laid over it
    for (const n of POSED) { const b = B[n] || ZERO, c = this.cur[n]; c[0] += (b[0] - c[0]) * r; c[1] += (b[1] - c[1]) * r; c[2] += (b[2] - c[2]) * r; let [x, y, z] = c; const mo = MO[n]; x += mo[0]; y += mo[1]; z += mo[2]; const left = n[2] === 'L', cy = Math.cos((this.cyc + (left ? 0 : 0.5)) * 2 * Math.PI), limb = n.slice(0, 2), A = this.act;
      if (W > 0.01) { if (limb === 'sh') x += (-0.42 * cy + k * 0.35) * W; else if (limb === 'el') x += (0.12 + 0.16 * Math.max(0, -cy) + k * 0.4) * W; else if (n === 'spine') { x -= (0.05 + k * 0.6) * W; y += 0.07 * W * Math.cos(this.cyc * 2 * Math.PI); } else if (n === 'chest') { y -= 0.13 * W * Math.cos(this.cyc * 2 * Math.PI); x -= k * 0.4 * W; } else if (n === 'neck') x += k * 0.4 * W; else if (n === 'head') x += k * 0.4 * W; }
      if (A > 0.01) { if (name === 'haul' || name === 'halyard') { const w = Math.sin(q * (name === 'haul' ? 4.4 : 5.2)) * this.work * A, h = name === 'haul' ? 0.36 : 0.62; if (n === 'shL') x += w * h; else if (n === 'elL') x -= w * h * 0.9; else if (n === 'shR') x -= w * h; else if (n === 'elR') x += w * h * 0.9; else if (n === 'spine') { x += w * 0.05; y += w * 0.12; } } else if (name === 'flex' && limb === 'el') x += (0.15 - 0.15 * Math.cos(q * 3.2)) * A; else if (name === 'cheer' && limb === 'sh') z += (left ? -1 : 1) * Math.sin(q * 7) * 0.16 * A; }
      if (n === 'chest') x += Math.sin(q * 1.5 + K * 50) * 0.012;
      if (n === 'neck') y += clamp(this.yaw, -1.1, 1.1) * 0.45; else if (n === 'head') { y += clamp(this.yaw, -1.1, 1.1) * 0.55; x += this.nod * 0.8; } else if (n === 'chest') y += clamp(rest(0.7), -0.6, 0.6) * 0.6; else if (n === 'spine' && !B.l) y += clamp(rest(1.1), -0.6, 0.6) * 0.6;
      if (n === 'spine' && low && !B.l) { x += Lx; z += Lz; } j[n].rotation.set(x, y, z); }
    // hips: over the feet, or on the seat
    const Lg = B.legs, h0 = low ? (Lg ? Lg[0] : B.y ?? 0.11) * K : D.hipY * (Lg[0] * (1 - W) + W * (0.952 - 0.2 * k + 0.012 * Math.cos(this.cyc * 4 * Math.PI))), hb = B.hips || ZERO, st = low ? 0 : 1; this.hipY += (h0 - this.hipY) * (W > 0.5 ? Math.min(1, dt * 14) : r); this.up = (this.up ?? 1) + (st - (this.up ?? 1)) * r; this.off += (((B.z || 0) * K * (1 - W)) - this.off) * r; for (let i = 0; i < 3; i++) this.hx[i] += (hb[i] - this.hx[i]) * r;
    QL.setFromEuler(E1.set(Lx * this.up + this.spin, 0, Lz * this.up)); QH.setFromEuler(E1.set(this.hx[0] + MH[2], this.hx[1] + MH[3] + 0.06 * W * Math.cos(this.cyc * 2 * Math.PI), this.hx[2] + MH[4] + 0.03 * W * Math.sin(this.cyc * 2 * Math.PI))).premultiply(QL); j.hips.quaternion.copy(QH); const hop = name === 'cheer' ? 0.05 * this.act * Math.max(0, Math.sin(q * 7 - 0.6)) : 0, HP = V3(MH[0] * K, this.hipY + hop + MH[1] * K, this.off).applyQuaternion(QL);
    // legs
    this.ik += ((Lg && drop !== null ? 1 : 0) - this.ik) * r; QH.invert();
    for (let i = 0; i < 2; i++) {
      const s = i ? 'R' : 'L', e = i ? 1 : -1, F = this.feet[i], L = Lg || P.stand.legs; let x = e * L[1] * K, f = L[2 + i] * K, p = L[4 + i] || 0, y = -(drop || 0), o = L[6] ?? 0.14; F.x += (x - F.x) * r; F.f += (f - F.f) * r; F.p += (p - F.p) * r; F.y += (y - F.y) * r; F.o += (o - F.o) * r; x = F.x; f = F.f; p = F.p; y = F.y + hop * 0.8; const mf = this.mf[i]; x += mf[0] * K; f += mf[1] * K; y += mf[2] * K; p += mf[3];
      if (W > 0.01) { const c = (this.cyc + (i ? 0.5 : 0)) % 1, H = 0.29 * stride; let gf, gy = 0, gp; if (c < 0.58) { gf = H * (1 - 2 * c / 0.58); gp = 0.22 * S(0.09, 0, c) - 0.62 * S(0.4, 0.58, c); } else { const u = (c - 0.58) / 0.42; gf = -H + 2 * H * S(0, 1, u); gy = 0.055 * Math.sin(Math.PI * Math.pow(u, 0.8)); gp = -0.62 * (1 - S(0, 0.7, u)) + 0.22 * S(0.6, 1, u); } x += (e * 0.075 * K - x) * W; f += (gf - f) * W; y += (gy - y) * W; p += (gp - p) * W; }
      const sp = Math.sin(p), cp = Math.cos(p), ay = y + D.foot * cp + (p < 0 ? 0.13 * K * -sp : 0.05 * K * sp), v = A1.set(x, ay, -f).sub(HP).applyQuaternion(QH); v.x -= e * Math.abs(D.hip[0]); v.y -= D.hip[1]; v.z -= D.hip[2];
      const Th = D.thigh, Sh = D.shin, x0 = Math.atan2(-v.z, -v.y), z0 = Math.atan2(v.x, Math.hypot(v.y, v.z)), d = clamp(v.length(), Math.abs(Th - Sh) + 0.2, Th + Sh - 0.002), al = Math.acos(clamp((Th * Th + d * d - Sh * Sh) / (2 * Th * d), -1, 1)), be = Math.PI - Math.acos(clamp((Th * Th + Sh * Sh - d * d) / (2 * Th * Sh), -1, 1)), out = -e * F.o * (low ? 0.6 : 1);
      Q1.setFromAxisAngle(XX, x0).multiply(Q2.setFromAxisAngle(ZZ, z0)).multiply(Q2.setFromAxisAngle(YY, out)).multiply(Q2.setFromAxisAngle(XX, al)); Q3.setFromAxisAngle(XX, -be);
      const [a, b, c] = this.fk[i], g = n => { const v = B[n + s] || ZERO, m = MO[n + s]; return m && (m[0] || m[1] || m[2]) ? [v[0] + m[0], v[1] + m[1], v[2] + m[2]] : v; }; a.slerp(Q2.setFromEuler(E1.set(...g('hp'))), r); b.slerp(Q2.setFromEuler(E1.set(...(name === 'prone' && i ? [g('kn')[0] + 0.14 * Math.sin(q * 0.9), 0, 0] : g('kn')))), r); c.slerp(Q2.setFromEuler(E1.set(...g('ft'))), r);
      const w = this.ik, hp = j['hp' + s].quaternion.copy(a).slerp(Q1, w), kn = j['kn' + s].quaternion.copy(b).slerp(Q3, w); Q2.copy(QH).invert().multiply(hp).multiply(kn).invert().multiply(Q1.setFromAxisAngle(YY, out)).multiply(Q3.setFromAxisAngle(XX, p)); j['ft' + s].quaternion.copy(c).slerp(Q2, w); j['to' + s].rotation.x = w * clamp(-p, 0, 0.9);
    }
    const turn = this.face + 2 * Math.PI * S(0, 1, this.tw); this.g.position.copy(HP).applyAxisAngle(YY, turn).add(this.pos); this.g.rotation.set(0, turn, 0);
    for (const s of 'LR') this.grip[s] += ((this.gripTo[s] ?? B.g ?? 0.15) - this.grip[s]) * r; const m = this.body.face; if (m) { this.say = Math.max(0, this.say - dt); m.open = this.laugh > 0 ? 0.45 + 0.25 * Math.sin(q * 11) : this.say > 0 ? 0.25 + 0.3 * Math.sin(q * 17) * Math.sin(q * 7.3) : m.open * 0.8; m.smile += ((this.smile < 0 && !(this.laugh > 0) ? this.smile : Math.max(this.smile, this.laugh > 0 ? 1 : 0, name === 'cheer' || name === 'flex' ? 0.9 : low ? 0.35 : 0.1)) - m.smile) * Math.min(1, dt * 4); } const hw = name === 'hip' && W < 0.3 ? 1 : 0; this.onHip = (this.onHip || 0) + (hw - (this.onHip || 0)) * r; if (this.onHip > 0.02 && this.g.parent) { this.g.updateWorldMatrix(true, true); this.reach('R', this.g.parent.worldToLocal(j.hips.localToWorld(V3(D.hip[0] + 0.075, 0.115, 0.01))), this.onHip, [0.9, -0.15, 0.55]); j.haR.rotation.set(-0.5 * this.onHip, 0.5 * this.onHip, 0); } this.body.settle(dt);
  }
  dispose() { this.body.dispose?.(); if (this.shades) this.shades.traverse(o => o.geometry?.dispose()); this.g.removeFromParent(); }
}

// ---- The stand-in: one skinned mesh of plain shapes
let CLOTH = null; // one material for all of them: aGl marks the shiny bits
const cloth = () => { if (CLOTH) return CLOTH; const f = s => { s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute float aGl; varying float vGl;').replace('#include <begin_vertex>', '#include <begin_vertex>\n vGl = aGl;'); s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vGl;').replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\n roughnessFactor = mix(roughnessFactor, 0.2, vGl);'); }; f.key = 'cloth'; return CLOTH = std({ vertexColors: true, roughness: 0.78 }, f); };
class Standin {
  constructor(o) {
    const J = Object.keys(RIG), k = o.h / 1.78, at = this.at = {}; this.j = {}; this.group = new THREE.Group(); this.grip = { L: 0.2, R: 0.2 }; this.ix = Object.fromEntries(J.map((n, i) => [n, i])); const bones = J.map(n => { const [p, x, y, z] = RIG[n], b = new THREE.Bone(), xx = n.startsWith('sh') ? x * (o.sh || 1) : x; b.name = n; b.position.set(xx * k, y * k, z * k); this.j[n] = b; if (p) this.j[p].add(b); at[n] = p ? [at[p][0] + xx, at[p][1] + y, at[p][2] + z] : [0, 0, 0]; return b; });
    this.buf = { pos: [], nor: [], col: [], gl: [], si: [], sw: [] }; this.build(o); const g = new THREE.BufferGeometry(), F = (n, a, s) => g.setAttribute(n, new THREE.Float32BufferAttribute(a, s)); F('position', this.buf.pos.map(v => v * k), 3); F('normal', this.buf.nor, 3); F('color', this.buf.col, 3); F('aGl', this.buf.gl, 1); F('skinWeight', this.buf.sw, 4); g.setAttribute('skinIndex', new THREE.Uint8BufferAttribute(this.buf.si, 4)); this.tris = this.buf.pos.length / 9; this.buf = null;
    const m = this.mesh = new THREE.SkinnedMesh(g, cloth()); m.castShadow = m.receiveShadow = true; m.frustumCulled = false; this.group.add(this.j.hips, m); this.group.updateMatrixWorld(true); m.bind(new THREE.Skeleton(bones), new THREE.Matrix4()); const v = n => at[n].map(q => q * k); this.shades = true;
    this.dim = { hipY: 0.899 * k, upperArm: 0.28 * k, foreArm: 0.255 * k, thigh: 0.43 * k, shin: 0.385 * k, foot: 0.064 * k, hand: 0.055 * k, shoulder: v('shR'), hip: v('hpR'), height: o.h, eye: [-0.031 * k, at.head[1] * k + 0.123 * k, -0.095 * k], head: v('head') };
  }
  settle() { for (const [s, e] of [['L', -1], ['R', 1]]) { const a = A1.set(0, -1, 0).applyQuaternion(this.j['sh' + s].quaternion), up = Math.max(0, a.y * 0.5 + 0.5); this.j['cl' + s].rotation.z = e * 0.4 * up * up; } }
  dispose() { this.mesh.geometry.dispose(); this.mesh.skeleton.dispose(); }
  build(o) {
    const add = (n, f) => { const B = new Builder(), b = this.buf, o = this.at[n], i = this.ix[n]; f(B); for (const m in B.parts) { const q = B.parts[m], gl = m === 'matte' || m === 'rope' ? 0 : 1; for (let k = 0; k < q.pos.length; k += 3) { b.pos.push(q.pos[k] + o[0], q.pos[k + 1] + o[1], q.pos[k + 2] + o[2]); b.nor.push(q.nor[k], q.nor[k + 1], q.nor[k + 2]); b.col.push(q.col[k], q.col[k + 1], q.col[k + 2]); b.gl.push(gl); b.si.push(i, 0, 0, 0); b.sw.push(1, 0, 0, 0); } } };
    // rings: [y, halfWidth, halfDepth, zShift, colour]
    const loft = (B, rings, mat = 'matte') => {
      // rounded ends, then a Catmull-Rom skin through all the rings so limbs read as one form
      const col = rings.slice(0, -1).map(r => r[4] || o.skin), a = rings[0], z = rings[rings.length - 1], up = a[0] > z[0] ? 1 : -1, cap = (r, d, k) => [r[0] + d * Math.min(r[1], r[2]) * k[0], r[1] * k[1], r[2] * k[1], r[3] || 0];
      const R = [cap(a, up, [0.62, 0.02]), cap(a, up, [0.5, 0.6]), ...rings, cap(z, -up, [0.5, 0.6]), cap(z, -up, [0.62, 0.02])], K = [col[0], col[0], ...col, z[4] || o.skin, z[4] || o.skin], SUB = 3, rows = [], n = 16;
      const cr = (p0, p1, p2, p3, t) => 0.5 * (2 * p1 + (p2 - p0) * t + (2 * p0 - 5 * p1 + 4 * p2 - p3) * t * t + (3 * p1 - p0 - 3 * p2 + p3) * t ** 3);
      for (let i = 0; i < R.length - 1; i++) for (let q = 0; q < SUB; q++) { const t = q / SUB, g = c => cr((R[i - 1] || R[i])[c] || 0, R[i][c] || 0, R[i + 1][c] || 0, (R[i + 2] || R[i + 1])[c] || 0, t); rows.push([g(0), Math.max(0.001, g(1)), Math.max(0.001, g(2)), g(3)]); } rows.push(R[R.length - 1]);
      B.skin(mat, rows.map(r => { const q = []; for (let j = 0; j <= n; j++) { const b = j / n * Math.PI * 2; q.push([r[1] * Math.cos(b), r[0], r[2] * Math.sin(b) + (r[3] || 0)]); } return q; }), K, SUB);
    };
    const w = o.build || 1, f = o.fem, hw = (f ? 0.158 : 0.15) * w, sw = o.swim, sh = sw || o.shorts, thigh = sw ? o.skin : sh;
    add('hips', B => loft(B, [[-0.1, hw * 0.98, 0.115, 0, sh], [-0.03, hw * 1.04, 0.122, 0.006, sh], [0.05, hw * 0.98, 0.112, 0, sw ? o.skin : o.band || sh], [0.075, hw * 0.94, 0.105, 0, o.top || o.skin], [0.14, f ? 0.124 : 0.142 * w, 0.1, 0, o.top || o.skin]]));
    add('spine', B => { const s = o.stripes; const R = [[-0.02, f ? 0.124 : 0.142 * w, 0.1], [0.05, f ? 0.12 : 0.143 * w, 0.098], [0.12, f ? 0.128 : 0.152 * w, 0.103], [0.2, f ? 0.142 : 0.168 * w, 0.11]].map((r, i) => [...r, 0, o.top ? (s && i % 2 ? s : o.top) : o.skin]); loft(B, R); });
    add('chest', B => { const s = o.stripes, T = i => sw ? (i === 1 ? sw : o.skin) : o.top ? (s && i % 2 ? s : o.top) : o.skin; if (sw) for (const e of [-1, 1]) B.bar('matte', sw, [e * 0.078, 0.1, -0.118], [e * 0.062, 0.222, -0.045], 0.007, 0.007, 5); loft(B, [[-0.03, f ? 0.142 : 0.168 * w, 0.11, 0, T(0)], [0.04, f ? 0.152 : 0.182 * w, f ? 0.12 : 0.122, f ? -0.008 : -0.004, T(1)], [0.11, f ? 0.155 : 0.192 * w, f ? 0.118 : 0.122, f ? -0.006 : -0.004, T(2)], [0.18, f ? 0.152 : 0.19 * w, 0.1, 0, T(3)], [0.225, 0.115 * w, 0.075, 0.005, o.top && !o.tank ? o.top : o.skin], [0.25, 0.058, 0.056, 0.008, o.skin], [0.32, 0.05, 0.052, 0, o.skin]]); if (o.tank) for (const e of [-1, 1]) B.bar('matte', o.top, [e * 0.085, 0.16, -0.085], [e * 0.1, 0.235, 0], 0.016); if (!o.top && !f) { for (const e of [-1, 1]) B.geo(new THREE.SphereGeometry(1, 16, 12), 'matte', o.skin, new THREE.Matrix4().compose(new THREE.Vector3(e * 0.082, 0.118, -0.078), new THREE.Quaternion().setFromEuler(new THREE.Euler(0, e * -0.3, e * 0.16)), new THREE.Vector3(0.092, 0.062, 0.048))); } });
    const am = o.arm || 1; for (const s of ['L', 'R']) {
      add('sh' + s, B => { const c = o.top && !o.tank ? o.top : null; loft(B, [[0.03, 0.05 * am, 0.05 * am, 0, c], [-0.03, 0.058 * am, 0.058 * am, 0, c], [-0.08, 0.052 * am, 0.055 * am, -0.002, c], [-0.115, 0.05 * am, 0.054 * am, -0.005 * am], [-0.16, 0.049 * am, 0.055 * am, -0.006 * am], [-0.22, 0.04 * am, 0.043 * am], [-0.28, 0.035, 0.036]]); });
      add('el' + s, B => { loft(B, [[0.01, 0.035, 0.036], [-0.07, 0.041 * Math.sqrt(am), 0.04 * Math.sqrt(am)], [-0.16, 0.032, 0.03], [-0.245, 0.023, 0.021]]); if (s === 'L') B.disc('matte', '#15181b', [-0.027, -0.225, 0], [0.027, -0.225, 0], 0.026); });
      add('ha' + s, B => { const c = o.gloves || o.skin; B.ball('matte', c, 0, -0.035, -0.004, 0.036, 1.45, 9); B.bar('matte', c, [0, -0.018, -0.02], [0, -0.05, -0.055], 0.012); });
      add('hp' + s, B => { const l = o.leg || 0.16; loft(B, [[0.02, 0.085, 0.092, 0, thigh], [-0.06, 0.089, 0.094, 0, thigh], [-l, 0.084, 0.09, 0, thigh], [-l - 0.012, 0.074, 0.08], [-0.28, 0.064, 0.068, -0.004], [-0.4, 0.049, 0.052], [-0.44, 0.048, 0.05]]); });
      add('kn' + s, B => { loft(B, [[0.01, 0.048, 0.05], [-0.07, 0.046, 0.05, 0.004], [-0.15, 0.047, 0.055, 0.012], [-0.27, 0.034, 0.036, 0.006], [-0.39, 0.027, 0.029]]); }); add('ft' + s, B => { const c = o.skin; B.ball('matte', c, 0, -0.025, -0.05, 0.043, 0.75, 9); B.box('matte', c, 0, -0.04, -0.05, 0.075, 0.03, 0.2); B.box('matte', c, 0, -0.057, -0.055, 0.07, 0.014, 0.19); });
    }
    add('head', B => {
      // skull and jaw
      const rows = [], n = 14, m = 18; for (let i = 0; i <= n; i++) { const a = Math.PI * i / n, y = Math.cos(a), r = Math.sin(a), q = []; const jaw = y < -0.1 ? 1 - (f ? 0.42 : 0.3) * Math.pow((-y - 0.1) / 0.9, 1.2) : 1; for (let j = 0; j <= m; j++) { const b = j / m * Math.PI * 2, zz = Math.sin(b); q.push([0.078 * r * Math.cos(b) * jaw, 0.115 + 0.118 * y, 0.096 * r * zz * (zz < 0 ? 0.96 : 1.0) * (y < 0 ? jaw * 0.3 + 0.7 : 1) - (y < -0.3 ? 0.008 : 0)]); } rows.push(q); }
      B.sheet('matte', o.skin, rows, 'ring');
      const cap = (y0, sc, col, back = 0, front = 0.3) => { const R = []; for (let i = 0; i <= 9; i++) { const q = []; for (let j = 0; j <= 20; j++) { const b = j / 20 * Math.PI * 2, zz = Math.sin(b), lim = zz < 0 ? front : back, a = (1 - i / 9) * Math.acos(Math.max(-0.95, lim * Math.abs(zz) + y0 * (1 - Math.abs(zz)))); q.push([0.078 * sc * Math.sin(a) * Math.cos(b), 0.115 + 0.118 * sc * Math.cos(a), 0.096 * sc * Math.sin(a) * zz + 0.004]); } R.push(q); } B.sheet('matte', col, R, [0, 0.11, 0]); };
      if (o.stubble) { const R = []; for (let i = 0; i <= 5; i++) { const y = -0.32 - i * 0.12, r = Math.sqrt(Math.max(0, 1 - y * y)), jaw = 1 - 0.3 * Math.pow(Math.max(0, -y - 0.1) / 0.9, 1.2), q = []; for (let j = 0; j <= 14; j++) { const b = Math.PI + j / 14 * Math.PI; q.push([0.0795 * r * Math.cos(b) * jaw, 0.115 + 0.12 * y, 0.0945 * r * Math.sin(b) * (jaw * 0.3 + 0.7) - 0.0085]); } R.push(q); } B.sheet('matte', o.stubble, R, [0, 0.11, 0.02]); }
      cap(o.hairY ?? 0.05, 1.075, o.hair, o.hairBack ?? -0.55, o.hairFront ?? 0.52);
      for (const e of [-1, 1]) { B.ball('matte', o.skin, e * 0.078, 0.11, 0.004, 0.018, 1.4, 7); B.bar('matte', o.hair, [e * 0.015, 0.139, -0.09], [e * 0.045, 0.142, -0.08], 0.005, 0.004, 5); }
      B.geo(new THREE.ConeGeometry(0.014, 0.045, 6), 'matte', o.skin, new THREE.Matrix4().makeRotationX(0.32).setPosition(0, 0.105, -0.097)); B.box('matte', o.lips || '#a45d4e', 0, 0.062, -0.0865, 0.036, 0.008, 0.008);
      if (o.shades === 'round') for (const e of [-1, 1]) { B.disc('gloss', o.rim, [e * 0.031, 0.123, -0.086], [e * 0.032, 0.123, -0.0945], 0.0255, 16); B.disc('gloss', '#15110d', [e * 0.031, 0.123, -0.09], [e * 0.032, 0.123, -0.0965], 0.021, 16); B.bar('gloss', o.rim, [e * 0.053, 0.128, -0.085], [e * 0.08, 0.124, 0.0], 0.0035); }
      if (o.shades === 'eyes' || o.shades === 'top') { const y = o.shades === 'top' ? 0.215 : 0.124, z = o.shades === 'top' ? -0.055 : -0.089; for (const e of [-1, 1]) { B.box('gloss', '#0c0d0f', e * 0.033, y, z, 0.053, 0.034, 0.012, e * -0.18, o.shades === 'top' ? -0.7 : 0); B.bar('gloss', '#0c0d0f', [e * 0.062, y + 0.006, z + 0.006], [e * 0.08, y, z + 0.09], 0.004); } B.bar('gloss', '#0c0d0f', [-0.012, y + 0.006, z - 0.003], [0.012, y + 0.006, z - 0.003], 0.004); }
      if (o.shades !== 'eyes' && o.shades !== 'round') for (const e of [-1, 1]) { B.ball('gloss', '#f4f2ee', e * 0.03, 0.122, -0.08, 0.0125, 0.75, 8); B.ball('gloss', o.eyes || '#4a3524', e * 0.03, 0.122, -0.0885, 0.006, 1, 6); }
      if (o.hairdo === 'bun') B.ball('matte', o.hair, 0, 0.205, 0.075, 0.046, 0.9, 10); if (o.hairdo === 'pony') { B.ball('matte', o.hair, 0, 0.16, 0.1, 0.03); const T = B, R = []; for (let i = 0; i <= 8; i++) { const u = i / 8, r = 0.026 * Math.sin(Math.PI * (0.25 + u * 0.7)), q = []; for (let j = 0; j <= 8; j++) { const a = j / 8 * Math.PI * 2; q.push([r * Math.cos(a), 0.155 - 0.27 * u, 0.11 + 0.05 * Math.sin(u * 2) + r * Math.sin(a)]); } R.push(q); } T.sheet('matte', o.hair, R, 'ring'); }
      if (o.cap) { cap(0.24, 1.13, o.cap, 0.1, 0.36); const R = []; for (let i = 0; i <= 3; i++) { const q = []; for (let j = 0; j <= 8; j++) { const b = Math.PI + (0.15 + 0.7 * j / 8) * Math.PI, r = 0.09 + i * 0.022; q.push([r * 0.9 * Math.cos(b), 0.166 - i * 0.004 - 0.006 * Math.abs(j - 4), r * 1.06 * Math.sin(b)]); } R.push(q); } B.sheet('matte', o.cap, R, false); B.sheet('matte', o.cap, R, true); }
      if (o.hat) { B.bar('matte', o.hat, [0, 0.165, 0.004], [0, 0.25, 0.006], 0.098, 0.085, 18); B.bar('matte', o.hatBand || '#333', [0, 0.166, 0.004], [0, 0.187, 0.004], 0.1, 0.099, 18); const R = []; for (let i = 0; i <= 3; i++) { const q = []; for (let j = 0; j <= 22; j++) { const b = j / 22 * Math.PI * 2, r = 0.09 + i * 0.032; q.push([r * Math.cos(b), 0.17 - i * 0.004 + 0.008 * Math.sin(b * 3) * i / 3, r * 1.05 * Math.sin(b)]); } R.push(q); } B.sheet('matte', o.hat, R, true); B.sheet('matte', o.hat, R, false); }
    });
  }
}

// All invented, all adults, in ordinary swimwear. id names the realistic body in js/bodies.js, the rest dresses the stand-in.
export const CREW = {
  // Captain Tony: lean, cropped dark hair, small round sunglasses, green shorts, barefoot
  tony: { id: 'tony', name: 'Captain Tony', h: 1.84, skin: '#c98d69', hair: '#1c1512', hairY: 0.12, hairBack: -0.45, hairFront: 0.62, stubble: '#8a6450', eyes: '#5a6250', shorts: '#1f9d50', band: '#1f9d50', arm: 1.0, build: 0.95, sh: 1.0, shades: 'round', leg: 0.19 },
  iris: { id: 'iris', name: 'Iris', fem: true, h: 1.7, skin: '#d39c78', hair: '#231713', hairFront: 0.6, hairBack: -0.6, hairdo: 'bun', shades: 'eyes', lips: '#b04a44', swim: '#22406f', arm: 0.84, sh: 0.86, leg: 0.13 },
  vida: { id: 'vida', name: 'Vida', fem: true, h: 1.74, skin: '#c98f6a', hair: '#8a6540', hairFront: 0.6, hairBack: -0.6, hairdo: 'pony', lips: '#b2524c', eyes: '#3f5a6b', swim: '#e8604c', arm: 0.84, sh: 0.86, leg: 0.13 },
  // The lads: Nace, short fair hair and navy trunks; Bine, short dark hair, round amber sunglasses and royal blue trunks
  fair: { id: 'fair', name: 'Nace', h: 1.83, skin: '#d6a27c', hair: '#a8875a', hairY: 0.12, hairBack: -0.45, hairFront: 0.62, eyes: '#5b7f94', shorts: '#23436f', arm: 1.08, build: 1.0, sh: 1.03, leg: 0.07 },
  dark: { id: 'dark', name: 'Bine', h: 1.86, skin: '#cf9873', hair: '#2a2019', hairY: 0.14, hairBack: -0.42, hairFront: 0.64, stubble: '#a87e64', eyes: '#4a3524', shorts: '#2746b8', arm: 1.0, build: 0.97, sh: 1.02, shades: 'round', rim: '#c8842a', lens: '#2a1a0c', leg: 0.07 },
  // more friends, mixed from the bodies above (MIX in js/human.js): Lana, blonde in turquoise; Neža, red-haired in yellow; Zala, black hair and white; Rok, green trunks and his cap on backwards; Miha, ginger in orange
  lana: { id: 'lana', name: 'Lana', fem: true, h: 1.69, skin: '#d8a583', hair: '#d9b777', hairFront: 0.6, hairBack: -0.6, hairdo: 'pony', eyes: '#4f7f9b', swim: '#1f9d94', arm: 0.84, sh: 0.86, leg: 0.13 },
  neza: { id: 'neza', name: 'Neža', fem: true, h: 1.78, skin: '#dcae90', hair: '#8c3a1c', hairFront: 0.6, hairBack: -0.6, hairdo: 'bun', shades: 'round', rim: '#f2efe6', lens: '#23141c', swim: '#e8b92c', arm: 0.84, sh: 0.86, leg: 0.13 },
  zala: { id: 'zala', name: 'Zala', fem: true, h: 1.7, skin: '#a06c4c', hair: '#15100f', hairFront: 0.6, hairBack: -0.6, hairdo: 'pony', eyes: '#3a2618', swim: '#f0efe8', arm: 0.84, sh: 0.86, leg: 0.13 },
  rok: { id: 'rok', name: 'Rok', h: 1.81, skin: '#bd8260', hair: '#3a2a1c', hairY: 0.14, hairBack: -0.42, hairFront: 0.64, stubble: '#90684e', eyes: '#55663f', shorts: '#1f7a45', arm: 1.16, build: 1.02, sh: 1.04, leg: 0.07 },
  miha: { id: 'miha', name: 'Miha', h: 1.73, skin: '#dba98a', hair: '#a4552a', hairY: 0.12, hairBack: -0.45, hairFront: 0.62, eyes: '#8a6a3a', shorts: '#d9781f', arm: 0.96, build: 0.95, sh: 0.98, leg: 0.07 },
};
// friends of friends, for a crowded boat (FRIENDS in js/human.js)
const FEM = [['maja', 'Maja', 1.66], ['eva', 'Eva', 1.73], ['tina', 'Tina', 1.67], ['nika', 'Nika', 1.8], ['sara', 'Sara', 1.71], ['ana', 'Ana', 1.65]], DUDES = [['luka', 'Luka', 1.83], ['jan', 'Jan', 1.79], ['matic', 'Matic', 1.77], ['ziga', 'Žiga', 1.88], ['tilen', 'Tilen', 1.87], ['gasper', 'Gašper', 1.75], ['anze', 'Anže', 1.82], ['blaz', 'Blaž', 1.84], ['urban', 'Urban', 1.81], ['jure', 'Jure', 1.89], ['domen', 'Domen', 1.72], ['nejc', 'Nejc', 1.87], ['vid', 'Vid', 1.76], ['aljaz', 'Aljaž', 1.9], ['bor', 'Bor', 1.8]];
for (const [id, name, h] of FEM) CREW[id] = { ...CREW.lana, id, name, h, hair: '#4a3222', swim: '#a3305a' }; for (const [id, name, h] of DUDES) CREW[id] = { ...CREW.rok, id, name, h };
// Who is on board: { post on the boat: id in CREW }. company.js explains the posts; company.cast is the key of the cast in use
export const CASTS = {
  party: { name: 'The whole party', people: Object.fromEntries(['tony', 'iris', 'vida', 'fair', 'dark', 'lana', 'neza', 'zala'].map(id => [id, id])) },
  lads: { name: 'Only dudes', people: { tony: 'tony', iris: 'rok', vida: 'miha', fair: 'fair', dark: 'dark' } }, // nobody came
};
const MORE = { party: ['rok', 'maja', 'miha', 'eva', 'luka', 'tina', 'jan', 'nika', 'matic', 'sara', 'ziga', 'ana'], lads: DUDES.map(q => q[0]) };
// the same for any number of people, five to twenty: { post: id in CREW }. 0 is the usual number. The first five have posts, so they always come along
export function castOf(kind, n = 0) { const L = Object.entries((CASTS[kind] || CASTS.party).people); if (n) { for (const id of MORE[kind] || MORE.party) if (L.length < n) L.push([id, id]); L.length = Math.min(L.length, n); } return Object.fromEntries(L); }
export const usual = kind => Object.keys((CASTS[kind] || CASTS.party).people).length;
