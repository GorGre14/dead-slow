// Do the recordings under audio/ fit the game? Compares audio/manifest.json with the files on disk and with the names the code asks for.
// usage: node test/sound.mjs   Files that are missing are no fault: the synthesised sound plays in their place.
import { existsSync, readFileSync, readdirSync, statSync } from 'node:fs'; import { fileURLToPath } from 'node:url'; import { join } from 'node:path';
globalThis.location = undefined; const root = join(fileURLToPath(import.meta.url), '../..'), { Clips } = await import('../js/clips.js');
const code = ['mix', 'tunes', 'audio', 'night/music', 'night/night', 'night/fire', 'hands', 'senses', 'swimmer'].map(f => readFileSync(join(root, 'js', f + '.js'), 'utf8')).join('\n'), wanted = [...new Set(code.match(/(?<=')(?:sea|wind|sails|boat|crew|drinks|coast|rescue|club|ui|music)\/\w+(?=')/g))].sort();
const list = join(root, 'audio/manifest.json'); if (!existsSync(list)) { console.log(`no audio/manifest.json yet; the game can play ${wanted.length} sounds`); process.exit(0); }
const C = new Clips({}); C.read(JSON.parse(readFileSync(list, 'utf8'))); let bad = 0, size = 0; const used = new Set();
for (const n of wanted) { const k = C.find(n); k.forEach(e => used.add(e.id)); if (!k.length) console.log('synthesised', n); }
for (const e of C.all.values()) { const f = fileURLToPath(e.url); if (!existsSync(f)) { bad++; console.log('FAIL  no file for', e.id); } else size += statSync(f).size; if (!used.has(e.id)) console.log('unused     ', e.id); if (e.kind === 'music' && !e.bpm) console.log('no tempo   ', e.id, '(add "bpm" to follow the dancers)'); }
const disk = readdirSync(join(root, 'audio'), { recursive: true }).filter(f => /\.(m4a|mp3|wav|ogg)$/.test(f)); for (const f of disk) if (!C.all.has(f.replaceAll('\\', '/').replace(/\.\w+$/, ''))) { bad++; console.log('FAIL  not in the list:', f); }
if (size > 12e6) { bad++; console.log('FAIL  more than 12 MB'); } console.log(`${C.all.size} files, ${(size / 1e6).toFixed(1)} MB, ${bad ? bad + ' faults' : 'all good'}`); process.exit(bad ? 1 : 0);

// Exercise the actual selectors, including dusk, which has its own rotation.
const { Tunes } = await import('../js/tunes.js'), { ClubMusic } = await import('../js/night/music.js');
const sound = { mix: {} }, deck = new Tunes(sound), dj = new ClubMusic(sound);
const room = dj.tracks({}, { phase: 'club' }), drive = dj.tracks({}, { phase: 'drive' });
const onlyAtAlaya = 'club/club_4_loop';
if (!room.includes(onlyAtAlaya) || drive.includes(onlyAtAlaya)) throw Error('Track 4 belongs on the Alaya dance floor only');
for (const scene of [{}, { dusk: true }, { storm: true }, { menu: true }, { menu: true, dusk: true }]) {
  for (const tune of ['party', 'blue']) {
    const tracks = deck.tracks({ tune }, scene);
    if (tracks.some(n => n.startsWith('club/'))) throw Error('Club music in the boat or menu playlist');
  }
}

const signature = 'music/buoy_loop';
for (const dusk of [false, true]) {
  const title = deck.tracks({}, { menu: true, dusk });
  const party = deck.tracks({ tune: 'party' }, { dusk });
  if (title[0] !== signature || !party.includes(signature)) throw Error('Missing title or boat theme');
}
if (room.includes(signature) || drive.includes(signature)) throw Error('Boat theme in the Alaya playlist');
