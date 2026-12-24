# Blue Balls

A hell yeah simulator in the browser: a small blue sailing boat, her crew, and the Slovenian coast between Koper and Piran. (The repository keeps its first name, dead-slow.) Built with three.js, no build step.

![Picking up a buoy under sail](docs/sailing.jpg)

## What is in it

- **Just sail**: free mode for when you do not want to fuss. You steer and set the speed, the crew does the sails, the motor and the anchor, nothing breaks, and one button takes you to another place or another weather. `js/mate.js` is the crew, `js/free.js` the buttons; `game.goFree()` starts it.
- **The coast from Koper to Piran**, built from open map data: harbours, piers, houses, cliffs, church towers, port cranes and moored boats.
- **24 adventures**: Izola, Piran, Strunjan and Koper, a trip from Izola to Piran, free sailing along the whole coast, a summer storm off Piran, and a burja that arrives while you sail.
- **Sea and sky**: waves that grow with wind, fetch and shelter, breaking crests, surf, rain, lightning and ten kinds of sky. `js/sea.js` holds the wave model that both the picture and the physics read.
- **The real Port of Koper**: berths, gantry cranes, container stacks, car fields, ore heaps and the cruise quay where the harbour guide puts them, with big ships alongside and at anchor. They are solid.
- **Traffic**: a trip boat, a fishing boat with its gulls, the Venice ferry, the pilot, a tug, a container ship and a pirate party ship. They sound the horn when you are in the way.
- **Piran, Strunjan and Portorož**: Tartini Square with its long white oval, the salt pans and the lagoon of Stjuža with small boats along the channels, the sandy beach and the pines along Obala, and Alaya seen from the water by day. Layout, hotel heights and colours are checked against satellite pictures and street photos.
- **Life ashore**: people stroll, cycle, sunbathe, dance, fish, drink coffee and jump off the quay. Men mow the lawns with a beer and a cigarette, and the one at Izola lighthouse keeps ending up in the sea.
- **Four boats**: Blue Balls, an Elan Express, a light sport boat of 7.8 m, and three larger yachts of 28, 38 and 46 feet.
- **Boat handling**: wind and gusts, leeway, prop walk, mooring lines, fenders, sails, and damage with a repair bill.
- **A boat that rides the waves**: she pitches, slams, planes, surfs and gets knocked flat, the crew hikes out to hold her up, and a careless gybe brings the boom over with a bang.
- **Wreck her**: rocks, quays and ships knock holes in the hull, bend the rudder, drown the engine, tear the sails, bring the mast down and snap the keel off. Without a keel she turns over, and full of water she sinks. The crew bails with buckets and stuffs cushions in the holes, but a big hole wins.
- **Mayday**: people get thrown in, hold on to each other, sit on the upturned hull and complain. Call Koper Rescue and an orange boat comes out, throws a ring, picks everybody up, hands out foil blankets and tows you off if there is still a boat to tow. Two exercises are about nothing else: "On the rocks", and "Five girls, one rescue", where you are the rescue boat.
- **Current, lee and sea bed**: water that sets along the coast, wind shadows under the cliffs, and an anchor that digs into mud and sand but drags through weed.
- **First person**: press `I` and you look through Captain Toni's eyes, with his body under you. Walk the deck, sit on the bench or with your feet over the side, lie down in the sun on the foredeck, hold on when she heels, and go over the wires if you do not. `js/pov.js` is the shared camera and body.
- **Go for a swim**: in first person you jump, dive, backflip or bomb off the rail, or a wave takes you over the side. Swim among the waves, go under and look up at the light, meet the fish and the jellyfish, run out of breath, and climb back up the ladder. If the boat leaves without you, the crew turns round and picks you up, in a storm too. `js/swimmer.js` is the swimming, `js/deep.js` the view below the surface.
- **You are one of the crew**: in first person you drink, smoke, toast, dance and talk nonsense with friends who look at you. The evening builds up: double vision, a deck that sways, slurred words, and too much of it puts you out until a friend wakes you.
- **Your own hands**: in first person you take hold of the rope itself. Pull it in hand over hand, let it slip, or let it fly. Hoist and drop the sails at the mast, throw the anchor from the bow and hold its chain, throw the mooring lines, and yank the starter cord until the motor catches. A sheet that pulls harder than you do runs away with you. Meanwhile a mate holds the course. `js/hands.js` draws the hands, `js/ropework.js` holds the weights and the friction.
- **A party on board**: the crew dances to the music, drinks, smokes, tells jokes, raises a toast, jumps in from the rail, swims around the boat and climbs back up the ladder. There are two loudspeakers far too big for the boat, vodka and wine straight from the bottle, Laško in bottles and cans, and Havana Club poured into cola with ice and lime (`js/drinks.js`). Black foam boxes full of ice stand in the cockpit, under sail everybody sits on the high side with their feet over the water, and at anchor Captain Toni lies on the foredeck with wine and a jar of olives. Shirts and shorts are cut from the bodies themselves (`js/tailor.js`). Hands close around whatever they hold: glass, bottle, cigarette or e-cigarette.
- **A workshop**: day, race and storm sails or a big gennaker, five sail colours, a short or a tall carbon mast, two kinds of foils that lift her out of the water, the waves you want, and 5 to 20 people on board. Every choice changes how she looks and how she sails. `js/workshop.js` holds all of them.
- **Two crews**: the whole party of nine, dressed for the sun or, in the evening and in a burja, in jumpers and sailing jackets (Captain Toni in red bib trousers), or only dudes, who are sad because no girls came. In the adventure of that name you cheer them up.
- **Eyes and ears**: in first person your eyes adjust to the light, the sun dazzles and leaves a mark, spray lands on your face, and every sound comes from where it is made.
- **Recorded sound**: files under `audio/`, listed in `audio/manifest.json`, play as they arrive (`js/mix.js` says which, when and how loud). Whatever is missing is synthesised. `node test/sound.mjs` checks the files and names what is still missing.
- **The night after**: bring the boat into Portorož marina at nine in the evening with everybody drunk, squeeze eight people into a pickup, drive Obala to the Alaya club and stay until sunrise. A road that moves, a patrol car with a radar, a white bar, bottles with sparklers, dancing on the beat until the fireworks go up. `js/night/` holds all of it and loads only when it starts.
- **Showcase**: no instruments and no task, only the coast and the boat. The camera wanders between thirteen places from Koper to Portorož, in changing light and weather, a storm and a burja among them. A touch shows two buttons for three seconds, one to leave and one to go somewhere else (Esc and the right arrow on a keyboard). `js/showcase.js` holds the places and the shots.
- **A crew** that throws lines, holds fenders, hoists sails and makes fun of Captain Toni. He says the boat is named after her two round blue fenders.

![Dancing at Alaya until the fireworks go up](docs/alaya.jpg)
![Hoisting the main with your own hands](docs/hands.jpg)

![The rescue boat takes everybody home in foil blankets](docs/rescue.jpg)

![The container quay and the cruise quay in Koper](docs/koper.jpg)

![The workshop, with twenty people on board](docs/workshop.jpg)

![The title screen, with the party sailing past Piran](docs/menu.jpg)

## Run it

You need Node.js and an internet connection (three.js and the fonts load from the web).

```bash
npm start
```

Then open http://127.0.0.1:8765. Any other plain web server works too. Opening `index.html` straight from disk does not, because browsers block JavaScript modules there.

## Controls

"Just sail" starts at once. "Adventures" holds everything with a story or a task: pick one, then "Cast off", or "Let the skipper show you". Boat, crew, sails and weather can all be changed. The menu lives in `js/ui.js` and `css/menu.css`, the settings in `js/settings.js`; each adventure has a picture in `img/trips`.

| Keys | What they do |
|---|---|
| W / S, Space | engine ahead / astern, neutral |
| A / D, X | helm, midships |
| Q / E | swing the outboard, or bow thruster |
| 1 to 5 | throw a line or take it in, hold to haul (Shift eases, Alt lets go, 0 lets all go) |
| U, J, comma, full stop, T | main, jib, ease, trim, let the crew trim |
| G, H | anchor, heave in |
| M, N | music and dancing, cheers |
| Z, Y | in first person: take a sip, pick another drink (Laško from the bottle or the can, Havana cola, Havana Club, wine, vodka, spritz, water) |
| L, Shift + L | light and smoke a cigarette, swap it for an electric one |
| O | dance, and again for the next move |
| K, B | somebody jumps in, everybody back aboard |
| Shift + H | call for help |
| C, P, V | camera, predicted track, force arrows |
| K, then W, S or X | in first person: jump in, as a dive, a backflip or a bomb |
| W A S D, Space, X | in the water: swim where you look, up, down. Shift swims faster, E climbs the ladder, B calls the boat |
| Shift + O | sunglasses on or off, in first person |
| I | through your own eyes, and back. Mouse looks (click first), W A S D walks once you leave the helm with Enter, E uses or sits, Space holds on, Shift runs, X crouches, arrows look, Tab shows the instruments |
| E or left button (Enter at the helm) | in first person: take hold of the rope, anchor or motor you look at. Hold it down, or press shortly and press again to let go. Mouse towards you pulls (or scroll), right button lets it slip, X lets it fly. Right button at the helm: the mouse moves the tiller. On a touch screen: tap to take hold and to let go, drag down to pull |
| F | fast forward in open water |
| R, Esc | start again, pause |

On a phone every key is a button: drag the lever and the helm, tap the eye to look through your own eyes, walk with the left thumb and look with the right one, and take a rope with the big button and drag down to pull. `?phone=1` shows the phone controls on a computer. A gamepad works too.

**A new action needs a touch button.** One line, once, after the game has started: `game.touch.add({ id: 'bail', label: 'Bail out water', key: 'KeyB', when: g => g.leaking })`. The button presses the key for as long as the thumb is down. The rest is at the top of `js/touch.js`.

## Tests

```bash
npm test
```

`node test/land.mjs` checks the coast `node test/ships.mjs` the big ships and `node test/wreck.mjs` what breaks and what sinks. An automatic skipper sails every exercise with several gust patterns, without a browser. To run a single one: `sh test/all.sh pi702 "first" "20"`. `node test/free.mjs` sails free mode in every place and weather. `node test/workshop.mjs` checks that every choice in the workshop really changes how she sails. `node test/ropework.mjs` checks the work by hand, `node test/seakeeping.mjs` checks the boat in waves, storms, current and at anchor.

## Phones

A phone (`js/device.js`; `?phone=1` tries it on a computer) loads skin and hair at half the size from `img/phone`. On every device the coast, the town and the pictures are dropped from main memory once the graphics card has them (`slim` and `once` in `js/kit.js`), so they cannot be changed afterwards, and a lost graphics context needs a reload. `node test/pack-bodies.mjs` packs newly generated bodies in `js/bodies.js`.

## Good to know

- Boat data, water depths and some building heights are estimates. **The chart is not for navigation.**
- Tested in Chrome. Phone sizes were tested in Chrome with simulated fingers. Safari, Firefox and real phones have not been tested yet.

## Credits

- Map data © OpenStreetMap contributors, [ODbL](https://opendatacommons.org/licenses/odbl/)
- Berths, cranes and anchorages in Koper after the [Port Information Guide 2026](https://www.gov.si/assets/organi-v-sestavi/URSP/Dokumenti/Port-Information-Guide/Port-Information-Guide-2026.pdf)
- Terrain: Mapzen terrain tiles on AWS
- People built with [MakeHuman](http://www.makehumancommunity.org/) (CC0)
- [three.js](https://threejs.org/) (MIT)
