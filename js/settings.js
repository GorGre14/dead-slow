// What the player can set, once, for every page that shows it: the title screen, the pause screen and main.js, which carries it out.
// To add a setting: a line in SETTINGS, its usual value in USUAL, and what it does in prefs() in main.js.
import { DEV } from './device.js';
import { esc } from './ui-kit.js';

export const USUAL = { quality: 'auto', hud: 'all', view: 'out', shake: true, sound: true, volume: 8, music: 8, menuMusic: true, look: 5, invert: false, ghost: true, vectors: false, clean: false, hints: true, centre: false, keep: DEV.phone, swing: DEV.phone };

const pick = (k, t, o, note = '') => ({ k, t, o, note }), sw = (k, t, note = '', flip = false) => ({ k, t, sw: true, note, flip }), dial = (k, t, note = '') => ({ k, t, dial: true, note });
export const SETTINGS = {
  Picture: [
    pick('quality', 'Graphics', [['auto', 'Auto'], [0, 'Best'], [1, 'High'], [2, 'Medium'], [3, 'Low'], [4, 'Lowest']], 'Auto keeps it smooth by itself.'),
    pick('view', 'Start each trip', [['out', 'Behind the boat'], ['eyes', 'In first person']]),
    pick('hud', 'Instruments', [['all', 'All of them'], ['few', 'Only what I need']]),
    sw('shake', 'Shake the camera in a crash'),
  ],
  Sound: [sw('sound', 'Sound'), dial('volume', 'Volume'), dial('music', 'Music on board'), sw('menuMusic', 'Music in the menu')],
  Help: [
    sw('hints', 'Hints', 'What to press next, when it matters.'), sw('ghost', 'Show where she will drift', 'The white outlines ahead of the boat.'),
    sw('clean', 'Mark the berth and the cleats', '', true), sw('vectors', 'Show the forces on the hull', 'Arrows for the curious.'), sw('centre', 'Helm returns to the middle by itself'),
  ],
  Controls: [sw('keep', 'She holds her course', 'Let go of the helm and she goes straight on.'), sw('swing', 'The motor turns with the helm', 'Tight turns at low speed.'), dial('look', 'Look around speed'), sw('invert', 'Look up and down the other way')],
};
export const TABS = [...Object.keys(SETTINGS), 'About'];

const KEYS = {
  Boat: [['W S', 'Engine, ahead and astern'], ['Space', 'Neutral'], ['A D', 'Steer'], ['X', 'Helm to the middle'], ['Q E', 'Swing the outboard, or bow thruster'], ['U J', 'Main and jib, up and down'], [', .', 'Ease and trim the sheets'], ['T', 'Crew trims the sails'], ['1 to 5', 'Line: tap to throw or take in, hold to haul'], ['Shift + 1 to 5', 'Ease a line'], ['Alt + 1 to 5', 'Let a line go'], ['0', 'Let go all lines'], ['G', 'Drop the anchor, then brake or free the chain'], ['H', 'Heave in chain while held']],
  Party: [['M', 'Music and dancing'], ['N', 'Cheers'], ['K', 'Somebody jumps in'], ['B', 'Everybody back aboard'], ['Z', 'Drink'], ['Y', 'Another drink'], ['L', 'Smoke'], ['O', 'Dance'], ['Shift + O', 'Sunglasses on or off']],
  Everything: [['I', 'First person and back'], ['C', 'Next camera'], ['Tab', 'Instruments in first person'], ['F', 'Fast forward in open water'], ['Shift + H', 'Call for help'], ['P V', 'Drift outlines, force arrows'], ['R', 'Start again'], ['Esc', 'Pause']],
};
// free mode needs only these
const EASY = { 'Just sail': [['W S', 'Motor'], ['A D', 'Steer'], ['G', 'Stop, or go on'], ['U', 'Sails up and down'], ['T', 'Go somewhere else'], ['K', 'Jump in'], ['M', 'Music'], ['C', 'Next camera'], ['I', 'First person and back'], ['Esc', 'Pause']] };
const TOUCH = { 'With your thumbs': [['Left thumb', 'Steer: put it on the left or right half of the strip, or slide'], ['Right thumb', 'The motor: up is ahead, down is astern. Without one, the sheets'], ['Row of pictures', 'Sails, anchor, lines, crew. Tap the water to put them away'], ['Small map', 'Tap it to make it big'], ['Left stick', 'Walk or swim. Push past the rim to run'], ['Drag the picture', 'Look around. Two fingers zoom, two quick taps look ahead again'], ['Big button', 'Do what it says: sit, talk, take the rope you look at'], ['With a rope in hand', 'Drag down to pull, arm over arm'], ['Eye', 'First person and back'], ['Gauge', 'Instruments, sails, lines and anchor in first person'], ['More', 'Drinks, smokes, dancing and music']] };
const kbd = s => s.split(' ').map(k => k === 'to' || k === '+' ? k : `<kbd>${esc(k)}</kbd>`).join(' ');
const keys = easy => Object.entries(DEV.phone ? TOUCH : easy ? EASY : KEYS).map(([h, L]) => `<h3>${h}</h3><dl class="keys">${L.map(([k, t]) => `<div><dt>${DEV.phone ? esc(k) : kbd(k)}</dt><dd>${esc(t)}</dd></div>`).join('')}</dl>`).join('');

const row = q => {
  const id = 'o-' + q.k, note = q.note ? `<small>${esc(q.note)}</small>` : '';
  if (q.sw) return `<label class="opt sw" for="${id}"><span>${esc(q.t)}${note}</span><input type="checkbox" role="switch" id="${id}"></label>`;
  if (q.dial) return `<div class="opt"><label for="${id}">${esc(q.t)}${note}</label><span class="dial"><input type="range" id="${id}" min="${q.k === 'look' ? 1 : 0}" max="10" step="1"><output id="${id}-v" for="${id}"></output></span></div>`;
  return `<fieldset class="opt pk"><legend>${esc(q.t)}${note}</legend><div class="chips">${q.o.map(([v, t]) => `<label><input type="radio" name="${id}" id="${id}-${v}" value="${v}"><span>${esc(t)}</span></label>`).join('')}</div></fieldset>`;
};
export const settingsHtml = (tab, easy = false) => tab === 'About'
  ? `<div class="about"><p>The coast from Koper to Piran, at true scale. Simplified, so please do not navigate by it.</p><p>Map data © OpenStreetMap contributors (ODbL). Terrain: Mapzen terrain tiles on AWS. People built with MakeHuman (CC0). Title lettering: Shrikhand by Jonny Pinhorn (OFL).</p><div class="opt"><span>Forget my stars<small>All stars and best times on this device.</small></span><button id="o-forget" type="button">Forget them</button></div></div>`
  : SETTINGS[tab].map(row).join('') + (tab === 'Controls' ? keys(easy) : '');

// Shows the values and passes on what the player changes: change(key, value)
export function wire(root, tab, set, change) {
  for (const q of SETTINGS[tab] || []) {
    const id = 'o-' + q.k, e = root.querySelector('#' + id);
    if (q.sw) { e.checked = q.flip ? !set[q.k] : !!set[q.k]; e.onchange = () => change(q.k, q.flip ? !e.checked : e.checked); }
    else if (q.dial) { const o = root.querySelector(`#${id}-v`), say = () => { o.textContent = e.value; e.style.setProperty('--p', (e.value - e.min) / (e.max - e.min) * 100 + '%'); }; e.value = set[q.k]; say(); e.oninput = () => { say(); change(q.k, +e.value); }; }
    else for (const [v] of q.o) { const r = root.querySelector(`#${id}-${v}`); r.checked = set[q.k] === v; r.onchange = () => change(q.k, v); }
  }
}
