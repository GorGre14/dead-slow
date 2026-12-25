# Blue Balls audio

The game loads the files in [manifest.json](manifest.json) after a user gesture. Run `npm start` from the repository root and click the title screen to hear it. Use **M** on the boat to switch the music on and **N** for a toast.

## Music

Recorded music plays only at Alaya: `club/club_1_loop` to `club/club_4_loop` on the dance floor, 122 BPM in whole bars, and `club/door_muffled_loop` from outside as the car gets close. Everywhere else, in the menu, on the boat and during the drive, Gregor prefers the game's own music, which is made by code in `js/tunes.js` and `js/night/music.js`.

The six generated tracks for the menu and the boat are in the git history at commit 76e90f7. A track plays again as soon as its file and its line in the manifest are back.

## Effects and voices

The audio was generated with OpenAI Sound, then trimmed, mixed and encoded for the game. Short sounds and ambience are mono so the game can position them.

The numbered files in a family are alternatives. The game avoids repeating the last take when several are loaded. The two Slovenian calls use a fictional voice. Other conversations use indistinct chatter under the existing subtitles.

A drink at the drunk stage or above can trigger one of three roars. Water does not trigger a roar. The seven-second cooldown applies across the crew.

Run `node test/sound.mjs` to check paths, cue coverage, tempo metadata and the 12 MB budget. The browser falls back to the original procedural sounds when recordings are unavailable.
