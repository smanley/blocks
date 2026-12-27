# Vector Siege · Game design

[Play](https://smanley.github.io/blocks/) · [Engine and testing](engineering.md) · [Version history and future plans](history.md)

**Released browser game** · [Desktop v1.4.0](https://github.com/smanley/blocks/tree/v1.4.0) · [Mobile v1.4.0-mobile.1](https://github.com/smanley/blocks/tree/v1.4.0-mobile.1)

Vector Siege is a single-player demolition game viewed from behind a cannon. The player studies a castle face on, picks a load-bearing stone and fires. A good shot can leave an arch hanging for a moment, then bring down an entire tower. The next shot depends on what is still standing.

![One shot knocks the top of the left Gatehouse turret sideways while the central arch and right turret remain intact. The damage meter reads 9.9%.](images/gatehouse-hit.png)

*One shot, 28 of 282 original stones displaced. The fallen flag makes the direction of the collapse easy to see. The damage meter can keep rising after the ball has passed.*

## Design principles

- **Make every joint readable.** Use the bright outlines of classic vector games. Add architectural detail by building with more individual stones, varied widths, projecting ledges and tapered wedges. A visible opening should be a real route for the ball.
- **Let the structure decide what falls.** A lower stone can support, push or strike the stones above it. Removing a support can start a delayed collapse. Falling debris can cross a gap or hit a second defense.
- **Keep aiming simple.** Give the player one cannon with a fixed launch speed. The game calculates elevation. Choosing a target, watching the result and adjusting the next shot are the main skills.
- **Keep the game portable.** The same castle definitions drive both browser editions. Preserve the silhouette, controls and scoring rules while allowing a lighter simulation on phones.

## A round

1. Choose **Campaign** or **Random**. Every level and stage is available from the selector. The initial view is the Gatehouse, with the cannon aimed slightly above center.
2. Read the target above the castle. Open **?** to pause, see the exact number of stones required and read a hint for this layout.
3. Aim and fire. The barrel recoils, the muzzle flashes and the ball follows a low arc. A bright burst marks its first substantial contact.
4. Watch the supports and the damage meter. Once the cannon reloads, fire again or wait for loose masonry to settle. Multiple balls can be in play.
5. Reaching the target reveals the victory control. Play can continue until the player advances or restarts. There is no ammunition limit, timer, enemy fire or loss state. The shot counter lets players compare attempts informally.

### How damage works

Each original stone is worth **one point**, regardless of mass. It scores the first time its body moves **more than 0.48 metres** from its starting position in three dimensions. A stone knocked straight backward counts even if it looks nearly stationary from the front.

- Cracking alone earns nothing. Any fragment can earn its parent's point by moving far enough from its own original position. The remaining fragments cannot score it again.
- A stone that falls back into place keeps its point. Rotation alone does not count. Ground, balls, sparks and decorative pennants add no points. The stone carrying a flag is ordinary scoring masonry.
- Damage is the count of scored originals divided by the initial stone count. The meter rounds **down** to tenths of a percent. Victory uses the integer count.

On the Gatehouse, moving 141 stones gives exactly 50% and play continues. The 142nd wins. High Citadel requires at least 65%, so 218 of 336 falls short and 219 wins. [Scoring formulas and edge cases](engineering.md#motion-and-scoring) cover both comparisons.

### Controls

| Action | Desktop and keyboard | Mobile edition |
| --- | --- | --- |
| Aim | Move the pointer over the firing range or hold the arrow keys. | Drag anywhere on the playfield in either axis. Lift and reposition your thumb without moving the sight. A short tap in range places the sight directly. |
| Shoot | Primary click in range aims and shoots. Space or **Fire** shoots at the current aim. | Tap **Fire** with the other thumb while aiming, or lift your aiming thumb first. |
| Reload | Automatic after 1.08 seconds of simulation time. | Same timing. Extra taps during reload are consumed without queuing shots. |
| Restart | **R** or the circular arrow. | Tap the circular arrow. The result depends on the mode. |
| Pause and sound | **?** opens help. **Resume** closes it. Speaker toggles sound. | The same controls remain available in portrait and landscape. |

The desktop page also accepts direct touch positioning. The [mobile page](https://smanley.github.io/blocks/mobile/) adds relative thumb movement and two-thumb firing. Tapping **Fire** always uses the existing target.

## Campaign

Each level introduces a different problem. The gun stays the same. Reset or refresh restores that castle with zero shots and damage. **Next level** advances through the first three victories. **Play again** returns from level four to the Gatehouse.

| Level | Goal | Stones needed | Design question |
| --- | ---: | ---: | --- |
| [01 · Gatehouse](https://smanley.github.io/blocks/#level-1) | > 50% | 142 / 282 | Which low support carries the most masonry? |
| [02 · High Citadel](https://smanley.github.io/blocks/#level-2) | ≥ 65% | 219 / 336 | Which piers are easier to break than the granite base? |
| [03 · Triple Crown](https://smanley.github.io/blocks/#level-3) | ≥ 75% | 355 / 473 | Which shot can reach a defense behind another? |
| [04 · Five Towers](https://smanley.github.io/blocks/#level-4) | ≥ 75% | 377 / 502 | When is it better to switch towers? |

| Gatehouse | High Citadel |
| --- | --- |
| ![Broad central arch, two connecting walls and matching end turrets](images/level-1.png) | ![Blue foundations beneath a gateway and multiple rows of arched windows](images/level-2.png) |
| A central gatehouse joins two turrets via lower curtain walls. Aim under a turret opening. A shot straight through the gate can miss every stone. | Thirteen arched windows and a vaulted entrance make fourteen keystones. The large blue foundations resist fracture. Try the narrow piers between paired windows. |

| Triple Crown | Five Towers |
| --- | --- |
| ![Green outer defenses in front of cyan towers and a violet keep](images/level-3.png) | ![Five isolated towers of three different heights with clear passages between them](images/level-4.png) |
| The green outer wall has 137 stones, the cyan inner ward 179 and the violet keep 157. The first two together give only 316 points. At least 39 keep stones must move. Both gates line up for a low shot. | Two short towers flank the tallest tower, with a taller pair at the ends. Fire into the courses above the granite or under the lowest arches. Open ground isolates the foundations. A shot between towers can pass clean through. |

## Random mode

[Start a run](https://smanley.github.io/blocks/#random) to generate eight stages. Each stage is wider and taller and contains more stones than the last. The first two are connected castles. In each later pair, the seed selects which stage has a connected castle and which has freestanding towers. Every run includes all three tower counts.

| Stage | Target | Possible construction | Extra green wall |
| --- | ---: | --- | --- |
| 1 | > 50% | Gateway, walls and two flanking towers | None |
| 2 | ≥ 65% | Wider castle with arched tower windows | None |
| 3 | ≥ 75% | Fortress or three towers | None |
| 4 | ≥ 75% | The other layout in the pair | One |
| 5 | ≥ 75% | Fortress or five towers | Fortress only |
| 6 | ≥ 75% | The other layout in the pair | One |
| 7 | ≥ 75% | Fortress or seven towers | Fortress only |
| 8 | ≥ 75% | The other layout in the pair | Fortress only |

The limit of one extra defense wall applies to Random. Triple Crown is a hand-built campaign exception. Random varies joints, gateway dimensions, window placement, tower order, height, depth and width. The seven-tower line always stands alone.

![Mobile stage eight in landscape with seven independent towers and no front wall](images/random-8-00000000.png)

*Try the pictured [seven towers](https://smanley.github.io/blocks/#random-8-00000000), then compare [five towers behind a wall](https://smanley.github.io/blocks/#random-6-00000000) from the same run.*

### What a link preserves

| Player action | Result |
| --- | --- |
| Select **Random** from Campaign | Start stage one with a new seed. |
| Choose a stage or press **Next stage** | Keep the seed and build the selected stage from scratch. |
| Press **Shuffle**, **Reset** or **R**, or refresh in Random | Generate a fresh seed at the current stage. The rest of the run follows that new seed. |
| Open a copied stage link in a new tab | Recreate the initial layout for that seed, stage and generator version. |
| Win stage eight and press **New run** | Return to stage one with a new seed. |
| Switch back to Campaign | Rebuild the last campaign level selected in this page session, defaulting to level one. |

The URL identifies the starting layout. Shots, damage, live debris and progress are transient. There are no accounts, leaderboards, saved records, ads or purchases in the released game. Layouts match across editions at this release. Physics settings differ, so identical shots can produce different collapses.

## Visual and sound direction

A fixed perspective camera faces the castle across a receding grid. Dark faces hide distant edges, leaving the glowing outlines of individual stones readable. A striped sun, stars and angular terrain give the scene depth. The cannon stays large in the foreground even when a wide fortress requires a wider view.

| Cue | Meaning |
| --- | --- |
| Cyan edges | Main masonry |
| Green and violet edges | Near defenses and distant keep, respectively |
| Blue edges | Reinforced granite, overriding the depth color |
| Gold cannon, sight, target tick and **Fire** button | Where the player acts and how far they have to go |
| Mint meter and percentage | Permanent displacement damage |
| Orange pennants | Visual landmarks that follow the supporting stones |
| Short flash, sparks and filtered noise | Distinguish the cannon report from impact. Masonry continues moving after the effects end. |

The level selector and mode switch sit above the action. The shot count and **Fire** control sit below it. The HTML controls expose labels, a damage meter, pressed mode state and victory status. The playfield itself relies on visually reading geometry and motion. The game has no music track.

For the implementation behind these rules, continue to [Engine and testing](engineering.md). For the sequence of releases and proposed iOS work, see [Version history and future plans](history.md).
