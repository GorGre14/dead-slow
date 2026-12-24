# Dead Slow

A sailboat docking and sailing simulation in the browser, set on the Slovenian coast between Koper and Piran. Built with three.js, no build step.

![Picking up a buoy under sail](docs/sailing.jpg)

## What is in it

- **The coast from Koper to Piran**, built from open map data: harbours, piers, houses, cliffs, church towers, port cranes and moored boats.
- **21 exercises**: Izola, Piran, Strunjan and Koper, a trip from Izola to Piran, free sailing along the whole coast, a summer storm off Piran, and a burja that arrives while you sail.
- **Sea and sky**: waves that grow with wind, fetch and shelter, breaking crests, surf, rain, lightning and nine kinds of sky. `js/sea.js` holds the wave model that both the picture and the physics read.
- **The real Port of Koper**: berths, gantry cranes, container stacks, car fields, ore heaps and the cruise quay where the harbour guide puts them, with big ships alongside and at anchor. They are solid.
- **Traffic**: a trip boat, a fishing boat with its gulls, the Venice ferry, the pilot, a tug, a container ship and a pirate party ship. They sound the horn when you are in the way.
- **Life ashore**: people stroll, cycle, sunbathe, dance, fish, drink coffee and jump off the quay. Men mow the lawns with a beer and a cigarette, and the one at Izola lighthouse keeps ending up in the sea.
- **Four boats**: Blue Balls, a light 8 m sport boat, and three larger yachts of 28, 38 and 46 feet.
- **Boat handling**: wind and gusts, leeway, prop walk, mooring lines, fenders, sails, and damage with a repair bill.
- **A boat that rides the waves**: she pitches, slams, planes, surfs and gets knocked flat, the crew hikes out to hold her up, and a careless gybe brings the boom over with a bang.
- **Current, lee and sea bed**: water that sets along the coast, wind shadows under the cliffs, and an anchor that digs into mud and sand but drags through weed.
- **A party on board**: the crew dances to the music, drinks, smokes, tells jokes, raises a toast, jumps in from the rail, swims around the boat and climbs back up the ladder. There are two loudspeakers far too big for the boat, and vodka and wine straight from the bottle. Hands close around whatever they hold: glass, bottle, cigarette or e-cigarette.
- **A workshop**: day, race and storm sails or a big gennaker, five sail colours, a short or a tall carbon mast, two kinds of foils that lift her out of the water, the waves you want, and 5 to 20 people on board. Every choice changes how she looks and how she sails. `js/workshop.js` holds all of them.
- **Two crews**: the whole party of eight, or only dudes, who are sad because no girls came. In the exercise of that name you cheer them up.
- **A crew** that throws lines, holds fenders, hoists sails and makes fun of Captain Tony. He says the boat is named after her two round blue fenders.

![The container quay and the cruise quay in Koper](docs/koper.jpg)

![The workshop, with twenty people on board](docs/workshop.jpg)

![The start menu, a sea chart of the coast](docs/menu.jpg)

## Run it

You need Node.js and an internet connection (three.js and the fonts load from the web).

```bash
npm start
```

Then open http://127.0.0.1:8765. Any other plain web server works too. Opening `index.html` straight from disk does not, because browsers block JavaScript modules there.

## Controls

Pick an exercise, then "Cast off", or "Watch the skipper" to see it done first.

| Keys | What they do |
|---|---|
| W / S, Space | engine ahead / astern, neutral |
| A / D, X | helm, midships |
| Q / E | swing the outboard, or bow thruster |
| 1 to 5 | throw a line or take it in, hold to haul (Shift eases, Alt lets go, 0 lets all go) |
| U, J, comma, full stop, T | main, jib, ease, trim, let the crew trim |
| G, H | anchor, heave in |
| M, N | music and dancing, cheers |
| K, B | somebody jumps in, everybody back aboard |
| C, P, V | camera, predicted track, force arrows |
| F | fast forward in open water |
| R, Esc | start again, pause |

On a phone, drag the lever and the helm and use the buttons. A gamepad works too.

## Tests

```bash
npm test
```

`node test/workshop.mjs` checks that every choice in the workshop really changes how she sails. `node test/seakeeping.mjs` checks the boat in waves, storms, current and at anchor, `node test/land.mjs` checks the coast and `node test/ships.mjs` the big ships. An automatic skipper sails every exercise with several gust patterns, without a browser. To run a single one: `sh test/all.sh pi702 "first" "20"`.

## Good to know

- Boat data, water depths and some building heights are estimates. **The chart is not for navigation.**
- Tested in Chrome. Safari, Firefox and real phones have not been tested yet.

## Credits

- Map data © OpenStreetMap contributors, [ODbL](https://opendatacommons.org/licenses/odbl/)
- Berths, cranes and anchorages in Koper after the [Port Information Guide 2026](https://www.gov.si/assets/organi-v-sestavi/URSP/Dokumenti/Port-Information-Guide/Port-Information-Guide-2026.pdf)
- Terrain: Mapzen terrain tiles on AWS
- People built with [MakeHuman](http://www.makehumancommunity.org/) (CC0)
- [three.js](https://threejs.org/) (MIT)
