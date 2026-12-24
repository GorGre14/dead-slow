// Who the people are, what they look like and who comes along. No three.js here.
// The gang, all adults. Only the captain has a name; the others are to look familiar by hair, clothes and mood, and nobody's face is copied. id names the realistic body in js/human.js, the rest dresses the stand-in. up: sunglasses on the head
const guy = (id, h, skin, hair, eyes, shorts, more = {}) => ({ id, name: '', h, skin, hair, hairY: 0.12, hairBack: -0.45, hairFront: 0.62, eyes, shorts, arm: 1.02, build: 0.98, sh: 1.0, leg: 0.07, ...more }), girl = (id, h, skin, hair, eyes, swim, more = {}) => ({ id, name: '', fem: true, h, skin, hair, hairFront: 0.6, hairBack: -0.6, hairdo: 'pony', lips: '#b2524c', eyes, swim, arm: 0.84, sh: 0.86, leg: 0.13, ...more });
export const CREW = {
  tony: guy('tony', 1.84, '#c98d69', '#1c1512', '#5a6250', '#1f9d50', { name: 'Captain Toni', stubble: '#8a6450', band: '#1f9d50', build: 0.95, shades: 'round', rim: '#b8923e', leg: 0.19 }),
  iris: girl('iris', 1.7, '#d39c78', '#c9a565', '#6b4a30', '#22406f', { shades: 'eyes' }),
  vida: girl('vida', 1.74, '#c98f6a', '#cda566', '#3f5a6b', '#e8604c'),
  lana: girl('lana', 1.69, '#d8a583', '#d9b777', '#4f7f9b', '#1f9d94'),
  neza: girl('neza', 1.78, '#dcae90', '#cc8f52', '#5d7a4a', '#e8b92c', { shades: 'round', rim: '#f2efe6', lens: '#23141c' }),
  zala: girl('zala', 1.7, '#b9825e', '#7d5c3c', '#3a2618', '#f0efe8'),
  sun: girl('sun', 1.66, '#dfb393', '#e2cfa2', '#4f7f9b', '#17181b', { shades: 'eyes', rim: '#a5642c' }),
  fair: guy('fair', 1.83, '#d6a27c', '#8a6a45', '#5b7f94', '#a01c22'),
  dark: guy('dark', 1.86, '#cf9873', '#2a2019', '#4a3524', '#3b4250', { stubble: '#a87e64', shades: 'eyes' }),
  rok: guy('rok', 1.81, '#c98f6c', '#2c2018', '#55663f', '#b9862a', { shades: 'eyes', up: true }),
  miha: guy('miha', 1.82, '#d3a07c', '#5a4028', '#8a6a3a', '#234a94'),
  bun: guy('bun', 1.85, '#d9a583', '#c9a262', '#5b7f94', '#1a7f86'),
  red: guy('red', 1.81, '#dcab88', '#8f6d48', '#5d7a4a', '#b03a2e'),
  big: guy('big', 1.92, '#dba98a', '#3a2c22', '#5b7f94', '#3b4250', { build: 1.06, sh: 1.05 }),
  buzz: guy('buzz', 1.77, '#d3a07c', '#4a3828', '#5d7a4a', '#d9781f', { shades: 'eyes', lens: '#1c3550' }),
  short: guy('short', 1.8, '#dbab8a', '#221a15', '#6b4a30', '#c9bfa2', { shades: 'eyes' }),
};
// friends of friends, for a crowded boat (FRIENDS in js/human.js)
const MORE = ['m1', 'f1', 'm2', 'f2', 'm3', 'm4', 'm5', 'm6', 'm7', 'm8', 'm9', 'm10'], TALL = [1.83, 1.66, 1.79, 1.67, 1.77, 1.88, 1.87, 1.75, 1.82, 1.84, 1.81, 1.89];
MORE.forEach((id, i) => { CREW[id] = { ...CREW[id[0] === 'f' ? 'lana' : 'miha'], id, h: TALL[i] }; });
// Who is on board: { post on the boat: id in CREW }. company.js explains the posts; company.cast is the key of the cast in use
export const CASTS = {
  party: { name: 'The whole party', people: Object.fromEntries(['tony', 'iris', 'vida', 'fair', 'dark', 'lana', 'neza', 'rok', 'miha'].map(id => [id, id === 'fair' ? 'red' : id])), cool: { tony: 'tony', iris: 'bun', vida: 'red', fair: 'fair', dark: 'dark', lana: 'iris', neza: 'lana', rok: 'rok', miha: 'miha' } }, // cool: who comes when it blows cold
  lads: { name: 'Only dudes', people: { tony: 'tony', iris: 'rok', vida: 'miha', fair: 'fair', dark: 'dark' } }, // nobody came
};
// everybody, in the order they come along when there is room for more
export const GANG = ['tony', 'iris', 'vida', 'fair', 'dark', 'lana', 'neza', 'rok', 'miha', 'bun', 'red', 'zala', 'sun', 'big', 'buzz', 'short'];
// { post: id } for a cast. cool: an evening or a cold wind (Company.cool). n: how many, five to twenty, 0 is the usual number. The first five have posts, so they always come along
export function castFor(kind, cool = false, n = 0) {
  const c = CASTS[kind] || CASTS.party, L = Object.entries(cool && c.cool || c.people); if (n) { const on = new Set(L.map(q => q[1])), more = [...GANG, ...MORE].filter(id => !on.has(id) && !(c === CASTS.lads && CREW[id].fem)); for (const id of more) if (L.length < n) L.push([L.some(q => q[0] === id) ? id + '2' : id, id]); L.length = Math.min(L.length, n); } return Object.fromEntries(L);
}
export const usual = kind => Object.keys((CASTS[kind] || CASTS.party).people).length;
// how somebody is dressed today; Person takes the result
export const dressed = (id, cool = false, time = '') => { const dark = time === 'night', o = { ...CREW[id], cool, hot: time === 'midday' }; if (dark && !o.up) o.shades = null; return o; };
