// Boat specifications. SI units. Body frame: x forward, y starboard, origin at the centre of gravity (amidships).
export const KN = 0.514444;
export const RHO = 1025, RHOA = 1.22, G = 9.81;

const base = {
  sternW: 0.84, maxAt: 0.42, bowPow: 2.3,
  rudderMax: 38 * Math.PI / 180, wheelRate: 34 * Math.PI / 180,
  idle: 820, jet: 0.34, gearRatio: 2.2, asternEff: 0.68,
};

export const BOATS = {
  // Measured and test-sailed by the magazine Navtika, 2002, page 67: 7.70 m long, 6.69 on the waterline, 2.60 wide, draws 1.80, 870 kg with 380 of it in the keel,
  // main 25.0 m2, jib 12.4. In 10 to 20 knots she made 6.2 upwind, 7.8 with the wind abeam, 10.5 downwind under the runner, and a full circle took 28 s.
  // mass: those 870 kg and a crew of nine. Everything not in the table is an estimate, tuned until she sails like that (test/navtika.mjs).
  pi702: {
    ...base, id: 'pi702', name: 'Blue Balls', type: 'PI-702. Light sport boat, bulb keel, outboard on the port quarter',
    blurb: 'Light and quick. She stops and starts easily, but skids sideways the moment she loses way, and the outboard pushes from the port quarter so she never backs straight.',
    loa: 7.7, lwl: 6.69, beam: 2.6, draft: 1.8, mass: 1545, gm: 1.1, wet: 11.5,
    freeStern: 0.82, freeBow: 1.02, sternW: 0.82, maxAt: 0.4, bowPow: 2.0, rudOver: 0.32,
    wheelRate: 60 * Math.PI / 180, rudderMax: 26 * Math.PI / 180,
    addX: 0.06, addY: 0.75, addR: 0.5, gyr: 0.26,
    canoe: 0.24, cdCross: 0.75,
    keel: [{ x: 0.3, a: 0.95 }], keelCLa: 3.0, keelSuck: 0.4,
    skin: 0.0036, lazy: 4, wave: 0.145, waveN: 9.9, roundUp: 0.8, // smooth water friction, wave-making near hull speed, and how much she rounds up when she heels: fitted to test/navtika.mjs and to the ORC tables of boats like her (test/courses.mjs)
    rudders: 1, rudX: -3.95, rudA: 0.42, rudCLa: 3.4, wash: 0.1, rudAstern: 0.85, jet: 0.06,
    propX: -3.75, propY: -0.72, propD: 0.25, maxRpm: 4000, idle: 1050, gearRatio: 2.08, asternEff: 0.6, walk: 0.06, propDrag: 0.3,
    thruster: 0, thrX: 0,
    ceShift: -1.4, zMain: 5.2, zJib: 4.4,
    cx: 2.0, cy: 8.5, ceX: 0.2, ceK: 0.13, ceH: 2.4,
    plane: 0.104, mastX: 0.7, mainA: 25, jibA: 12.4, hull: '#0b7fcb', stripe: '#f7f9fa', boot: '#131d33', teak: false, wheel: false, outboard: true,
  },
  galeb: {
    ...base, id: 'galeb', name: 'Galeb 28', type: 'Long-keeled classic, 1974',
    blurb: 'Heavy, slow to answer and walks hard to port in astern. Backwards, the rudder does very little.',
    loa: 8.8, beam: 2.75, draft: 1.45, mass: 4300, gm: 0.75,
    freeStern: 0.85, freeBow: 1.2, sternW: 0.55, maxAt: 0.45, bowPow: 2.0,
    addX: 0.07, addY: 0.95, addR: 0.7, gyr: 0.25,
    canoe: 0.62, cdCross: 0.95,
    keel: [{ x: 1.0, a: 1.5 }, { x: -0.3, a: 2.0 }, { x: -1.7, a: 1.6 }], keelCLa: 1.9,
    rudders: 1, rudX: -3.05, rudA: 0.62, rudCLa: 2.6, wash: 0.62, rudAstern: 0.42,
    propX: -2.7, propD: 0.38, maxRpm: 2600, walk: 0.32, jet: 0.4, ceShift: -1.45, propDrag: 0.45,
    thruster: 0, thrX: 0,
    cx: 4, cy: 15, ceX: 0.35, ceK: 0.13, ceH: 2.6,
    mastX: 0.75, mainA: 17, jibA: 16, hull: '#1d4a4f', stripe: '#f1ede2', boot: '#9c2b22', teak: true, wheel: false,
  },
  burin: {
    ...base, id: 'burin', name: 'Burin 38', type: 'Fin-keel cruiser, single rudder',
    blurb: 'The honest all-rounder. Single spade rudder right behind the propeller, so a kick ahead swings the stern.',
    loa: 11.5, beam: 3.85, draft: 2.0, mass: 7600, gm: 0.95,
    freeStern: 1.12, freeBow: 1.42,
    addX: 0.07, addY: 0.8, addR: 0.55, gyr: 0.255,
    canoe: 0.48, cdCross: 0.8,
    keel: [{ x: 0.35, a: 2.3 }], keelCLa: 3.2,
    rudders: 1, rudX: -4.7, rudA: 0.95, rudCLa: 3.4, wash: 0.42, rudAstern: 0.85,
    propX: -2.6, propD: 0.44, maxRpm: 2900, walk: 0.2, propDrag: 0.3,
    thruster: 0, thrX: 4.6,
    ceShift: -2.2,
    cx: 6.2, cy: 26, ceX: 0.55, ceK: 0.14, ceH: 3.3,
    mastX: 1.0, mainA: 34, jibA: 33, hull: '#f4f5f3', stripe: '#1f3f6b', boot: '#1f3f6b', teak: true, wheel: true,
  },
  maestral: {
    ...base, id: 'maestral', name: 'Maestral 46', type: 'Charter cruiser, twin rudders, bow thruster',
    blurb: 'Big windage and twin rudders outside the propeller race. A kick ahead does nothing until she moves, so use the thruster.',
    loa: 14.1, beam: 4.45, draft: 2.2, mass: 12200, gm: 1.05,
    freeStern: 1.3, freeBow: 1.62, sternW: 0.92, maxAt: 0.38, bowPow: 2.5,
    addX: 0.07, addY: 0.75, addR: 0.5, gyr: 0.255,
    canoe: 0.52, cdCross: 0.8,
    keel: [{ x: 0.4, a: 2.8 }], keelCLa: 3.2,
    rudders: 2, rudX: -5.9, rudA: 1.35, rudCLa: 3.2, wash: 0.03, rudAstern: 0.9,
    propX: -3.2, propD: 0.5, maxRpm: 2800, walk: 0.09, jet: 0.05, propDrag: 0.22,
    thruster: 1050, thrX: 5.6,
    ceShift: -3.0,
    cx: 9, cy: 39, ceX: 0.7, ceK: 0.14, ceH: 4.0,
    mastX: 1.3, mainA: 50, jibA: 45, hull: '#f6f6f4', stripe: '#b23a2e', boot: '#7d1f1a', teak: true, wheel: true,
  },
};

// Half breadth of the deck line as a fraction of half the beam. t: 0 stern, 1 stem.
export function halfBreadth(spec, t) {
  if (t <= spec.maxAt) {
    const k = 1 - t / spec.maxAt;
    return 1 - (1 - spec.sternW) * k * k;
  }
  const k = (t - spec.maxAt) / (1 - spec.maxAt);
  return Math.max(0, 1 - Math.pow(k, spec.bowPow));
}

// Convex plan outline in body coordinates, clockwise from the stem down the starboard side.
export function hullOutline(spec, n = 12, grow = 0) {
  const st = [], pt = [];
  for (let i = 0; i <= n; i++) {
    const t = 1 - Math.pow(i / n, 1.25);
    const x = (t - 0.5) * spec.loa;
    let y = halfBreadth(spec, t) * spec.beam / 2;
    if (i === 0) y = 0.05;
    st.push([x + (i === 0 ? grow : i === n ? -grow : 0), y + grow]);
    pt.push([x + (i === 0 ? grow : i === n ? -grow : 0), -y - grow]);
  }
  if (spec.rudOver) { const e = -spec.loa / 2 - spec.rudOver; return [...st, [e, 0.12], [e, -0.12], ...pt.reverse()]; }
  return [...st, ...pt.reverse()];
}

export function fenderPoints(spec) {
  const out = [];
  const ts = spec.loa > 10 ? [0.18, 0.36, 0.54, 0.72, 0.89] : [0.2, 0.44, 0.67, 0.88];
  for (const side of [1, -1]) for (const t of ts)
    out.push({ x: (t - 0.5) * spec.loa, y: side * halfBreadth(spec, t) * spec.beam / 2, side });
  for (const side of [1, -1])
    out.push({ x: -spec.loa / 2, y: side * spec.beam * spec.sternW * 0.3, side: 0 });
  out.push({ x: spec.loa / 2, y: 0, side: 0, stem: true });
  return out;
}

// Deck cleats
export function cleats(spec) {
  const at = t => ({ x: (t - 0.5) * spec.loa, y: halfBreadth(spec, t) * spec.beam / 2 - 0.12 });
  const b = at(0.93), m = at(0.52), s = at(0.05);
  return {
    bowS: [b.x, b.y], bowP: [b.x, -b.y], midS: [m.x, m.y], midP: [m.x, -m.y],
    sternS: [s.x, s.y], sternP: [s.x, -s.y], stem: [spec.loa / 2 - 0.05, 0],
  };
}
