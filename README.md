# Simoom

Bubble Trouble in first person, on a desert planet, made for phones. Bubbles of spice gas burst out of the sand and bounce around you. Your harpoon line splits them in two until nothing is left. Every bounce drums on the sand, and drums call the worm.

![Simoom](preview.jpg)

Play it at https://flwe.nl/simoom/. Every push to `main` publishes it (`.github/workflows/publish.yml`), without `tools/`, `README.md` and `package.json`.

Static files, no build step. Run with `npm start` and open http://localhost:3015.

| Part | How it works |
| --- | --- |
| Bubbles | Every size has its own bounce height and speed. Halves leave to the left and right of the shot, never straight at you. Rings on the sand show where they land and close when they do. |
| Line | The whole line pops bubbles, not only the tip. The next one is ready when it comes back. |
| Worm | Takes the place of the clock. Bounces and time fill the ridge at the top. It bites a circle of sand and swallows bubbles whole. Rock is safe, a thumper picks the place. |
| Sight | Spice fills it. Slows the world and draws the path of every bubble. |
| Levels | 24 in four regions, three marks each, a boss per region, and endless waves after the first region. |
| Growth | Six upgrades, paid with spice. A lost level still pays. |
| Touch | Left thumb walks, right thumb looks, a tap shoots. The hook button shoots and aims while held. Left-handed layout in the settings. |
| Mouse, keys | WASD, mouse, click, E is the Sight, Q plants a thumper, P pauses. |

## Files

- `src/data.js` levels, bubbles, upgrades (balance lives here); `src/sim.js` the game without graphics; `src/save.js` progress
- `src/gfx.js` renderer, sky colours, the sand's memory (craters, steps, spice), bloom and grading; `src/world.js` dunes, rocks, fence, landmarks; `src/models.js` bubbles, harpoon, worm; `src/geo.js` shapes; `src/fx.js` dust, rings, paths
- `src/audio.js` all sound and music, made in code; `src/input.js` touch, mouse, keys; `src/main.js` camera and screens

## Tools

- `npm test` lets three bots of different skill play every level, with the speed and blind spots of a thumb on glass
- `node tools/touch.mjs` checks every control with real touches in a phone-sized browser
- `node tools/soak.mjs` runs all levels in the browser with random input and reports errors and the heaviest frame
- `node tools/listen.mjs` fires every sound and measures level and pitch balance
- `node tools/scene.mjs <dir> [name...]` stages single moments (worm, bosses, menus) and takes pictures; `node tools/shot.mjs <dir> <level>` does it for a level
- `?dev` in the address exposes `window.S`

Library in `vendor/`: three.js r180 (MIT).
