# Blue Balls audio

The game loads the files in [manifest.json](manifest.json) after a user gesture. Run `npm start` from the repository root and click the title screen to hear it. Use **M** on the boat to switch the music on and **N** for a toast.

## Music

All ten tracks use the game's 122 BPM clock. The sad track feels half as fast. The music files include four milliseconds of overlap for the crossfade in `Clips.prepare`.

| Scene | Tracks | Bars |
| --- | --- | --- |
| Title (Buoy Oh Buoy) | `music/buoy_loop` | 32 |
| Sailing party | `music/terrace_loop`, `music/saltwater_loop`, `music/buoy_loop` | 24, 24, 32 |
| Sad crew | `music/sad_lads_loop` | 24 |
| Golden hour on board | `music/sunset_loop`, `music/saltwater_loop`, `music/buoy_loop` | 24, 24, 32 |
| Heavy weather | `music/storm_loop` | 24 |
| Drive and Alaya | `club/club_1_loop`, `club/club_2_loop`, `club/club_3_loop` | 40, 24, 24 |
| Alaya dance floor only | `club/club_4_loop` | 32 |

## Effects and voices

The audio was generated with OpenAI Sound, then trimmed, mixed and encoded for the game. The muffled sound outside Alaya comes from the first club track. Short sounds and ambience are mono so the game can position them.

The numbered files in a family are alternatives. The game avoids repeating the last take when several are loaded. The two Slovenian calls use a fictional voice. Other conversations use indistinct chatter under the existing subtitles.

A drink at the drunk stage or above can trigger one of three roars. Water does not trigger a roar. The seven-second cooldown applies across the crew.

Run `node test/sound.mjs` to check paths, cue coverage, tempo metadata and the 12 MB budget. The browser falls back to the original procedural sounds when recordings are unavailable.
