import { arcade, arch, box, course, crown, fitSection, watchtower, separateJoints } from './castle.js'

export const STAGES = 8

// A seed and a stage identify a castle independently of play history.
function generator(seed, stage) {
  let state = (seed ^ Math.imul(stage, 0x9e3779b9)) >>> 0
  return (lo = 0, hi = 1) => {
    state = (Math.imul(1664525, state) + 1013904223) >>> 0
    return lo + (hi - lo) * (state / 4294967296)
  }
}

// Vary the joint positions within a staggered bond. End blocks alternate
// between full and half lengths, so the arches sit on interlocking courses.
function bond(random, count, stagger) {
  const lengths = Array.from({ length: count }, () => random(0.83, 1.17))
  if (stagger) {
    lengths[0] *= 0.55
    lengths[count - 1] *= 0.55
  }
  return lengths
}

function parapet(stones, x, y, z, width, depth, count) {
  const size = width / (2 * count - 1)
  for (let i = 0; i < count; i++) {
    stones.push(box(x + (2 * i - count + 1) * size, y, z, size, 0.8, depth))
  }
}

function gateway(stones, random, width, depth, stage) {
  const radius = random(1.28, 1.72)
  const spring = random(2.1, 2.9)
  const half = width / 2
  for (const side of [-1, 1]) {
    const x = (side * (half + radius)) / 2
    const rows = stage < 3 ? 2 : 3
    for (let i = 0; i < rows; i++) {
      course(
        stones,
        x,
        (i * spring) / rows,
        0,
        half - radius,
        spring / rows,
        depth + 0.24,
        bond(random, 2, false),
        i === 0 && stage >= 3 ? 'granite' : 'trim'
      )
    }
  }
  return arch(stones, 0, spring, 0, depth, half, radius, radius + random(0.64, 0.88), 7)
}

function tower(stones, random, stage, x, width, height, flush, small = false) {
  const gate = x === 0
  const depth = random(1.47, 1.72) + stage * 0.045
  const count = Math.round(width / 1.85)
  const section = []
  let y = gate ? gateway(section, random, width, depth, stage) : 0
  function row(h, n, extra = 0, kind = 'stone', stagger = false) {
    y = course(section, x, y, 0, width, h, depth + extra, bond(random, n, stagger), kind)
  }
  let rows = small ? 3 : 3 + Math.floor(stage / 2)
  if (gate) rows = 1 + Math.floor(stage / 3)
  for (let i = 0; i < rows; i++) {
    const base = !gate && i === 0
    row(base ? 1.15 : 0.84, count + (i % 2), base ? 0.58 : 0, base && stage >= 3 ? 'granite' : 'stone', i % 2)
  }

  const floors = !small && stage >= (gate ? 7 : 5) ? 2 : 1
  for (let i = 0; i < floors; i++) {
    row(0.47, count + 1, 0.32, 'trim')
    let openings = 1
    if (gate) openings += Math.floor(stage / 3)
    else if (!small && stage >= 4 && i === floors - 1) openings = 2
    const h = random(1.1, 1.87)
    if ((stage === 1 && !gate) || (small && stage < 7)) {
      const gap = random(0.48, 0.92)
      for (const side of [-1, 1])
        section.push(box(x + (side * (width + gap)) / 4, y, 0, (width - gap) / 2, h, depth))
      y += h
    } else {
      y = arcade(section, x, y, 0, width, depth, openings, h)
    }
    row(0.64, count + 1)
  }
  // Recess the corbels when adjacent towers share a vertical seam.
  let teeth = small || stage < 3 ? 3 : 5
  if (gate) teeth = stage < 5 ? 5 : 7
  crown(
    section,
    x,
    y,
    0,
    flush ? width - 0.8 : width,
    depth,
    teeth + (random() < 0.4 && !small ? 2 : 0),
    !small
  )
  fitSection(stones, section, height)
}

function curtain(stones, random, x, z, width, height, rows, count, windows) {
  const section = []
  const depth = random(1.16, 1.54)
  let y = 0
  for (let i = 0; i < rows; i++) {
    y = course(
      section,
      x,
      y,
      z,
      width,
      0.87,
      depth + (i === 0 ? 0.33 : 0),
      bond(random, count + (i % 2), i % 2)
    )
  }
  if (windows) y = arcade(section, x, y, z, width, depth, 1, random(0.9, 1.25))
  y = course(section, x, y, z, width, 0.46, depth + 0.25, bond(random, count, false), 'trim')
  parapet(section, x, y, z, width, depth, count)
  fitSection(stones, section, height)
}

function defenseWall(stones, random, stage, half) {
  const z = 4.3
  const gap = random(1.3, 2.5)
  const end = half * random(0.72, 0.86)
  const rows = stage - 2
  const height = random(1.1, 1.65) + rows * 0.68
  for (const side of [-1, 1]) {
    curtain(stones, random, (side * (gap + end)) / 2, z, end - gap, height, rows, stage + 1, false)
  }
  const spring = height - 1.2
  for (const side of [-1, 1]) {
    const width = gap * 0.45 - 0.02
    const x = side * (gap - 0.02 - width / 2)
    course(stones, x, 0, z, width, spring / 2, 1.5, [1])
    course(stones, x, spring / 2, z, width, spring / 2, 1.5, [1])
  }
  const y = arch(stones, 0, spring, z, 1.4, gap - 0.02, gap * 0.55, gap * 0.9, 5)
  course(stones, 0, y, z, 2 * gap - 0.04, 0.45, 1.56, [1, 1], 'trim')
  parapet(stones, 0, y + 0.45, z, 2 * gap - 0.04, 1.5, 3)
}

function fortress(blocks, random, stage, half, height) {
  const gate = 6.35 + stage * 0.46 + random(-0.34, 0.34)
  const highGate = random() < 0.5
  const flank = random(0.8, 0.97)
  const paired = stage >= 5
  const innerTall = random() < 0.5
  const flush = paired || innerTall
  tower(blocks, random, stage, 0, gate, highGate ? height : height * flank, flush)
  const mainWidth = random(4.35, 5.15) + 0.12 * stage
  const smallWidth = paired ? random(3.28, 4.02) : 0
  const wallHeight = height * random(0.45, 0.61)
  for (const side of [-1, 1]) {
    const tall = (highGate ? height * flank : height) * (side === 1 ? 1 : random(0.86, 1))
    const low = height * random(0.58, 0.74)
    // The main tower can guard the gateway or anchor the end of the
    // curtain. Later stages put a second, shorter tower in the other spot.
    const inside = innerTall ? mainWidth : smallWidth
    const outside = innerTall ? smallWidth : mainWidth
    const start = gate / 2 + 0.02
    if (inside)
      tower(
        blocks,
        random,
        stage,
        side * (start + inside / 2),
        inside,
        innerTall ? tall : low,
        flush,
        !innerTall
      )
    if (outside)
      tower(
        blocks,
        random,
        stage,
        side * (half - outside / 2),
        outside,
        innerTall ? low : tall,
        flush,
        innerTall
      )
    const left = start + inside + (inside ? 0.02 : 0)
    const right = half - outside - (outside ? 0.02 : 0)
    curtain(
      blocks,
      random,
      (side * (left + right)) / 2,
      0,
      right - left,
      Math.min(wallHeight, tall * 0.68),
      stage < 3 ? 3 + stage : 4,
      paired ? 2 + Math.floor((stage - 5) / 2) : stage + 2,
      stage >= 3
    )
  }
}

// Match the stone counts of fortresses at the same stage, including any
// front wall. Later lines have more towers and an extra story of windows.
const towerPlans = {
  3: { count: 3, columns: 4, rows: 5, teeth: 5, wall: false },
  4: { count: 3, columns: 5, rows: 6, teeth: 5, wall: true },
  5: { count: 5, columns: 3, rows: 8, teeth: 5, wall: false },
  6: { count: 5, columns: 3, rows: 7, teeth: 5, wall: true },
  7: { count: 7, columns: 3, rows: 6, teeth: 3, wall: false },
  8: { count: 7, columns: 3, rows: 8, teeth: 3, wall: false },
}

function towerLine(blocks, random, stage, half, height) {
  const { count, columns, rows, teeth } = towerPlans[stage]
  const gap = random(1.7, 2.2)
  const width = (2 * half - (count - 1) * gap) / count
  const middle = (count - 1) / 2
  const tallest = Math.floor(random(0, count))
  const widths = Array.from({ length: count }, () => random(0.94, 1.06))
  const mean = widths.reduce((sum, w) => sum + w, 0) / count
  let left = -half
  for (let i = 0; i < count; i++) {
    const flag = i === 0 || i === middle || i === count - 1
    const w = (width * widths[i]) / mean
    const threeFloors = count === 7 && (i === tallest || random() < 0.5)
    const windows = threeFloors ? [1, 1, 1] : random() < 0.5 ? [1, 2] : [2, 1]
    watchtower(blocks, {
      x: left + w / 2,
      width: w,
      height: height * (i === tallest ? 1 : random(0.68, 0.97)),
      depth: random(1.55, 1.85) + stage * 0.024,
      columns,
      // Two staggered courses replace the missing sill and lintel.
      rows: rows + (count === 7 && !threeFloors ? 2 : 0),
      windows,
      teeth,
      flag,
    })
    left += w + gap
  }
}

export function randomCastle(seed, stage) {
  if (!Number.isInteger(stage) || stage < 1 || stage > STAGES) throw new RangeError('Invalid stage')
  const random = generator(seed, stage)
  const blocks = []
  // Each stage's width and height bands are disjoint, even across seeds.
  const half = 10.35 + 1.42 * stage + random(0, 0.4)
  const height = 9.5 + stage * 0.95 + random(0, 0.38)
  // One bit per pair selects one tower stage and one connected castle.
  const pair = Math.floor((stage - 3) / 2)
  const separate = stage >= 3 && stage % 2 === ((seed >>> pair) & 1)
  const wall = separate ? towerPlans[stage].wall : stage >= 4
  if (separate) towerLine(blocks, random, stage, half, height)
  else fortress(blocks, random, stage, half, height)
  if (wall) defenseWall(blocks, random, stage, half)
  separateJoints(blocks)
  return {
    name: 'Stage ' + stage,
    halfWidth: half + 0.5,
    height,
    blocks,
    layout: separate ? 'towers' : 'fortress',
    goal: stage === 1 ? 50 : stage === 2 ? 65 : 75,
    strict: stage === 1,
    hint: wall
      ? 'Breach the green outer wall or fire over it at the tower windows.'
      : separate
        ? 'These towers stand apart. Aim below a window to bring down the floors above.'
        : 'Try hitting the supports beneath a tower.',
  }
}
