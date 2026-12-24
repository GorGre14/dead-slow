import { FENDER } from './physics.js';
import { QUAY_Z, VENUES } from './harbour.js';

// Each setup() receives the harbour plan H and the boat spec b, and returns where you start and what counts as done.
// Coordinates are local to the venue's frame; H.L(x, z) turns world metres into local ones.
// wind.true is the compass direction it really blows from, wind.from the same thing in the local frame.
const off = b => FENDER * 0.86 + b.beam / 2, wind = (t, kn, gust, o = {}) => ({ true: t, wind: kn, gust, ...o });
export const CUPS = { white: [-60, -560], red: [-420, -180], windward: [-130, 440], wing: [-60, 262], leeward: [100, 318] }; // first two in world metres off Izola, the rest local to the race frame

const TITLE = [-150, -50];

export const SCENARIOS = [
  {
    id: 'first', venue: 'marina', title: 'First landing', place: 'Marina Izola, end of pier C', diff: 1, time: 'morning', wind: wind(328, 4, 6), par: 100,
    goal: 'Lie alongside the T-head of pier C, port side to, with bow and stern lines ashore.',
    brief: 'Almost no wind and nobody watching. Learn how long she carries her way.',
    how: ['Come in at about 25 degrees to the pontoon, no faster than 1.5 knots.', 'Take the engine out of gear two boat lengths off and let her coast.', 'Half a length away, turn to starboard to swing the stern in, then a short burst astern to stop.', 'Get the bow and stern lines ashore, then haul in.'],
    setup(H, b) {
      const x = H.headXB + off(b), z = H.zB; H.populate();
      return { rig: 'alongside', start: { x: x + 21, z: z + 36, h: 330, kn: 1.8 }, goal: { type: 'berth', x, z, h: 0, tolLon: 6, lines: [['bow', 'mid'], ['stern', 'mid', 'sspring']] } };
    },
  },
  {
    id: 'finger', venue: 'marina', title: 'Into the finger', place: 'Marina Izola, pier B', diff: 1, time: 'midday', wind: wind(280, 8, 10), par: 120,
    goal: 'Berth bow-in on the finger pontoon and make fast.',
    brief: 'A turn out of the fairway into a slot with a neighbour on one side. The breeze will be on your beam once you are in.',
    how: ['Stay on the south side of the lane to give yourself room to turn.', 'She needs a boat length to turn. Put the helm over when the berth is one length ahead of the mast.', 'The wind pushes the bow downwind as you slow down. Aim a little upwind of the slot.', 'Astern to stop with a metre to spare, then bow line, stern line.'],
    setup(H, b) {
      const s = H.slots.AS1E; H.populate([s.id]);
      return { rig: 'alongside', start: { x: -26, z: H.fairZ, h: 272, kn: 1.8 }, goal: { type: 'berth', x: s.x, z: s.z, h: 0, tolLon: 1.6, tolLat: 0.75, lines: [['bow', 'bspring'], ['stern', 'sspring', 'mid']] } };
    },
  },
  {
    id: 'backout', venue: 'marina', title: 'Backing out', place: 'Marina Izola, pier B', diff: 2, time: 'midday', wind: wind(298, 9, 12), par: 110,
    goal: 'Let go, reverse out of the berth, turn in the fairway and leave to the east.',
    brief: 'Going out is docking in reverse, with the maestral on the beam and boats behind you.',
    how: ['Let the lines go and go straight into astern with real power. You have no steering until water flows past the rudder.', 'The outboard sits to port, so in astern it swings the bow to port. Hold a little helm against it.', 'Turn only when the bow is past the end of the finger.', 'Stop her in the middle, then ahead with the helm hard over.'],
    setup(H, b) {
      const s = H.slots.AS2W; H.populate([s.id]);
      return { rig: 'alongside', lines: ['bow', 'stern'], start: { x: s.x, z: s.z, h: 0 }, goal: { type: 'leave', x: -20, z: H.fairZ, r: 7, label: 'Out past the T-heads', hold: 0.3 } };
    },
  },
  {
    id: 'blownoff', venue: 'pierS', title: 'Blown off', place: 'Izola, south side of the town pier', diff: 2, time: 'midday', wind: wind(0, 15, 20), par: 110,
    goal: 'Get alongside the town pier, port side to, with the wind blowing you off it.',
    brief: 'A tramontana straight over the pier. The moment you stop, the bow starts to leave.',
    how: ['Come in steeper, about 40 degrees, and carry more speed than feels polite.', 'Aim the bow at the bollard you want. The bow line or midship line goes first, and quickly.', 'With the bow held, motor gently ahead with the helm to starboard to push the stern in.', 'Then the stern line, and haul in.'],
    setup(H, b) {
      const x = 46, z = QUAY_Z + off(b); H.addBoat(x - 17 - b.loa * 0.6, QUAY_Z + 1.95, 90, 11); H.addBoat(x + 15 + b.loa * 0.6, QUAY_Z + 1.8, 90, 9.4);
      return { rig: 'alongside', start: { x: x - 27, z: z + 30, h: 45, kn: 2.2 }, goal: { type: 'berth', x, z, h: 90, tolLon: 6, tolLat: 0.9, lines: [['bow', 'mid', 'bspring'], ['stern', 'sspring']] } };
    },
  },
  {
    id: 'gap', venue: 'customs', title: 'The gap', place: 'Piran, inside the customs pier', diff: 3, time: 'golden', wind: wind(75, 9, 12), par: 130,
    goal: 'Park in a gap one and a half boat lengths long, starboard side to.',
    brief: 'Expensive boats ahead and astern, and a light burja that sets you down onto the pier whether you are ready or not.',
    how: ['Stop level with the gap, parallel to the pier and one beam width off.', 'Let the wind carry you in sideways. Your job is to keep her parallel.', 'If the bow drops in faster, use a touch of ahead with the helm to port.', 'Lines on before you relax.'],
    setup(H, b) {
      const x = 45, z = QUAY_Z + off(b), g = b.loa * 0.76; H.addBoat(x - g - 6, QUAY_Z + 2.1, 270, 12, { tint: 0.93 }); H.addBoat(x + g + 5.4, QUAY_Z + 2.0, 270, 10.8, { tint: 0.2 });
      return { rig: 'alongside', start: { x: x + 30, z: z + 11, h: 270, kn: 1.6 }, goal: { type: 'berth', x, z, h: 270, tolLon: 1.9, tolLat: 0.8, lines: [['bow', 'bspring', 'mid'], ['stern', 'sspring']] } };
    },
  },
  {
    id: 'sternto', venue: 'piran', title: 'Stern-to, lazy line', place: 'Piran, south-east quay', diff: 3, time: 'midday', wind: wind(54, 9, 12), par: 170,
    goal: 'Reverse between two boats, take both stern lines ashore, then pick up the lazy line and pull the bow out straight.',
    brief: 'The standard Adriatic berth, in front of the busiest terrace in Piran: stern to the quay, bow held off by a line from the seabed.',
    how: ['Line up well off the quay, stern pointing at the slot and slightly upwind of it.', 'Build sternway early. Below one knot the rudder will not hold her against the wind.', 'Windward stern line first. It holds you while the crew runs the rest.', 'Lazy line to the bow, then haul on it until the stern stays off the stone.'],
    setup(H, b) {
      const s = Object.values(H.slots).reduce((a, q) => Math.abs(q.x + 48) < Math.abs(a.x + 48) ? q : a); H.populate([s.id], 0.94);
      return { rig: 'sternto', lazyX: s.x, start: { x: s.x + 30, z: -42, h: 270, kn: 1.8 }, goal: { type: 'berth', x: s.x, z: s.z, h: 180, tolLon: 1.5, tolLat: 0.9, lines: ['sternP', 'sternS', 'lazy'] } };
    },
  },
  {
    id: 'anchor', venue: 'piran', title: 'Drop the hook', place: 'Piran, by the customs pier', diff: 3, time: 'golden', wind: wind(230, 7, 10), par: 190,
    goal: 'Drop the anchor well out, reverse to the quay while the chain runs, take two stern lines, then tighten the chain.',
    brief: 'No lazy lines at this end. Your own anchor holds the bow, and you only get one good try at where it lands.',
    how: ['Line the stern up with the slot, at least 25 metres off the quay.', 'Let go the anchor, then go astern while the chain runs out freely.', 'A metre and a half off, stop her. Brake the chain and pass the stern lines.', 'Heave in chain until the bow is held firm.'],
    setup(H, b) {
      const s = Object.values(H.slots).reduce((a, q) => Math.abs(q.x + 30) < Math.abs(a.x + 30) ? q : a); H.populate([s.id], 0.94);
      return { rig: 'anchor', start: { x: s.x - 1.5, z: QUAY_Z + 33 + b.loa * 0.3, h: 178, kn: 0 }, goal: { type: 'berth', x: s.x, z: s.z, h: 180, tolLon: 1.6, tolLat: 1.0, lines: ['sternP', 'sternS'], anchor: true } };
    },
  },
  {
    id: 'raft', venue: 'customs', title: 'Full house', place: 'Piran, customs pier in August', diff: 3, time: 'golden', wind: wind(315, 8, 11), par: 190,
    goal: 'Turn inside the harbour, come back into the wind and raft up on the outside of the white yacht, port side to.',
    brief: 'The pier is full, so you tie up to somebody else\'s boat. They are having dinner on deck and they are watching.',
    how: ['Go past, then turn in the middle of the harbour where there is room.', 'Come back into the maestral at 20 degrees to her side. The wind is your brake.', 'Match her line, stop a metre off, and pass the lines to her cleats. Bow first.', 'Fenders touch, hulls do not. Anything above a slow walk is too fast.'],
    setup(H, b) {
      const x = 45, h = H.addBoat(x, QUAY_Z + 0.35 + 1.78, 90, 11, { beam: 3.55, tint: 0.95 }), z = h.z + h.beam / 2 + off(b), g = Math.max(5.5, b.loa / 2) + 2.4; H.raftCleats(h);
      H.addBoat(x + g + 5.2, QUAY_Z + 2.0, 90, 10.4, { tint: 0.3 }); H.addBoat(x + g + 5.0, QUAY_Z + 5.7, 90, 9.6, { tint: 0.8 }); H.addBoat(x - g - 5.4, QUAY_Z + 2.0, 90, 10.8, { tint: 0.6 }); H.addBoat(x - g - 5.0, QUAY_Z + 5.6, 270, 9.2, { tint: 0.1, kind: 'motor' });
      return { rig: 'alongside', start: { x: x + 40, z: -26, h: 270, kn: 2 }, goal: { type: 'berth', x, z, h: 90, tolLon: 2.6, tolLat: 0.9, lineLabel: null, lines: [['bow', 'mid', 'bspring'], ['stern', 'sspring', 'mid']] } };
    },
  },
  {
    id: 'ferry', venue: 'koperPier', title: 'Ferry glide', place: 'Koper, customs pier', diff: 3, time: 'overcast', wind: wind(338, 5, 7), stream: 1.6, race: { x0: 64, x1: 136, z0: -38 }, par: 160,
    goal: 'Slide sideways across the current into a gap on the customs pier, starboard side to.',
    brief: 'There is hardly any stream in Koper. We turned it up to 1.6 knots on purpose, because everyone should know this trick: point into the current, match its speed, and it becomes the best bow thruster you ever had.',
    how: ['Head upstream and use just enough throttle to stand still over the ground.', 'Angle the bow a few degrees towards the pier. The current now pushes you sideways.', 'Straighten up as you get close. More angle means faster sideways.', 'Bow line first, always the upstream one. Neutral only when it is on.'],
    setup(H, b) {
      const x = 126.5 - off(b), z = -8, g = b.loa * 0.85; H.addBoat(126.5 - 2.0, z - g - 5, 0, 10, { tint: 0.4 }); H.addBoat(126.5 - 1.9, z + g + 4.6, 0, 9.2, { tint: 0.7 });
      return { rig: 'alongside', start: { x: 109, z: 24, h: 2, kn: 2.4, lever: 0.3 }, goal: { type: 'berth', x, z, h: 0, tolLon: 2.6, tolLat: 0.85, lines: [['bow', 'mid', 'sspring'], ['stern', 'bspring', 'mid']] } };
    },
  },
  {
    id: 'pinned', venue: 'terminal', title: 'Pinned', place: 'Koper, passenger quay', diff: 4, time: 'overcast', wind: wind(328, 16, 21), par: 130,
    goal: 'Leave the quay with the wind pinning you on and boats close ahead and astern.',
    brief: 'Cruise ships tie up here with tugs. You have 16 knots of maestral on the beam and one spring line.',
    how: ['Let go everything except the bow spring.', 'Helm towards the quay, swing the outboard the same way, and motor ahead. The spring holds the bow and the stern swings out.', 'At 40 degrees or more, neutral, let the spring go, then astern with plenty of power.', 'Do not stop reversing until you have real room. The wind will push you straight back.'],
    setup(H, b) {
      const x = 45, z = QUAY_Z + off(b), g = b.loa * 0.72; H.addBoat(x + g + 5.8, QUAY_Z + 2.0, 90, 11.4, { tint: 0.95 }); H.addBoat(x - g - 5.6, QUAY_Z + 2.0, 90, 11, { tint: 0.55 });
      return { rig: 'alongside', lines: ['bow', 'stern', 'bspring', 'sspring'], start: { x, z, h: 90 }, goal: { type: 'leave', x: x - 6, z: QUAY_Z + 45, r: 17, label: 'Thirty metres clear of the quay', hold: 0.3 } };
    },
  },
  {
    id: 'lunch', venue: 'moon', title: 'Lunch in Moon Bay', place: 'Strunjan, under the cliffs', diff: 2, time: 'midday', wind: wind(158, 8, 11, { veer: 9, veerMax: 60 }), par: 280,
    goal: 'Anchor off the beach with enough chain, dig the anchor in, and stay put while the wind goes round.',
    brief: 'The cliffs are 80 metres high and crumble now and then, so nobody anchors right under them. The breeze is dying and will shift while you eat.',
    how: ['Pick a gap between the other boats in 4 to 8 metres of water. Remember they swing too.', 'Stop head to wind, let go the anchor, and drift or motor back while the chain runs.', 'Brake the chain at four times the depth or more, counted from the deck.', 'Pull it in with the engine astern until it holds. Then neutral, and see where she swings.'],
    setup(H, b, { wind: w }) {
      for (const [x, z, l] of [[-42, -34, 10.5], [88, -28, 12], [66, 34, 9], [-20, 46, 13]]) H.anchored(x, z, l, w);
      return { rig: 'anchor', start: { x: 48, z: 96, h: 340, kn: 3, lever: 0.3 }, goal: { type: 'anchor', min: 4, max: 8, scope: 4, hold: 45 } };
    },
  },
  {
    id: 'lads', venue: 'moon', title: 'Only dudes', place: 'Strunjan, on a buoy in Moon Bay', diff: 1, time: 'golden', wind: wind(158, 4, 6), par: 200, crew: 'lads', social: true,
    goal: 'Five men, one boat, no girls. Cheer them up until the whole boat shouts Hell yeah.',
    brief: 'Somebody was in charge of the invitations. The speakers are huge, the vodka is cold, the evening is perfect and nobody came.',
    how: ['They put on a sad song. Music (M) puts on something happier.', 'Raise a toast (N). It helps a little every time.', 'Push somebody overboard (K), in a friendly way, and call them back (B).', 'Once spirits are up they dance. Keep going until the bar is full.'],
    titles: ['', 'Better than nothing', 'Not bad for five men', 'Who needs girls?'],
    setup(H, b, { wind: w }) {
      H.moorings([[30, 6], [78, 14], [22, 40], [66, -8], [46, 50], [84, 40]], [0], w - 5); const bu = H.buoys[0], h = w * Math.PI / 180, d = b.loa / 2 + 1.2;
      return { rig: 'buoy', lines: ['buoy'], start: { x: bu.x - Math.sin(h) * d, z: bu.z + Math.cos(h) * d, h: w }, goal: { type: 'cheer', hold: 5 } };
    },
  },
  {
    id: 'buoy', venue: 'moon', title: 'Buoy under sail', place: 'Strunjan, Moon Bay moorings', diff: 3, time: 'midday', wind: wind(165, 9, 12), par: 150, sail: true, noEngine: true,
    goal: 'Pick up the free buoy under sail, then drop the sails.',
    brief: 'A jugo comes down off the cliffs and the engine stays off. Your brake is the wind: point at it and she stops.',
    how: ['Sail to a spot one and a half boat lengths downwind of the buoy.', 'Turn into the wind and let the sheets go. She is light, so she loses way fast. Trim in for a second if you need another push.', 'Arrive at walking pace with the buoy just off the bow, then send the bow line to it.', 'Too fast? Bear away, go round, try again. Nobody minds.'],
    setup(H, b, { wind: w }) {
      H.moorings([[30, 6], [78, 14], [22, 34], [66, -8], [46, 50], [84, 40]], [0], w - 5); const bu = H.buoys[0];
      return { rig: 'buoy', start: { x: bu.x + 33, z: bu.z + 36, h: 312, kn: 2.6, main: 1, jib: 1, sheet: 0.7 }, goal: { type: 'buoy', x: bu.x, z: bu.z, sailsDown: true, hold: 2 } };
    },
  },
  {
    id: 'dead', venue: 'pierN', title: 'Dead engine', place: 'Izola, seaward side of the town pier', diff: 4, time: 'golden', wind: wind(290, 8, 11), par: 150, sail: true, noEngine: true,
    goal: 'The outboard has quit. Sail her alongside the town pier, port side to.',
    brief: 'One approach on a close reach with half of Izola out for a walk, and all the speed has to be gone by the time you touch.',
    how: ['Close reach towards the near end of the pier.', 'Ease the sheets to slow down, trim in to speed up. Drop the jib early if you are fast.', 'Two lengths off, luff up parallel to the stone and let everything flap.', 'Midship or bow line first, then drop the main.'],
    setup(H, b) {
      const x = -35.4 + off(b), z = -18;
      return { rig: 'alongside', start: { x: x + 40, z: z + 34, h: 312, kn: 2.6, main: 1, jib: 1, sheet: 0.7 }, goal: { type: 'berth', x, z, h: 0, tolLon: 8, tolLat: 0.9, lines: [['bow', 'mid', 'bspring'], ['stern', 'sspring', 'mid']] } };
    },
  },
  {
    id: 'daysail', venue: 'marina', title: 'Out for a sail', place: 'Marina Izola, the bay and back', diff: 2, time: 'midday', wind: wind(315, 11, 14), par: 1400, sail: true, trim: true, far: true,
    goal: 'Leave pier C, motor out between the breakwaters, hoist the sails, round two marks and come home.',
    brief: 'A maestral, a clean horizon and nowhere to be. The crew trims the sails unless you take the sheets yourself.',
    how: ['Let the lines go, head north between the pier ends, then follow the inside of the breakwater east and round its light.', 'Go out westwards between the red and green buoys. Hoist the main and the jib, then put the engine in neutral.', 'She will not sail closer than about 40 degrees to the wind, so tack up to the white mark. Leave it to port and reach across to the red one.', 'Run home, drop the sails once you are inside, and keep it slow.'],
    setup(H, b) {
      const x = H.headXB + off(b), z = H.zB, w = H.L(...CUPS.white), r = H.L(...CUPS.red), G = H.L(126.9, -159.6), R = H.L(140.3, -198.3), A = H.L(262, -115); H.populate(); H.mark('White mark', ...w, '#f4f4f0'); H.mark('Red mark', ...r, '#d5302a');
      return { rig: 'alongside', lines: ['bow', 'stern'], start: { x, z, h: 0 }, goal: { type: 'course', hold: 0, steps: [
        { kind: 'free', label: 'Let go the lines' }, { kind: 'gate', x: G[0], z: G[1], to: R, label: 'Out between the buoys' }, { kind: 'sail', label: 'Main and jib up, engine in neutral' },
        { kind: 'gate', x: w[0], z: w[1], to: [w[0] + 40, w[1] - 60], label: 'Round the white mark, leave it to port', mark: 0 }, { kind: 'gate', x: r[0], z: r[1], to: [r[0] - 60, r[1] + 20], label: 'Round the red mark, leave it to port', mark: 1 },
        { kind: 'gate', x: G[0], z: G[1], to: R, label: 'Back in between the buoys' }, { kind: 'area', x: A[0], z: A[1], r: 48, max: 1.6, sailsDown: true, label: 'Sails down inside, below 3 knots' }] } };
    },
  },
  {
    id: 'cans', venue: 'race', title: 'Round the cans', place: 'Off Piran, three marks', diff: 3, time: 'golden', wind: wind(302, 13, 18), par: 450, sail: true, noEngine: true, trim: true, far: true,
    goal: 'One lap of the triangle under sail: windward mark, wing mark, then back across the line.',
    brief: 'The evening race off the point. Nobody remembers who won, everybody remembers who hit the mark.',
    how: ['Beat up to the windward mark. Bear away in a gust if she loads up, luff when it fades.', 'Dark water is a gust. Sail towards it.', 'Leave every mark to starboard. Bear away, then gybe at the wing mark.', 'Ease the sheets as you bear away, or let the crew do it.'],
    setup(H, b) {
      const w = CUPS.windward, g = CUPS.wing, r = CUPS.leeward; H.mark('Windward mark', ...w, '#f2b01e'); H.mark('Wing mark', ...g, '#f4f4f0'); H.mark('Leeward mark', ...r, '#d5302a');
      return { rig: 'alongside', start: { x: r[0] + 6, z: r[1] + 22, h: 285, kn: 3.6, main: 1, jib: 1, sheet: 0.85 }, goal: { type: 'course', hold: 0, steps: [
        { kind: 'gate', x: w[0], z: w[1], to: [w[0] - 50, w[1] + 34], label: 'Windward mark, leave it to starboard', mark: 0 }, { kind: 'gate', x: g[0], z: g[1], to: [g[0] - 8, g[1] - 60], label: 'Wing mark, leave it to starboard', mark: 1 }, { kind: 'gate', x: r[0], z: r[1], to: [r[0] + 50, r[1] - 40], label: 'Across the line at the red mark', mark: 2 }] } };
    },
  },
  {
    id: 'coasthop', venue: 'marina', title: 'Coast hop', place: 'Izola to Piran', diff: 3, time: 'golden', wind: wind(52, 13, 18), par: 3300, sail: true, trim: true, far: true,
    goal: 'Sail from Izola past the Strunjan cliffs, round the point at Piran and tie up inside the harbour.',
    brief: 'Four nautical miles with a burja behind you, at true scale. Use fast forward while nothing is happening, and go back to normal speed when something is.',
    how: ['Bear away along the coast. Stay a couple of hundred metres off Cape Ronek, it is shallow close in.', 'Give the lighthouse on Punta a wide berth, then harden up towards the harbour.', 'Engine on, sails down before the entrance. The green light is on the customs pier.', 'The burja sets you onto the inside of the customs pier, so stop level with a free stretch and let it.'],
    setup(H, b) {
      const s = H.L(-120, -420), g1 = H.L(-2811, -660), g1b = H.L(-2811, -1700), g2 = H.L(-6870, 545), g2b = H.L(-7700, 700), r1 = H.L(-6522.8, 978.3), r2 = H.L(-6484.9, 984.2), m = H.L(-6430, 950);
      return { rig: 'alongside', start: { x: s[0], z: s[1], h: 283, kn: 5, main: 1, jib: 1, sheet: 0.4 }, goal: { type: 'course', hold: 0, steps: [
        { kind: 'gate', x: g1[0], z: g1[1], to: g1b, label: 'Past Cape Ronek, clear of the shallows' }, { kind: 'gate', x: g2[0], z: g2[1], to: g2b, label: 'Round Punta, the point of Piran' }, { kind: 'gate', x: r1[0], z: r1[1], to: r2, label: 'Into the harbour between the red and the green light' },
        { kind: 'moored', x: m[0], z: m[1], r: 105, lines: 2, label: 'Alongside in Piran, two lines ashore, sails down' }] } };
    },
  },
  {
    id: 'alaya', venue: 'portoroz', title: 'Nine o\'clock, everybody drunk', place: 'Marina Portorož, after sunset', diff: 2, time: 'dusk', wind: wind(300, 5, 7), par: 330, night: true,
    goal: 'Bring her into Marina Portorož after sunset and tie up. Then the night goes on ashore, at Alaya.',
    brief: 'The sun is gone, the wine is gone, and somebody has just said Alaya. Nobody aboard is fit to park a boat, so it is you.',
    how: ['The entrance is dead ahead, 25 metres wide. Under four knots, there are 700 boats in there.', 'Inside, turn south past the pier head into the wide part of the basin.', 'The guest pontoon sticks out from the far shore. Lay her along its south side, port side to.', 'Two lines on, engine in neutral. The car is right behind the pontoon.'],
    setup(H, b) {
      const g = H.L(-4284, 3283), g2 = H.L(-4288, 3309), x = H.guest.x, z = H.guest.z + 0.18 + b.beam / 2, st = H.L(-4385, 3270); H.populate([]);
      return { rig: 'alongside', clear: [[x, z, b.loa * 1.2], [...H.L(-4280, 3296), 14], [...H.L(-4262, 3304), 10]], start: { x: st[0], z: st[1], h: 98, kn: 2.4 }, goal: { type: 'course', x, z, hold: 0, steps: [
        { kind: 'gate', x: g[0], z: g[1], to: g2, label: 'In through the entrance' },
        { kind: 'moored', x, z, r: 13, lines: 2, label: 'Alongside the guest pontoon, two lines ashore' }] } };
    },
  },
  {
    id: 'bora', venue: 'marina', title: 'Bora at dusk', place: 'Marina Izola, last free berth on pier B', diff: 5, time: 'dusk', wind: wind(53, 20, 30, { shift: 10 }), par: 130,
    goal: 'Get into the last free berth before dark, in a burja gusting 30 knots.',
    brief: 'Cold wind off the Karst, short gusts, dark patches racing over the water. Commit or go round.',
    how: ['Watch the water. Dark patches are gusts, and they arrive downwind.', 'The finger is on your downwind side, so let it catch you. Better the fenders than the neighbour.', 'Speed is steering. Slow down only when the bow is between the boats.', 'Windward line first, engine still pushing.'],
    setup(H, b) {
      const s = H.slots.AS1W; H.populate([s.id], 0.95);
      return { rig: 'alongside', start: { x: -24, z: H.fairZ, h: 272, kn: 2 }, goal: { type: 'berth', x: s.x, z: s.z, h: 0, tolLon: 1.7, tolLat: 0.75, lines: [['bow', 'bspring', 'mid'], ['stern', 'sspring', 'mid']] } };
    },
  },
  {
    id: 'burja', venue: 'moon', title: 'The burja is coming', place: 'Off the Strunjan cliffs', diff: 0, time: 'burja', wind: wind(50, 44, 68, { shift: 9, rise: { wind: 6, after: 45, over: 28 } }), free: true, far: true, trim: true,
    goal: 'No task and no clock. Get the sails down in time and keep her off the cliffs.',
    brief: 'Blue sky, light air, everybody half asleep. But there is a wall of cloud sitting on the Karst, and in under a minute it all comes down the hill at once.',
    how: ['You have about 45 seconds of lovely sailing. Drop the main before the white line on the water reaches you.', 'The burja blows straight onto the cliffs. Engine on, bow into it, and claw out to sea.', 'With sea room you can turn and run west with it, round Punta and into the lee behind Piran.', 'Gusts come in lumps. Dark, smoking water is the next one.'],
    setup(H, b) { const s = H.L(-2950, -960); return { rig: 'alongside', start: { x: s[0], z: s[1], h: 320 - H.frame.rot, kn: 3, main: 1, jib: 1, sheet: 0.6 }, goal: { type: 'free' } }; },
  },
  {
    id: 'neverin', venue: 'race', title: 'Neverin', place: 'Off Piran, in a summer storm', diff: 0, time: 'storm', wind: wind(245, 38, 52, { shift: 12 }), free: true, far: true, trim: true,
    goal: 'No task and no clock. Ride it out, or run for Piran.',
    brief: 'Ten minutes ago people were swimming. Now the sky over Savudrija is black, the sea is up and the beer is still cold.',
    how: ['Keep the bow or the stern to the big ones. Beam on is how people end up swimming.', 'Bare poles and the engine are plenty. A scrap of jib if you want to surf.', 'The rocks under Punta are to leeward. Piran harbour is behind them, and it is calm in there.'],
    setup(H) { H.mark('Red mark', ...CUPS.leeward, '#d5302a'); return { rig: 'alongside', start: { x: -40, z: 60, h: 245 - H.frame.rot, kn: 2 }, goal: { type: 'free' } }; },
  },
  {
    id: 'mayday', venue: 'race', title: 'Five girls, one rescue', place: 'Off Piran, wind getting up', diff: 3, time: 'storm', wind: wind(245, 19, 27, { shift: 10 }), par: 420, far: true, trim: true, crew: 'lads',
    goal: 'A boat has turned over off Punta and five girls are in the water. Fetch them, all five.',
    brief: 'Five men, one boat, no girls. And then the radio says: five girls in the water off Punta, who is closest? You are closest.',
    how: ['Go to the arrow. The hull is red and upside down, they are sitting on it.', 'Stop within fifteen metres, a little upwind, and let her drift down to them. They jump by themselves.', 'Engine in neutral when somebody is close. The crew throws the ring and pulls them to the ladder.', 'Do not hit the wreck, and do not lose your own people.'],
    titles: ['', 'Everybody on board, somehow', 'Heroes, slightly dented', 'Best day of their lives'],
    setup(H) { return { rig: 'alongside', start: { x: -60, z: 80, h: 40 - H.frame.rot, kn: 2 }, cast: { x: 95, z: -95, h: 0.8, ids: ['lana', 'neza', 'zala', 'g1', 'g2'], who: { lana: 'lana', neza: 'neza', zala: 'zala', g1: 'iris', g2: 'vida' } }, goal: { type: 'rescue', hold: 2 } }; },
  },
  {
    id: 'rocks', venue: 'moon', title: 'On the rocks', place: 'Under the Strunjan cliffs, engine dead', diff: 4, time: 'burja', wind: wind(20, 31, 44, { shift: 8 }), par: 300, noEngine: true, far: true, trim: true,
    goal: 'The engine is dead and the wind blows onto the cliffs. Get everybody home, with the boat or without her.',
    brief: 'There is a bottle of sea water in the diesel, or the other way round. The cliffs are two minutes away and they are not moving.',
    how: ['Shift and H calls for help. The boat from Koper needs a good minute, so call early.', 'The anchor may hold her off long enough. Lots of chain.', 'Or get a sail up and try to claw out. It is blowing hard and sails tear.', 'If she goes, she goes. Everybody off, stay together, and wave at the blue light.'],
    titles: ['', 'All safe, boat gone', 'Towed home, a bit shorter', 'Saved, boat and all'],
    setup(H) { const s = H.L(-2950, -700); return { rig: 'anchor', start: { x: s[0], z: s[1], h: 110 - H.frame.rot, kn: 1 }, goal: { type: 'survive', hold: 3 } }; },
  },
  {
    id: 'open', venue: 'marina', title: 'The whole coast', place: 'Koper to Piran', diff: 0, time: 'golden', wind: wind(312, 7, 10), free: true,
    goal: 'No task and no clock. Set your own weather and go where you like.',
    brief: 'Koper, Izola, Strunjan and Piran at true scale, engine and sails, any berth that is empty.',
    how: ['Use the weather settings to make it as easy or as nasty as you want.', 'It is four miles from Izola to Piran and three to Koper. Use fast forward on the long stretches.', 'Lines, anchor, engine and sails all work everywhere.'], far: true, trim: true,
    starts: { basin: 'Marina Izola, under way', berth: 'Marina Izola, tied to pier C', bay: 'Izola bay, under sail', piran: 'Piran harbour', koper: 'Off Koper', moon: 'Moon Bay, under the cliffs' },
    startVenue: { basin: 'marina', berth: 'marina', bay: 'marina', piran: 'piran', koper: 'terminal', moon: 'moon', title: 'race' },
    setup(H, b, opt = {}) {
      const g = { type: 'free' }, w = opt.wind ?? 312, from = opt.from; if (from === 'title') return { rig: 'alongside', start: { x: TITLE[0], z: TITLE[1], h: 222 - H.frame.rot, kn: 3.4, main: 1, jib: 1, sheet: 0.5 }, goal: g }; /* the picture behind the title: past Piran under sail */ H.populate([], from === 'piran' ? 0.8 : 0.6); H.mark('White mark', ...H.L(...CUPS.white), '#f4f4f0'); H.mark('Red mark', ...H.L(...CUPS.red), '#d5302a');
      if (from === 'berth') return { rig: 'alongside', lines: ['bow', 'stern'], start: { x: H.headXB + off(b), z: H.zB, h: 0 }, goal: g };
      if (from === 'bay') { const s = H.L(-60, -330); return { rig: 'alongside', start: { x: s[0], z: s[1], h: (w + 270) % 360, kn: 3, main: 1, jib: 1, sheet: 0.5 }, goal: g }; }
      if (from === 'piran') return { rig: 'alongside', start: { x: -40, z: -10, h: 0, kn: 0.6 }, goal: g };
      if (from === 'koper') return { rig: 'alongside', start: { x: 40, z: 0, h: 0, kn: 1.5 }, goal: g };
      if (from === 'moon') { for (const [x, z, l] of [[-42, -34, 10.5], [88, -28, 12], [66, 34, 9]]) H.anchored(x, z, l, w); return { rig: 'alongside', start: { x: 20, z: 60, h: 350, kn: 1.5 }, goal: g }; }
      return { rig: 'alongside', start: { x: -17.5, z: 14, h: 0, kn: 1 }, goal: g };
    },
  },
];
// Where each exercise is on the coast (world metres) and the wind in its own frame
const SPOT = { first: [-36, 46], finger: [-54, -12], backout: [-66, -12], blownoff: [46, -66], gap: [45, -66], sternto: [-48, -62], anchor: [-30, -62], raft: [45, -62], ferry: [124, -8], pinned: [45, -66], lunch: [20, -40], buoy: [30, 6], dead: [-33, -18], daysail: [-100, -400], cans: [0, 330], coasthop: [-3000, -900], bora: [-57, -12], open: [0, -300], neverin: [-60, 60], burja: [-60, 420], alaya: [-60, -150] };
SPOT.lads = [2, 22]; SPOT.mayday = [90, -90]; SPOT.rocks = [-20, 220];
for (const s of SCENARIOS) { const F = VENUES[s.venue].frame; s.wind.from = ((s.wind.true - F.rot) % 360 + 360) % 360; s.at = F.world(...SPOT[s.id]); s.harbour = VENUES[s.venue].name; }
