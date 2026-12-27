// Run from either checkout to compare the same volley over 15 simulated seconds.
import { performance } from 'node:perf_hooks'
import { pathToFileURL } from 'node:url'
const root = pathToFileURL(process.cwd() + '/src/')
const { randomCastle } = await import(new URL('random.js', root))
const { initPhysics, Siege, STEP, aimAt } = await import(new URL('physics.js', root))
await initPhysics()
const castle = randomCastle(0x1234abcd, 8)
const towers = castle.blocks.filter((s) => s.kind === 'flag' && Math.abs(s.x) > 0.1)
const width = castle.halfWidth - 0.5
const shots = [
  ...towers.map((s) => [s.x, s.y * 0.56]),
  [0, 4],
  [-width * 0.5, 2.4],
  [width * 0.5, 2.4],
  [0, 7],
  [-2, 4],
  [2, 4],
  ...towers.map((s) => [s.x, s.y * 0.32]),
  [-width * 0.6, 5],
  [width * 0.6, 5],
]
for (let run = 0; run < 3; run++) {
  const sim = new Siege(castle)
  const start = performance.now()
  for (const [x, y] of shots) {
    sim.fire(aimAt(x, y))
    for (let i = 0; i < Math.round(1.25 / STEP); i++) sim.step()
  }
  const ms = Math.round(performance.now() - start)
  console.log({ ms, shots: sim.shots, damage: sim.damage, pieces: sim.stones.size })
  sim.dispose()
}
