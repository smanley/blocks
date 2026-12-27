# Vector Siege

Open `dist/index.html` directly in a browser with WebGL 2 and WebAssembly. The build includes its fonts, code and physics engine. It works offline and needs no server.

Aim at the castle and click to shoot, or drag to aim on a touchscreen and tap **Fire**. The arrow keys aim, Space fires, and R restores the castle. The question mark opens help and pauses play.

Win by moving more than half the original stones. Each stone scores once, when it or one of its fragments travels more than 0.48 m from its starting position. A shot through an opening can miss the structure entirely.

## Levels

Use the selector below the title to switch castles. **Next level** appears after the Gatehouse falls. **Play again** returns to the Gatehouse after a citadel victory. Reset rebuilds the current level. Each new round starts at zero shots and damage.

| Castle | Original stones | Stones needed to win | Suggested target |
| --- | ---: | ---: | --- |
| [Gatehouse](dist/index.html#level-1) | 282 | 142 | Supports beneath a turret window |
| [High Citadel](dist/index.html#level-2) | 336 | 169 | Piers between the paired windows on the tall towers |

The High Citadel has 13 arched windows and a vaulted entrance. The blue granite courses use larger stones with a 65% higher fracture threshold per unit mass. All supports remain movable. The cannon and scoring rules stay the same.

The original single-level source is tagged `v1.0.0`. An unchanged copy of the original build is available at `dist/v1/index.html` on this host.

## Development

With Node.js 24 and npm installed, run `npm ci` and then the following commands as needed.

- `npm test` runs the physics checks without a GPU or browser.
- `npm run build` bundles a fresh copy of `dist/index.html`.
- `npm start` builds and serves the game at http://127.0.0.1:4173. Rebuild and refresh after editing.

## Design

- `src/castle.js` defines the courses and convex profiles. The arch is self-supporting. Its wedges, keystone and spandrels have independent colliders.
- `src/physics.js` uses Rapier at 80 fixed steps per second with lengths in metres and masses in tonnes. Blocks use volume-based mass, friction and gravity. Continuous collision detection is enabled on cannonballs. A sufficiently high contact impulse per unit mass splits a stone into four convex parts that inherit the parent's motion. This is a bounded approximation of brittle fracture. There is no mortar or finite-element stress model.
- `src/masonry.js` maps the same profiles onto instanced geometry. The castle and its fragments use a single WebGL draw call. `src/view.js` handles projection and effects, `src/cannon.js` builds the gun, and `src/landscape.js` paints a cached backdrop.
- `src/main.js` connects controls, scoring and rendering. The game skips physics and rendering while the scene and controls are stationary.

Third-party license notices are embedded in the built HTML.
