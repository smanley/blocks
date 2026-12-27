import assert from 'node:assert/strict'
import { test } from 'node:test'
import { randomCastle, STAGES } from '../src/random.js'
import { levels } from '../src/castle.js'
import { initPhysics, Siege, STEP, aimAt } from '../src/physics.js'

await initPhysics()

test('a seed reproduces the castle, including masonry joints and openings', () => {
  assert.deepEqual(randomCastle(0, 5), randomCastle(0, 5))
  assert.notDeepEqual(randomCastle(41, 5).blocks, randomCastle(42, 5).blocks)
  assert.throws(() => randomCastle(0, STAGES + 1), RangeError)
})

test('each stage grows in width, height and stone count, even after shuffling', () => {
  let previous = [0, 0, 0]
  for (let stage = 1; stage <= STAGES; stage++) {
    const largest = [0, 0, 0]
    for (let n = 1; n <= 64; n++) {
      const { blocks, layout } = randomCastle(n * 39246817, stage)
      const planes = new Set(blocks.map((b) => b.z))
      assert.ok(planes.has(0))
      const hasWall = layout === 'fortress' ? stage >= 4 : stage === 4 || stage === 6
      assert.deepEqual(planes, new Set(hasWall ? [0, 4.3] : [0]))
      assert.equal(blocks.filter((s) => s.kind === 'flag').length, 3)
      let left = 0,
        right = 0,
        top = 0
      for (const block of blocks) {
        for (const [dx, dy] of block.profile) {
          left = Math.min(left, block.x + dx)
          right = Math.max(right, block.x + dx)
          top = Math.max(top, block.y + dy)
        }
      }
      const sizes = [right - left, top, blocks.length]
      for (let k = 0; k < sizes.length; k++) {
        assert.ok(sizes[k] > previous[k], 'stage ' + stage + ' must grow')
        largest[k] = Math.max(largest[k], sizes[k])
      }
    }
    previous = largest
  }
})

test('generated castles settle intact, including tall arches and wall foundations', () => {
  for (let stage = 1; stage <= STAGES; stage++) {
    const sim = new Siege(randomCastle(39246817 * 11, stage))
    try {
      for (let i = 0; i < 4 / STEP; i++) {
        sim.step()
        if (!sim.active) break
      }
      assert.equal(sim.damage, 0)
      assert.equal(sim.stones.size, sim.total)
      assert.equal(sim.active, false)
    } finally {
      sim.dispose()
    }
  }
})

test('a random stage can be beaten through physical impacts', (t) => {
  const castle = randomCastle(0x1234abcd, 1)
  const sim = new Siege(castle)
  t.after(() => sim.dispose())
  const towers = castle.blocks.filter((s) => s.kind === 'flag' && Math.abs(s.x) > 0.1)
  const shots = towers.map((s) => [s.x, s.y * 0.56])
  const x = (castle.halfWidth - 0.5) / 2
  shots.push([0, 4], [-x, 2.4], [x, 2.4], [0, 7], [-2, 4], [2, 4])
  for (const [x, y] of shots) {
    assert.ok(sim.fire(aimAt(x, y)))
    for (let i = 0; i < 1.25 / STEP; i++) sim.step()
    if (sim.won) break
  }
  assert.ok(sim.won)
})

// Merge the horizontal projection of every stone, including overhangs.
// A passage between two towers must fit a 1.3 m ball at any height.
function towerCount(blocks) {
  const spans = blocks
    .filter((b) => b.z === 0)
    .map(({ x, profile }) => {
      const edges = profile.map(([dx]) => x + dx)
      return [Math.min(...edges), Math.max(...edges)]
    })
    .sort((a, b) => a[0] - b[0])
  let count = 0,
    right = -Infinity
  for (const [lo, hi] of spans) {
    if (lo - right > 1.3) count++
    right = Math.max(right, hi)
  }
  return count
}

test('Five Towers has five separate foundations and no connecting wall', () => {
  const { blocks } = levels[3]
  assert.ok(blocks.every((b) => b.z === 0))
  assert.equal(towerCount(blocks), 5)
})

test('each run mixes three, five and seven detached towers with connected castles', () => {
  for (let seed = 0; seed < 8; seed++) {
    const counts = []
    let towerOnly = false
    for (let stage = 1; stage <= STAGES; stage++) {
      const { blocks, layout } = randomCastle(seed, stage)
      if (layout === 'towers') {
        counts.push(towerCount(blocks))
        if (blocks.every((b) => b.z === 0)) towerOnly = true
      } else {
        assert.equal(towerCount(blocks), 1)
      }
    }
    assert.deepEqual(counts, [3, 5, 7])
    assert.ok(towerOnly)
  }
})

test('seven towers settle without breaking any arch stones', (t) => {
  const sim = new Siege(randomCastle(274727719, 7))
  t.after(() => sim.dispose())
  for (let i = 0; i < 5 / STEP; i++) sim.step()
  assert.equal(sim.damage, 0)
  assert.equal(sim.stones.size, sim.total)
  assert.equal(sim.active, false)
})
