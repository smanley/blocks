# Vector Siege · Engine and testing

[Game design](game-design.md) · [Version history and future plans](history.md) · [Play](https://smanley.github.io/blocks/)

This reference describes [desktop v1.4.0](https://github.com/smanley/blocks/tree/v1.4.0) and [mobile v1.4.0-mobile.1](https://github.com/smanley/blocks/tree/v1.4.0-mobile.1). Relative source links open the edition you are reading.

## Source map

| File | Responsibility |
| --- | --- |
| [castle.js](../src/castle.js) | Stone profiles, courses, arches, windows, battlements, watchtowers and the four fixed layouts |
| [random.js](../src/random.js) | Seeded generation, dimensions, tower plans, curtain walls and optional front defense |
| [physics.js](../src/physics.js) | Ballistics, Rapier world, contact events, fracture, displacement and cleanup |
| [main.js](../src/main.js) | Route selection, round lifetime, controls, help, frame timing, score and victory |
| [view.js](../src/view.js) | Cameras, framing, world-to-screen projection, balls, pennants, recoil and effects |
| [masonry.js](../src/masonry.js) | Instanced geometry, the edge shader and per-stone transforms |
| [cannon.js](../src/cannon.js) · [landscape.js](../src/landscape.js) | Moving gun parts and cached terrain |
| [index.html](../src/index.html) · [style.css](../src/style.css) · [sound.js](../src/sound.js) | Controls, status, responsive layout, fonts and synthesized sounds |
| [build.mjs](../build.mjs) · [package.json](../package.json) | esbuild bundling, dependency versions and local preview |

### Round lifetime

`initPhysics()` loads Rapier before the first round. `loadLevel()` resolves the URL to a layout, prepares the view and resets the round. A reset releases the old event queue and world, creates a new `Siege`, resets aim to (0, 6.84), clears sparks and the time accumulator, and updates the display.

The frame loop runs on `requestAnimationFrame`. The ready castle starts at rest. The first accepted shot activates physics. Each active frame adds bounded elapsed time to an accumulator and advances the world in fixed increments. Impact events feed sound and sparks. Once the balls have expired and all stones sleep, physics stops stepping. Input and resize can still trigger a redraw. Help pauses simulation and blocks firing.

## Masonry and level construction

Coordinates are in metres. X points right, Y up and positive Z toward the player. The floor is at Y = 0. Every original masonry piece is a dynamic rigid body, including granite and flag-bearing stones.

A level supplies `name`, `blocks`, `goal` and `hint`. Set `strict` for a strictly greater target. Wide or tall layouts also provide `halfWidth` and `height` for camera framing and aim limits. Generated levels include `layout` with the value `fortress` or `towers`.

| Primitive | Construction rule |
| --- | --- |
| `prism` and `box` | Store a center, depth, kind and four counterclockwise local XY corners. Extrude along Z. Rectangles use box colliders. Wedges and other tapered profiles use convex hulls. The rendered outline uses those same corners. |
| `course` | Divide a given span in proportion to a list of lengths. Alternating a full row with a half-block offset lets one stone bridge several stones below it. |
| `arch` | Build an odd number of radial wedges. Extend the central keystone inward. Fill the spaces between the outer curve and the sides with individual spandrel stones. |
| `arcade` | Divide a span into openings with two independent jambs per opening. A strike between windows can remove support from both arches. |
| `crown` | Flare the supporting corbels, add a cap course and leave gaps between the raised teeth. Optionally mark the middle tooth as a pennant support. |
| `watchtower` | Start with two granite courses, stagger the shaft, step the window stories inward, then add the crown. Width includes the projecting battlements so adjacent towers stay separate. |
| `fitSection` and `separateJoints` | Scale heights and local vertices together. Random layouts and Five Towers shrink local XY profiles by a factor of 0.9995 to reduce initial contact spikes. |

**Construction limits.** Use convex quadrilaterals with positive depth. Keep arches supported by real bodies. The engine models dry contact, friction and impact failure. There is no mortar, continuous stress field, fatigue or scripted collapse. A keystone has a different shape and mass but no special damage multiplier. Three pennant meshes are available. Only the support stone contributes to scoring.

### Random generator

The shared URL format is `#random-<stage>-<eight hexadecimal digits>`. Opening `#random` generates a stage-one seed. Direct links, stage selection and history navigation can recreate a layout. An initial browser reload of a seeded page draws a fresh seed and replaces the URL. In-game navigation updates the URL and rebuilds the level together so a rapid stage change uses the latest seed.

[The generator](../src/random.js) combines a 32-bit seed with the one-based stage. It uses local integer state so the layout is independent of the number of sparks, sounds or previous shots. For exact reproduction, record the release, seed and stage. A change in the order of random draws can change every later choice.

- The nominal half-span is `10.35 + 1.42 × stage` plus a draw in [0, 0.4). The maximum height is `9.5 + 0.95 × stage` plus a draw in [0, 0.38). Separate bands keep successive stages larger across shuffles.
- Connected layouts vary the gate, tower positions, staggered joints and windows. Stages five and above add a second tower on each side. Connected stages four through eight have one forward wall at Z = 4.3.
- Starting at stage three, bit 0 of the seed chooses the three-tower stage, bit 1 chooses the five-tower stage and bit 2 chooses the seven-tower stage. A set bit selects the odd stage in its pair. The other stage gets the connected layout.
- Tower lines reserve 1.7 to 2.2 m between neighboring towers. Width weights share the remaining span. One tower reaches full height, while the others reach 68% to 97% of it. Only stages four and six put a front wall ahead of a detached line.

**Reference run.** Open each link directly to reproduce these v1.4 layouts with seed `00000000`. Counts include the front wall. The total changes with other seeds.

| Stage | Layout | Front wall | Stones | Required |
| --- | --- | --- | ---: | ---: |
| [1](https://smanley.github.io/blocks/#random-1-00000000) | Fortress | No | 158 | 80 |
| [2](https://smanley.github.io/blocks/#random-2-00000000) | Fortress | No | 202 | 132 |
| [3](https://smanley.github.io/blocks/#random-3-00000000) | Fortress | No | 260 | 195 |
| [4](https://smanley.github.io/blocks/#random-4-00000000) | Three towers | Yes | 366 | 275 |
| [5](https://smanley.github.io/blocks/#random-5-00000000) | Fortress | Yes | 426 | 320 |
| [6](https://smanley.github.io/blocks/#random-6-00000000) | Five towers | Yes | 531 | 399 |
| [7](https://smanley.github.io/blocks/#random-7-00000000) | Fortress | Yes | 585 | 439 |
| [8](https://smanley.github.io/blocks/#random-8-00000000) | Seven towers | No | 630 | 473 |

Compare [seed 00000007 at stage three](https://smanley.github.io/blocks/#random-3-00000007). Its detached lines appear on stages three, five and seven.

## From aim to collapse

### Ballistics

The camera looks down the negative Z axis from (0, 5.6, 36). Pointer coordinates project onto the plane Z = 1.2. The gun pivots at (0, 2.6, 29.6). `aimAt` refines a low trajectory four times to account for the muzzle offset and gravitational drop. The ball starts 4.1 m along the firing direction. The aim plane explains why near walls intercept shots intended for a distant tower.

| Setting | Current value |
| --- | --- |
| Gravity | 9.81 m/s² downward |
| Ball radius and speed | 0.65 m and 54 m/s |
| Ball density / friction / restitution | 7.8 t/m³ / 0.5 / 0.16 |
| Stone density / friction / restitution | 2.3 t/m³ / 0.78 / 0.06 |
| Stone angular damping / ground friction | 0.1 / 0.88 |
| Reload / ball lifetime | 1.08 s / 6 s of simulation time |
| Ball pool | Six visuals, enough for overlapping shots at the maximum firing rate |
| Aim limits | At least ±19 m horizontally, from 0.24 m up to at least 15 m vertically. Larger layouts extend the limits. Keyboard speed is 12 m/s per axis. |

Continuous collision detection is enabled on balls with one maximum CCD substep. The larger a stone's volume, the more mass it carries and the greater the impulse needed to break it.

### Contacts and fracture

1. Rapier steps the world. The game estimates impulse from total contact force magnitude times the fixed timestep.
2. A ball's first contact with impulse above 1 in simulation units queues the impact effect and enables fracture. This protects unhit arches from compression impulses while settling. It does not freeze the masonry.
3. An ordinary stone breaks above `mass × 8.5`. Granite needs `mass × 8.5 × 1.65`. The lower contact-event reporting threshold is a filter. Crossing it alone does not break a stone.
4. Collect affected handles, then fracture each parent once after processing the events. A four-piece break splits the depth into two slabs and cuts them on different diagonals. A two-piece break makes one cut through the full depth. The parts tile the parent profile, including wedges.
5. Transform each part into the parent's current pose and inherit its angular velocity and the velocity at the part's center of mass. Remove the parent. Chips can collide, support other stones and cause further damage. They cannot split again.

### Motion and scoring

Each original gets a shared `source.moved` flag. All descendants keep it. Each chip's rest position is its offset in the original, unrotated layout. A qualifying movement of any descendant sets the flag permanently.

```text
displaced = dx² + dy² + dz² > 0.48²
strict target   = floor(originals × goal / 100) + 1
inclusive target = ceil(originals × goal / 100)
display percent = floor(1000 × scored / originals) / 10
won = scored >= target
```

The displacement is straight-line distance from rest, independent of path length. A wobble can add no points even if it travels a long path. A scored parent cannot score again on fracture. Balls expire after six seconds and bodies below Y = −10 are removed. Reset releases the Rapier event queue and world.

## Rendering, input and performance

The background canvas caches terrain, sky and the perspective grid. Three.js renders the castle, balls and pennants with a perspective camera. It then clears depth and draws the cannon through a separately framed camera. The projectile blends out of the muzzle framing over 0.24 seconds. The front canvas handles sparks and a 0.16-second flash. The sight is an SVG overlay.

[The masonry shader](../src/masonry.js) maps a unit box onto four profile corners. Per-instance transforms place and rotate it. Screen-space derivatives soften the edges and add a halo. Original depth determines the tier color, so flying pieces keep the tier's tint. The castle and fragments share **one instanced draw**. The gun, flags and balls have separate draws. Reserving four instances per original bounds the masonry pool. Larger levels replace undersized buffers.

The gun merges surfaces and line segments for each moving part. Orbitron and IBM Plex Mono ship with the build. Web Audio generates filtered noise for the cannon and impact using different envelopes. Sound starts with a user action and can be muted.

| Setting | [Desktop](https://github.com/smanley/blocks/blob/v1.4.0/src/physics.js) | [Mobile](https://github.com/smanley/blocks/blob/v1.4.0-mobile.1/src/physics.js) |
| --- | --- | --- |
| Fixed simulation rate | 80 Hz | 60 Hz |
| Solver iterations per step | 6 | 4 |
| Contact natural frequency | 60 | 42 |
| Elapsed time admitted per frame | At most 0.1 s | At most two fixed steps |
| Direct ball fracture / secondary fracture | 4 / 4 pieces | 4 / 2 pieces |
| 3D resolution | Up to 2× CSS size per axis | Up to 1.5× per axis and 900,000 pixels total |
| Landscape / effects | Up to 2× / 2× | Up to 2× / 1× |

Mobile limits catch-up work to keep input responsive. Under heavy load simulation time can fall behind wall time. It skips uploads of unchanged stone transforms on aim-only frames, limits buffer uploads to occupied instances and avoids clearing an empty effects layer. Both builds retain antialiasing. In an earlier WebKit check, disabling it left the terrain visible while the castle and cannon disappeared.

### Mobile input decisions

[Mobile controls](https://github.com/smanley/blocks/blob/v1.4.0-mobile.1/src/main.js) capture one aiming pointer. Relative movement uses the same metres-per-pixel scale on both axes. A movement of at least 3 CSS pixels begins a drag. A shorter movement released in under 350 ms can place the target directly. Clamping the aim after each move lets the player reverse immediately at a limit.

- **Thumb below the castle.** Absolute positioning pinned the sight to the ground. Relative movement keeps the thumb clear of the target.
- **Browser chrome and rotation.** Wait for a stable width and height for 100 ms and defer resizing during a drag. Orientation changes cancel a drag because the axes have changed. The body and canvases share the measured dimensions.
- **Rapid fire.** The button stays receptive to touch during cooldown and reports its state through `aria-disabled`. Touch end suppresses browser defaults and fires only on release over the button when ready. The simulation checks the cooldown for every input path.
- **Reach and visibility.** Safe area insets protect controls. The layout responds to the size of the play area. Test portrait, landscape and two-thumb play.

## Reproduce and test

Use Node.js 24 and npm in a checkout of either source branch. [The build](../build.mjs) embeds the application, Rapier WebAssembly, fonts and third-party notices in `dist/index.html`. Open it locally or serve the directory. No backend is needed.

```sh
npm ci
npm test
npm run build
npm start
```

`npm start` rebuilds once and serves loopback on port 4173 for desktop or 4174 for mobile. Rebuild after edits. For LAN play, serve only the built directory. For example, run this from the desktop checkout with `LAN_IP` set to the host's LAN address. Use 4174 from a separate mobile checkout.

```sh
python3 -m http.server 4173 --bind "$LAN_IP" --directory dist
```

### Automated checks

[Siege tests](../tests/siege.test.js) cover thresholds, settlement, openings, reload, fracture mass, upward transmission, falling masonry, shielding and winning volleys. [Random tests](../tests/random.test.js) check seed reproduction, growth over 64 seeds per stage, tower spacing, defense count, stability and a playable first stage. Mobile adds a secondary fracture test. The v1.4 suites contain 26 desktop and 27 mobile tests. They run without a browser.

| Probe using `aimAt(x, y)` | Expected observation |
| --- | --- |
| Gatehouse (0, 1.6) | Misses through the arch. Firing again immediately fails. |
| Gatehouse (−14, 4) | Motion reaches upper stones, followed by a fall. |
| High Citadel (0, 8.05) | Ball passes through the central window. |
| Triple Crown (8, 2) and (0, 1.8) in fresh rounds | First shot meets the outer wall. The centered shot can reach the rear keep. |
| Five Towers (−8.5, 3.1) | Damage starts in the short left tower. Other towers remain below the scoring threshold in the test interval. |

### Benchmark

The [benchmark script](https://github.com/smanley/blocks/blob/v1.4.0-mobile.1/scripts/benchmark.mjs) loads modules relative to the working directory. For sibling checkouts named `blocks` and `blocks-mobile`, start in `blocks` and run these sequentially.

```sh
node ../blocks-mobile/scripts/benchmark.mjs
(cd ../blocks-mobile && node scripts/benchmark.mjs)
```

The workload is twelve shots at stage eight, seed `1234abcd`, spaced 1.25 simulated seconds apart. On one development host running Node 24.15.0, three runs gave these results.

| Edition | Elapsed milliseconds | Median | Scored originals | Final masonry bodies |
| --- | --- | ---: | ---: | ---: |
| Desktop | 4,611 / 4,452 / 4,452 | 4,452 | 334 | 1,108 |
| Mobile | 2,287 / 2,170 / 2,165 | 2,170 | 357 | 855 |

The mobile median was about 51% lower on this host. The measurement covers simulation only. The different final states matter when interpreting the result. Rendering, touch latency, battery use, thermals and physical iPhone frame rate require separate device tests.

### Browser and release checks

1. Open the built file offline. Check that the gun, terrain, stones and flags appear. Aim, fire, mute and pause with debris moving. Verify that help stops simulation.
2. On both editions, open all four levels, confirm goals, advance past Triple Crown and restart after Five Towers. Check that the meter and shot count reset.
3. Open a seeded Random link in a new tab. Compare the same layout across editions. Select another stage, then shuffle, refresh and use browser history. Verify the seed behavior in the [design document](game-design.md#what-a-link-preserves).
4. On a phone, drag below the castle, reverse at a limit, lift and regrip, then fire with a second thumb. Tap repeatedly during reload. Watch for zoom, resizing, extra shots or a jumping sight. Rotate while aiming and while help is open.
5. Compare the published HTML with each build and test the public entry point in a fresh browser session. See [publication and handoff](history.md#publication-and-handoff).

### Adding a level

Add a layout to `levels` in both editions. Supply camera bounds for oversized structures. The picker and end-of-campaign action use the array length. Recalculate the integer target and check that the new castle can settle, be damaged and be beaten. If adding a Random stage, update `STAGES`, pairing, tower plans and growth bands together. Recheck the three-flag capacity, wall limit, viewport framing and minimum open passage width. Update the screenshots, test fixtures and both READMEs with the new release.
