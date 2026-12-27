# Vector Siege for mobile

**[Play Vector Siege](https://smanley.github.io/blocks/)** · [Desktop](https://smanley.github.io/blocks/desktop/) · [Mobile](https://smanley.github.io/blocks/mobile/)

[Game design](docs/game-design.md) · [Engine and testing](docs/engineering.md) · [Version history and future plans](docs/history.md)

The mobile edition branched from desktop v1.3.0. This release is v1.4.0-mobile.1. The original LAN game stays on port 4173. The mobile copy uses port 4174. To compare the same random castle, use the same hash in both URLs, for example `#random-8-1234abcd`.

The mobile build runs at 60 fixed physics steps per second with four solver iterations per step. It limits catch-up to two steps per frame to keep input responsive under load. Under severe load the simulation can slow down. Desktop v1.4.0 and this release share castles, win conditions and game modes. Impacts and collapses can play out differently.

Moving 3D objects render at up to 1.5 times CSS resolution with a 900,000 pixel limit. The terrain retains its original detail. Larger touch controls leave clearance for the camera cutout and home indicator.

The game runs in a browser with WebGL 2 and WebAssembly. To play offline, follow the build instructions below and open `dist/index.html`. It includes the fonts, code and physics engine.

On a touchscreen, drag anywhere on the playfield to adjust aim in any direction, or tap the castle to aim directly. Lift and reposition your thumb to continue a drag. Tap **Fire** to shoot. With a mouse, aim at the castle and click to shoot. The arrow keys aim, Space fires, and R restarts the stage. The question mark opens help and pauses play.

Win by reaching the damage target shown above each castle. Each stone scores once, when it or one of its fragments travels more than 0.48 m from its starting position. A shot through an opening can miss the structure entirely.

## Game modes

Use the **Campaign** and **Random** buttons in the upper right. Switching modes starts a fresh round.

### Random

Each [random run](https://smanley.github.io/blocks/mobile/#random) has eight stages. Each castle is wider and taller than the last, with more stones. The generator varies the placement of towers, arch sizes, window openings, parapets and masonry joints. After the first two stages, each pair of stages includes one connected castle and one line of freestanding towers. The seed determines which comes first. The towers increase from three to five to seven. Some layouts include a single green wall in front. The seven towers always stand alone.

- Win by moving over 50% of the original stones on stage one, at least 65% on stage two and at least 75% on stages three through eight.
- **Next stage** continues the run. **New run** after stage eight starts a fresh sequence. Use the stage selector to practice a particular difficulty.
- **Shuffle**, **Reset**, **R** and refreshing the page each generate a new castle at the current stage.
- The browser address includes the stage and seed. Copy it to replay the same castle elsewhere. Shots and damage are reset when opening the link.

### Campaign

Use the selector below the title to switch castles. **Next level** advances through the first three victories. **Play again** returns to the Gatehouse after Five Towers. Reset rebuilds the current level. Each new round starts at zero shots and damage.

| Castle | Damage target | Original stones | Stones needed to win | Suggested target |
| --- | ---: | ---: | ---: | --- |
| [Gatehouse](https://smanley.github.io/blocks/mobile/#level-1) | Over 50% | 282 | 142 | Supports beneath a turret window |
| [High Citadel](https://smanley.github.io/blocks/mobile/#level-2) | At least 65% | 336 | 219 | Piers between the paired windows on the tall towers |
| [Triple Crown](https://smanley.github.io/blocks/mobile/#level-3) | At least 75% | 473 | 355 | Outer wall, twin towers, then the upper keep |
| [Five Towers](https://smanley.github.io/blocks/mobile/#level-4) | At least 75% | 502 | 377 | Masonry above the granite on each separate tower |

The High Citadel has 13 arched windows and a vaulted entrance. The blue granite courses use larger stones with a 65% higher fracture threshold per unit mass. All supports remain movable. The same cannon serves all four levels.

Triple Crown has three freestanding defenses. The green outer wall screens the cyan inner towers, and the arched inner gate shields the violet keep. Aim high to clear the front walls or fire through both gates to reach the base of the keep. Falling debris can hit the next line of defense.

Five Towers has open ground between every pair of towers. Shots can pass through those gaps. Knock out the supports under the lowest windows to bring down the upper floors.

## Development

With Node.js 24 and npm installed, run `npm ci` and then the following commands as needed.

- `npm test` runs the physics checks without a GPU or browser.
- `npm run build` bundles a fresh copy of `dist/index.html`.
- `npm start` builds and serves the game at http://127.0.0.1:4174. Rebuild and refresh after editing.

Run `node scripts/benchmark.mjs` to time three identical 12-shot volleys on random stage eight. Run `node ../blocks-mobile/scripts/benchmark.mjs` from the original checkout for comparison. This measures physics only and excludes rendering.

## Design

- `src/castle.js` defines the courses and convex profiles. The arch is self-supporting. Its wedges, keystone and spandrels have independent colliders.
- `src/random.js` assembles seeded layouts using the same masonry builders. Stage-specific size ranges keep later layouts larger even after shuffling.
- `src/physics.js` uses Rapier at 60 fixed steps per second with lengths in metres and masses in tonnes. Blocks use volume-based mass, friction and gravity. Continuous collision detection is enabled on cannonballs. A strong enough direct hit splits a stone into four pieces. A secondary collision splits it into two. Both preserve the volume and inherit the parent's motion. This is a bounded approximation of brittle fracture. There is no mortar or finite-element stress model.
- `src/masonry.js` maps the same profiles onto instanced geometry. The castle and its fragments use a single WebGL draw call. `src/view.js` handles projection and effects, `src/cannon.js` builds the gun, and `src/landscape.js` paints a cached backdrop.
- `src/main.js` connects controls, scoring and rendering. The game skips physics and rendering while the scene and controls are stationary.

Third-party license notices are embedded in the built HTML.
