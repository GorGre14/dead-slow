// The boat workshop: what can be bolted onto Blue Balls and how it changes the way she sails. No graphics here.
// A kit is { sails, cloth, mast, foils, waves, people }. fitOut() turns the boat record from boats.js and a kit into a new record for one round, so BOATS is never changed.
//
// What it adds to the record:
//   rig       { k, rise, boom, roach, top, jibE, jibK, kite, storm, cloth, carbon }  shape of mast and sails, drawn by pi702.js. k: mast length against her own, len: metres above the deck
//   zMain, zJib, jibMin   heights where the sails pull, and the tightest a sail can be sheeted, in degrees
//   foil      { S, span, cd, d, y, h, arm }  wing area, span, drag, depth, distance from the centreline, height she flies at, righting lever
//   dry, gm0  weight and stability with the usual people on board; physics.js weigh() works out the rest
//   strength  { mast: heeling moment in Nm, sails: apparent wind in m/s, foils: hit in m/s, hull: factor on the speed of a hit }, read by the wreck
export const USUAL = 9, MOST = 20, LEAST = 5; // people: how many the boat record already carries, and the limits

// main, jib: m2. power: how well the cloth is cut. holds: apparent wind it survives, m/s
export const SAILS = {
  day: { name: 'Day sails', note: 'What she really wears.', main: 25, jib: 12.4, holds: 28 },
  race: { name: 'Race sails', note: 'Square-topped main and a big genoa. More of everything, heel included.', main: 28.5, jib: 17.8, holds: 23, roach: 0.21, top: 0.2, boom: 3.95, jibE: 3.6, power: 1.06, high: 1.05 },
  storm: { name: 'Storm sails', note: 'Tiny and tough, for when the burja comes.', main: 7.4, jib: 5.2, holds: 48, rise: 0.56, boom: 2.6, roach: 0.02, jibE: 2.1, jibK: 0.56, high: 0.62, storm: true },
  kite: { name: 'Big gennaker', note: 'A huge balloon on a bowsprit. Hopeless upwind, mad fun downwind.', main: 25, jib: 80, holds: 17, jibE: 7.2, kite: true, jibMin: 34, weight: 25 },
};
export const CLOTHS = { white: 'The real ones', balls: 'Blue balls', hell: 'Hell yeah', sunset: 'Sunset', pirate: 'Pirate' };
// k: length, kg: weight against the usual one, moment: what it takes to break it
export const MASTS = {
  short: { name: 'Short and stout', note: 'Stiff boat, small sails, hard to break.', k: 0.78, kg: -25, gm: 0.12, moment: 40000 },
  usual: { name: 'Aluminium, 11.4 m', note: 'The one she has.', k: 1, kg: 0, gm: 0, moment: 27000 },
  tall: { name: 'Carbon, 14.1 m', note: 'Reaches the wind up there. Leans sooner, breaks sooner.', k: 1.24, kg: -20, gm: -0.1, moment: 21000 },
};
export const FOILS = {
  none: { name: 'No foils', note: 'She floats, like a boat.' },
  cruise: { name: 'Big wings', note: 'Lifts off early, in a good breeze.', S: 2.3, span: 2.3, cd: 0.013, kg: -230 },
  race: { name: 'Race wings', note: 'Needs real wind to fly, then nothing catches her.', S: 1.1, span: 1.65, cd: 0.0085, kg: -260 },
};
// hs, tp: height in metres and period in seconds of the open sea. Without them the wind makes the waves
export const WAVES = {
  wind: { name: 'What the wind makes', note: 'The real thing.' },
  flat: { name: 'Flat', note: 'A mirror, whatever the wind does.', hs: 0.04, tp: 1.6 },
  chop: { name: 'Short chop', note: 'Steep, wet and annoying.', hs: 0.9, tp: 3.3 },
  swell: { name: 'Long swell', note: 'An ocean in the Gulf of Trieste.', hs: 2.2, tp: 8.5 },
  huge: { name: 'Hell yeah', note: 'Four metres and breaking. Hold on.', hs: 4.2, tp: 8 },
};
export const PLAIN = { sails: 'day', cloth: 'white', mast: 'usual', foils: 'none', waves: 'wind', people: 0 }; // people 0: as many as the crew has

const SETS = { sails: SAILS, cloth: CLOTHS, mast: MASTS, foils: FOILS, waves: WAVES };
// A kit from storage or a link, with anything unknown put back to the usual
export function kitOf(k) { const o = { ...PLAIN }; if (k && typeof k === 'object') { for (const n in SETS) if (Object.hasOwn(SETS[n], k[n])) o[n] = k[n]; const p = Math.round(+k.people); if (p) o.people = Math.min(MOST, Math.max(LEAST, p)); } return o; }
// does it sail differently from the boat everybody else has? Colour does not count
export const tuned = k => { k = kitOf(k); return Object.keys(PLAIN).some(n => n !== 'cloth' && k[n] !== PLAIN[n]); };
export const looks = k => { k = kitOf(k); return [k.sails, k.cloth, k.mast, k.foils].join(); }; // the same looks, the same model

export const MAST = 11.4; // metres above the deck: what 25 m2 of mainsail needs
export function fitOut(base, kit) {
  const b = { ...base, dry: base.mass, gm0: base.gm, zMain: base.zMain || base.loa * 0.52, zJib: base.zJib || base.loa * 0.45, jibMin: 11, strength: { mast: 27000 * Math.pow(base.mass / 2150, 4 / 3), sails: 28, foils: 0, hull: 1 } };
  const k = kitOf(kit); b.kit = k; if (base.id !== 'pi702') return b;
  const s = SAILS[k.sails], m = MASTS[k.mast], f = FOILS[k.foils], pw = s.power || 1, tall = m.k, rise = s.rise || 1;
  b.rig = { k: tall, len: MAST * tall, rise, boom: s.boom || 3.9, roach: s.roach ?? 0.2, top: s.top || 0, jibE: (s.jibE || 2.8) * (s.kite ? tall ** 0.5 : 1), jibK: s.jibK || 1, kite: !!s.kite, storm: !!s.storm, cloth: k.cloth, carbon: k.mast === 'tall' };
  b.mainA = s.main * pw * tall; b.jibA = s.jib * pw * tall; b.area = { main: s.main * tall, jib: s.jib * tall }; // storm sails are cut to the mast they go on
  b.zMain *= tall * (s.high || 1); b.zJib *= (s.kite ? 1.08 : s.high || 1) * tall; b.jibMin = s.jibMin || 11; b.cy = base.cy * (0.75 + 0.25 * tall); b.ceH = base.ceH * (0.6 + 0.4 * tall);
  b.gm0 += m.gm; b.dry += m.kg + (s.weight || 0) + (f.kg || 0); b.strength.mast = m.moment; b.strength.sails = s.holds;
  if (f.S) { b.foil = { S: f.S, span: f.span, cd: f.cd, d: 1.45, y: 2.35, h: 0.62, arm: 2.1 }; b.gm0 -= 0.12; b.strength.foils = 2.2; } // light keel: the wings hold her up instead
  b.mass = b.dry; b.gm = b.gm0; return b;
}
// speed in m/s at which the wings can carry her
export const liftOff = b => b.foil ? Math.sqrt(b.mass * 9.81 / (0.5 * 1025 * b.foil.S * CLMAX)) : 0;
export const CLMAX = 0.95;
