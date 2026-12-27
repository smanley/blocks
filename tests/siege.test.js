import { test } from 'node:test'
import assert from 'node:assert/strict'
import { levels } from '../src/castle.js'
import { initPhysics, Siege, STEP, aimAt } from '../src/physics.js'

await initPhysics()

function game(t, level = 0) {
  const sim = new Siege(levels[level])
  t.after(() => sim.dispose())
  return sim
}

function advance(sim, seconds) {
  for (let i = 0; i < Math.round(seconds / STEP); i++) sim.step()
}

for (const [level, required] of [142, 219, 355, 377].entries()) {
  test(`level ${level + 1} requires ${required} displaced stones`, (t) => {
    const sim = game(t, level)
    sim.damage = required - 1
    assert.equal(sim.won, false)
    sim.damage++
    assert.equal(sim.won, true)
  })

  test(`level ${level + 1} settles under gravity with no motion damage or fractures`, (t) => {
    const sim = game(t, level)
    advance(sim, 5)
    assert.equal(sim.damage, 0)
    assert.equal(sim.stones.size, sim.total)
    assert.equal(sim.active, false)
    for (const { shape, body } of sim.stones.values()) {
      assert.ok(Math.abs(body.translation().y - shape.y) < 0.1)
      assert.ok(body.isSleeping())
    }
  })
}

test('a miss through the open arch scores nothing and respects reload time', (t) => {
  const sim = game(t)
  assert.ok(sim.fire(aimAt(0, 1.6)))
  assert.ok(!sim.fire(aimAt(0, 5)))
  advance(sim, 2)
  assert.equal(sim.shots, 1)
  assert.equal(sim.damage, 0)
  assert.ok(sim.ready)
})

test('a keystone hit breaks a real wedge into pieces of equal combined mass', (t) => {
  const sim = game(t)
  const key = [...sim.stones.values()].find((s) => s.shape.kind === 'key')
  const mass = key.body.mass()
  const [a, b, c, d] = key.shape.profile
  assert.ok(Math.hypot(c[0] - b[0], c[1] - b[1]) > Math.hypot(d[0] - a[0], d[1] - a[1]))
  sim.fire(aimAt(0, key.shape.y))
  advance(sim, 1.5)
  const chips = [...sim.stones.values()].filter((s) => s.source === key.source)
  assert.equal(chips.length, 4)
  const sum = chips.reduce((n, s) => n + s.body.mass(), 0)
  assert.ok(Math.abs(sum - mass) < 0.001)
  assert.ok(key.source.moved)
  const moved = new Set([...sim.stones.values()].filter((s) => s.source.moved).map((s) => s.source))
  assert.equal(sim.damage, moved.size)
})

test('a low shot transfers motion into the upper turret, followed by collapse', (t) => {
  const sim = game(t)
  const upper = [...sim.stones.values()].filter((s) => s.shape.x < -11 && s.shape.y > 8)
  sim.fire(aimAt(-14, 4))
  advance(sim, 0.6)
  assert.ok(upper.some((s) => s.body.isValid() && Math.abs(s.body.linvel().z) > 0.1))
  advance(sim, 3.4)
  assert.ok(upper.some((s) => s.source.moved))
  assert.ok(
    [...sim.stones.values()].some(
      (s) => s.shape.x < -11 && s.shape.y > 8 && s.shape.y - s.body.translation().y > 1
    )
  )
})

test('loss of support sends stones from the parapet to the ground', (t) => {
  const sim = game(t)
  sim.fire(aimAt(-14, 6))
  advance(sim, 4)
  assert.ok([...sim.stones.values()].some((s) => s.shape.y > 9 && s.body.translation().y < 1))
})

test('the gatehouse can be breached with a sequence of live shots', (t) => {
  const sim = game(t)
  for (const [x, y] of [
    [-14, 4],
    [14, 4],
    [-8, 3],
    [8, 3],
    [2, 4],
    [-2, 4],
    [0, 9],
    [-14, 6],
    [14, 6],
    [0, 6],
  ]) {
    if (sim.won) break
    const before = sim.damage
    assert.ok(sim.fire(aimAt(x, y)))
    advance(sim, 2)
    assert.ok(sim.damage >= before && sim.damage <= sim.total)
  }
  assert.ok(sim.damage > sim.total / 2)
  assert.ok(sim.won)
})

test('a shot can clear the middle window of the High Citadel', (t) => {
  const sim = game(t, 1)
  assert.equal([...sim.stones.values()].filter((s) => s.shape.kind === 'key').length, 14)
  sim.fire(aimAt(0, 8.05))
  advance(sim, 1)
  assert.equal(sim.impacts.length, 0)
  assert.equal(sim.damage, 0)
})

test('granite foundations absorb a hit better than a tower window pier', (t) => {
  const base = game(t, 1),
    pier = game(t, 1)
  const stones = [...base.stones.values()]
  const granite = stones.find((s) => s.shape.kind === 'granite' && s.shape.x > 10 && s.shape.y < 1)
  const ordinary = stones.find((s) => s.shape.kind === 'stone' && s.shape.y > 9)
  assert.ok(granite.body.mass() > ordinary.body.mass())
  assert.ok(granite.breakImpulse / granite.body.mass() > ordinary.breakImpulse / ordinary.body.mass())
  base.fire(aimAt(11.7, 0.72))
  pier.fire(aimAt(10.4, 10.5))
  advance(base, 2)
  advance(pier, 2)
  assert.ok(base.impacts.length && pier.impacts.length)
  assert.ok(base.damage < pier.damage)
})

test('the citadel can be breached by targeting supports around the windows', (t) => {
  const sim = game(t, 1)
  for (const [x, y] of [
    [10.4, 10.5],
    [-10.4, 10.5],
    [10, 5],
    [-10, 5],
    [9, 8],
    [-9, 8],
    [1.6, 8],
    [-1.6, 8],
    [0, 10],
    [15, 4],
    [-15, 4],
    [6, 6],
    [-6, 6],
    [0, 5],
    [3, 4],
    [-3, 4],
  ]) {
    if (sim.won) break
    assert.ok(sim.fire(aimAt(x, y)))
    advance(sim, 2)
  }
  assert.ok(sim.won)
})

test('the outer wall shields the ward while both gates leave a line of fire to the keep', (t) => {
  const wall = game(t, 2)
  wall.fire(aimAt(8, 2))
  advance(wall, 1.65)
  assert.ok(wall.impacts[0].z > 4)
  assert.ok(wall.damage > 0)
  for (const { shape, source } of wall.stones.values()) {
    if (shape.z < 2) assert.equal(source.moved, false)
  }
  const gate = game(t, 2)
  gate.fire(aimAt(0, 1.8))
  advance(gate, 1)
  assert.ok(gate.impacts[0].z < -2)
})

test('all three defenses can be breached in a single round', (t) => {
  const sim = game(t, 2)
  const volley = [
    [-14, 4],
    [14, 4],
    [-8, 2],
    [8, 2],
    [-8, 7],
    [8, 7],
    [0, 4.6],
    [-3, 4],
    [3, 4],
    [0, 7],
    [0, 11.3],
    [-3, 10.2],
    [3, 10.2],
    [-11, 2],
    [11, 2],
    [-5, 2],
    [5, 2],
    [-8, 5],
    [8, 5],
  ]
  for (const [x, y] of volley) {
    if (sim.won) break
    assert.ok(sim.fire(aimAt(x, y)))
    advance(sim, 1.65)
  }
  assert.ok(sim.won)
  const moved = [...sim.stones.values()].filter((stone) => stone.source.moved)
  for (const z of [-4.6, 0, 4.4]) assert.ok(moved.some((s) => Math.abs(s.shape.z - z) < 2))
})

test('secondary fractures split once and conserve the original mass', (t) => {
  const sim = game(t)
  const masses = new Map()
  for (const { source, body } of sim.stones.values()) masses.set(source, body.mass())
  sim.fire(aimAt(-14, 4))
  advance(sim, 4)
  const fragments = new Map()
  for (const { source, shape, body } of sim.stones.values()) {
    if (shape.kind !== 'chip') continue
    if (!fragments.has(source)) fragments.set(source, [])
    fragments.get(source).push(body.mass())
  }
  const counts = new Set()
  for (const [source, chips] of fragments) {
    counts.add(chips.length)
    const mass = chips.reduce((sum, n) => sum + n, 0)
    assert.ok(Math.abs(mass - masses.get(source)) < 0.001)
  }
  assert.deepEqual(counts, new Set([2, 4]))
})

test('a tower can fall independently and a volley can breach Five Towers', (t) => {
  const sim = game(t, 3)
  assert.ok(sim.fire(aimAt(-8.5, 3.1)))
  advance(sim, 1.65)
  assert.ok(sim.damage > 0)
  for (const { shape, source } of sim.stones.values()) {
    if (Math.abs(shape.x + 8.5) > 2.5) assert.equal(source.moved, false)
  }
  for (const [x, y] of [
    [8.5, 3.1],
    [0, 9],
    [-17, 5],
    [17, 5],
    [-2, 6],
    [2, 6],
    [-15, 3],
    [15, 3],
    [-9, 4],
    [9, 4],
    [0, 4],
    [-18, 7],
    [18, 7],
    [-2, 3],
    [2, 3],
  ]) {
    if (sim.won) break
    assert.ok(sim.fire(aimAt(x, y)))
    advance(sim, 1.65)
  }
  assert.ok(sim.won)
})
