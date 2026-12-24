# Dead Slow

A sailboat docking and sailing simulation in the browser, set on the Slovenian coast between Koper and Piran. Built with three.js, no build step.

![Picking up a buoy under sail](docs/sailing.jpg)

## What is in it

- **The coast from Koper to Piran**, built from open map data: harbours, piers, houses, cliffs, church towers, port cranes and moored boats.
- **19 exercises**: Izola, Piran, Strunjan and Koper, a trip from Izola to Piran, and free sailing along the whole coast.
- **Four boats**: Blue Balls, a light 8 m sport boat, and three larger yachts of 28, 38 and 46 feet.
- **Boat handling**: wind and gusts, leeway, prop walk, mooring lines, fenders, anchor and chain, sails, and damage with a repair bill.
- **A party on board**: the crew dances to the music, drinks, smokes, tells jokes, raises a toast, jumps in from the rail, swims around the boat and climbs back up the ladder. There are two loudspeakers far too big for the boat, vodka and wine straight from the bottle, Laško in bottles and cans, and Havana Club poured into cola with ice and lime (`js/drinks.js`). Black foam boxes full of ice stand in the cockpit, under sail everybody sits on the high side with their feet over the water, and at anchor Captain Toni lies on the foredeck with wine and a jar of olives. Shirts and shorts are cut from the bodies themselves (`js/tailor.js`). Hands close around whatever they hold: glass, bottle, cigarette or e-cigarette.
- **Two crews**: the whole party of nine, dressed for the sun or, in the evening and in a burja, in jumpers and sailing jackets (Captain Toni in red bib trousers), or only dudes, who are sad because no girls came. In the exercise of that name you cheer them up.
- **A crew** that throws lines, holds fenders, hoists sails and makes fun of Captain Toni. He says the boat is named after her two round blue fenders.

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

An automatic skipper sails every exercise with several gust patterns, without a browser. To run a single one: `sh test/all.sh pi702 "first" "20"`.

## Good to know

- Boat data, water depths and some building heights are estimates. **The chart is not for navigation.**
- Tested in Chrome. Safari, Firefox and real phones have not been tested yet.

## Credits

- Map data © OpenStreetMap contributors, [ODbL](https://opendatacommons.org/licenses/odbl/)
- Terrain: Mapzen terrain tiles on AWS
- People built with [MakeHuman](http://www.makehumancommunity.org/) (CC0)
- [three.js](https://threejs.org/) (MIT)
