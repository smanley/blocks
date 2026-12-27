// Convex stone profiles in counterclockwise order, extruded along Z.
// Keep the drawing and collision hulls on the same set of vertices.
export function prism(points, z, depth, kind = 'stone') {
  const x = points.reduce((sum, p) => sum + p[0], 0) / 4
  const y = points.reduce((sum, p) => sum + p[1], 0) / 4
  const profile = points.map(([px, py]) => [px - x, py - y])
  return { x, y, z, profile, depth, kind }
}

export function box(x, bottom, z, width, height, depth, kind) {
  const left = x - width / 2,
    right = x + width / 2
  const top = bottom + height
  return prism(
    [
      [left, bottom],
      [right, bottom],
      [right, top],
      [left, top],
    ],
    z,
    depth,
    kind
  )
}

// Relative block lengths define the bond. Staggering the joints lets a block
// bridge two supports and transfers impacts across adjacent columns.
export function course(stones, x, y, z, width, height, depth, bond, kind) {
  let left = x - width / 2
  const unit = width / bond.reduce((a, b) => a + b)
  for (const length of bond) {
    const w = length * unit
    stones.push(box(left + w / 2, y, z, w, height, depth, kind))
    left += w
  }
  return y + height
}

export function crown(stones, x, y, z, width, depth, count, flag) {
  // Projecting corbels support a wider parapet.
  for (let i = 0; i < count; i++) {
    const l = x - width / 2 + (i * width) / count
    const r = l + width / count
    const offset = (j) => 0.8 * (j / count - 0.5)
    stones.push(
      prism(
        [
          [l, y],
          [r, y],
          [r + offset(i + 1), y + 0.48],
          [l + offset(i), y + 0.48],
        ],
        z,
        depth + 0.42,
        'trim'
      )
    )
  }
  width += 0.8
  y = course(stones, x, y + 0.48, z, width, 0.56, depth + 0.76, Array(count - 1).fill(1), 'trim')
  const spacing = width / (count * 2 - 1)
  for (let i = 0; i < count; i++) {
    const pole = flag && i === Math.floor(count / 2)
    stones.push(
      box(x + spacing * (2 * i - count + 1), y, z, spacing, 0.94, depth + 0.6, pole ? 'flag' : 'stone')
    )
  }
}

function turret(stones, x) {
  const z = 0.35,
    d = 1.72
  const row = (y, width, height, bond, extra = 0, kind) =>
    course(stones, x, y, z, width, height, d + extra, bond, kind)
  let y = row(0, 5.8, 0.65, [1, 1, 1], 0.66, 'trim')
  y = row(y, 5.5, 0.77, [1, 2, 2, 1], 0.32)
  for (let level = 0; level < 2; level++) {
    y = row(y, 5.2, 0.8, [1, 1.45, 1])
    y = row(y, 5.2, 0.7, [1, 2, 2, 1])
    // Full-depth arrow loops and a long bridging lintel.
    for (const sign of [-1, 1]) {
      const c = x + sign * 1.445
      course(stones, c, y, z, 2.31, 0.86, d, sign < 0 ? [1, 1.6] : [1.6, 1])
      course(stones, c, y + 0.86, z, 2.31, 0.86, d, [1])
    }
    y = row(y + 1.72, 5.2, 0.62, [1, 2.4, 1], 0.18, 'trim')
  }
  crown(stones, x, y, z, 5.2, d, 5, true)
}

function curtain(stones, side) {
  // Each end steps out to meet the narrower shaft above the turret footing.
  const z = -1.06,
    d = 1.2,
    inner = 4.21
  const width = 11.63 - inner
  const x = side * (inner + width / 2)
  let y = 0
  for (let i = 0; i < 7; i++) {
    const bond = i % 2 ? [1, 2, 2, 2, 1] : [1, 1, 1, 1]
    const w = width - (i === 0 ? 0.3 : i === 1 ? 0.15 : 0)
    y = course(stones, side * (inner + w / 2), y, z, w, i === 0 ? 0.92 : 0.7, d + (i === 0 ? 0.4 : 0), bond)
  }
  y = course(stones, x, y, z, width, 0.36, d + 0.3, [1, 1.35, 1.35, 1], 'trim')
  for (let i = -2; i <= 2; i++) stones.push(box(x + i * 1.54, y, z, 0.85, 0.84, d))
}

function gatehouse(stones) {
  const d = 1.65,
    half = 4.2,
    radius = 1.68,
    outer = 2.58,
    spring = 2.88
  for (const side of [-1, 1]) {
    let y = 0
    for (let i = 0; i < 4; i++) {
      const width = i % 2 ? 1.2 : 0.9
      stones.push(box(side * (radius + width / 2), y, 0, width, 0.72, d + 0.42, 'trim'))
      const rest = half - radius - width
      stones.push(box(side * (half - rest / 2), y, 0, rest, 0.72, d))
      y += 0.72
    }
  }
  let y = arch(stones, 0, spring, 0, d, half, radius, outer, 9)
  const row = (height, bond, extra = 0, kind) =>
    course(stones, 0, y, 0, 2 * half, height, d + extra, bond, kind)
  y = row(0.6, [1, 1, 1, 1, 1])
  y = row(0.54, [1, 2, 2, 2, 1], 0.44, 'trim')
  y = row(0.86, [1, 1.4, 1, 1.4, 1])
  y = row(0.76, [1, 2, 2, 2, 2, 1])
  // Three narrow openings with sloping heads cut into their lintels.
  for (const side of [-1, 1]) {
    for (const [x, width] of [
      [1.25, 1.46],
      [3.61, 1.18],
    ]) {
      stones.push(box(side * x, y, 0, width, 1.65, d))
    }
  }
  y += 1.65
  for (const x of [-2.5, 0, 2.5]) {
    for (const side of [-1, 1]) {
      const l = x + side * 0.52
      const r = x + side * (x * side > 0 ? 1.7 : 1.25)
      const points = [
        [l, y],
        [r, y],
        [r, y + 0.56],
        [x + side * 0.24, y + 0.56],
      ]
      stones.push(prism(side > 0 ? points : points.reverse(), 0, d + 0.18, 'trim'))
    }
  }
  y += 0.56
  y = row(0.53, [1.7, 1, 1.5, 1, 1.5, 1, 1.7], 0.22, 'trim')
  y = row(0.86, [1, 1.3, 1.3, 1.3, 1])
  crown(stones, 0, y, 0, 8.4, d, 7, true)
}

function gatehouseCastle() {
  const stones = []
  gatehouse(stones)
  for (const side of [-1, 1]) {
    turret(stones, side * 14.24)
    curtain(stones, side)
  }
  return stones
}

// The outer joints also define the spandrels. Each keystone is held
// by compression between its neighbors, with no hidden support.
export function arch(stones, x, spring, z, depth, half, radius, outer, count) {
  const middle = Math.floor(count / 2)
  const polar = (r, i) => [
    x + r * Math.cos((i * Math.PI) / count),
    spring + r * Math.sin((i * Math.PI) / count),
  ]
  for (let i = 0; i < count; i++) {
    const key = i === middle
    const inside = key ? radius - Math.min(0.22, radius * 0.12 + 0.02) : radius
    const a = polar(outer, i),
      b = polar(outer, i + 1)
    stones.push(
      prism(
        [polar(inside, i), a, b, polar(inside, i + 1)],
        z,
        depth + (key ? 0.98 : 0.48),
        key ? 'key' : 'trim'
      )
    )
    if (key) continue
    const edge = x + (i < middle ? half : -half)
    stones.push(prism([a, [edge, a[1]], [edge, b[1]], b], z, depth))
  }
  return polar(outer, middle)[1]
}

// A row of full-depth arched windows. Each opening has two freestanding
// jambs, so a hit between adjacent windows can undermine both arches.
export function arcade(stones, x, y, z, width, depth, count, height) {
  const span = width / count
  const radius = Math.min(1.06, span * 0.255)
  const pier = span / 2 - radius
  const outer = radius + Math.min(0.58, pier * 0.69)
  let top
  for (let i = 0; i < count; i++) {
    const center = x - width / 2 + span * (i + 0.5)
    for (const side of [-1, 1]) {
      const post = center + side * (radius + pier / 2)
      stones.push(box(post, y, z, pier, height, depth))
    }
    top = arch(stones, center, y + height, z, depth, span / 2, radius, outer, 5)
  }
  return top
}

function highTower(stones, x) {
  const z = 0.22,
    d = 2.04,
    width = 5.9
  const row = (y, h, bond, extra = 0, kind) => course(stones, x, y, z, width, h, d + extra, bond, kind)
  let y = row(0, 1.35, [1, 1], 1.08, 'granite')
  y = row(y, 1.2, [1, 2, 1], 0.72, 'granite')
  y = row(y, 1.12, [1, 1], 0.36, 'granite')
  y = row(y, 0.48, [1, 1, 1], 0.62, 'trim')
  y = row(y, 0.79, [1, 2, 2, 1])
  y = arcade(stones, x, y, z, width, d, 1, 1.46)
  y = row(y, 0.56, [1, 1.5, 1], 0.38, 'trim')
  y = row(y, 0.85, [1, 2, 2, 1])
  y = arcade(stones, x, y, z, width, d, 2, 1.78)
  y = row(y, 0.64, [1, 1, 1, 1])
  crown(stones, x, y, z, width, d, 5, true)
}

function fortifiedWall(stones, x, width, inner) {
  const z = -1.02,
    d = 1.78
  const row = (y, h, bond, extra = 0, kind) => course(stones, x, y, z, width, h, d + extra, bond, kind)
  let y = row(0, 1.28, [1, 1], 0.78, 'granite')
  y = row(y, 1.18, inner ? [1] : [1, 1.55], 0.5, 'granite')
  y = row(y, 0.95, [1, 1], 0.28, 'granite')
  if (inner) {
    y = row(y, 0.85, [1, 1.3])
    y = row(y, 0.73, [1.3, 1])
    y = row(y, 0.6, [1, 1], 0.24, 'trim')
  }
  y = arcade(stones, x, y, z, width, d, 1, 1.16)
  y = row(y, 0.53, [1, 1.5, 1], 0.32, 'trim')
  const count = inner ? 2 : 3
  const size = width / (2 * count - 1)
  for (let i = 0; i < count; i++) {
    stones.push(box(x + (2 * i - count + 1) * size, y, z, size, 0.84, d + 0.2))
  }
}

function citadel() {
  const stones = []
  const d = 2.16,
    half = 4.7,
    radius = 1.8
  for (const side of [-1, 1]) {
    const x = (side * (half + radius)) / 2
    const width = half - radius
    course(stones, x, 0, 0, width, 1.24, d + 0.85, [1], 'granite')
    course(stones, x, 1.24, 0, width, 1.18, d + 0.5, [1, 1], 'granite')
    course(stones, x, 2.42, 0, width, 0.68, d + 0.65, [1], 'trim')
  }
  let y = arch(stones, 0, 3.1, 0, d, half, radius, 2.91, 9)
  y = course(stones, 0, y, 0, 2 * half, 0.65, d, [1, 1.35, 1.35, 1])
  y = course(stones, 0, y, 0, 2 * half, 0.48, d + 0.48, [1, 2, 2, 2, 1], 'trim')
  y = arcade(stones, 0, y, 0, 2 * half, d, 3, 1.72)
  y = course(stones, 0, y, 0, 2 * half, 0.75, d, [1, 1, 1, 1, 1])
  crown(stones, 0, y, 0, 2 * half, d, 7, true)
  for (const side of [-1, 1]) {
    highTower(stones, side * 10.4)
    fortifiedWall(stones, side * 6.075, 2.72, true)
    fortifiedWall(stones, side * 15.36, 3.99, false)
  }
  return stones
}

// Three free-standing lines of masonry. Leave room between them for
// collapsing walls, ricochets and direct shots through both gates.
function outerWall(stones) {
  const z = 4.4,
    d = 1.36
  const half = 3.25,
    radius = 1.45
  for (const side of [-1, 1]) {
    const x = (side * (half + radius)) / 2
    course(stones, x, 0, z, half - radius, 1, d + 0.4, [1], 'granite')
    course(stones, x, 1, z, half - radius, 1, d + 0.2, [1, 1])
  }
  let y = arch(stones, 0, 2, z, d, half, radius, 2.19, 7)
  y = course(stones, 0, y, z, 2 * half, 0.5, d + 0.36, [1, 1.5, 1], 'trim')
  for (let i = -2; i <= 2; i++) stones.push(box(i * 1.42, y, z, 0.81, 0.84, d + 0.24))

  for (const side of [-1, 1]) {
    const x = side * 6.95
    let y = course(stones, x, 0, z, 7.36, 1.04, d + 0.54, [1, 1, 1], 'granite')
    for (const bond of [
      [1, 2, 2, 2, 1],
      [1, 1, 1, 1],
      [1, 2, 2, 2, 1],
    ]) {
      y = course(stones, x, y, z, 7.36, 0.75, d, bond)
    }
    y = course(stones, x, y, z, 7.36, 0.4, d + 0.24, [1, 1, 1, 1], 'trim')
    for (let i = -2; i <= 2; i++) stones.push(box(x + i * 1.61, y, z, 0.84, 0.82, d))

    const end = side * 12.7
    y = course(stones, end, 0, z, 4.1, 1.23, d + 0.82, [1, 1], 'granite')
    y = course(stones, end, y, z, 4.1, 1.06, d + 0.32, [1, 1.35, 1])
    y = course(stones, end, y, z, 4.1, 0.76, d + 0.2, [1, 1])
    y = arcade(stones, end, y, z, 4.1, d + 0.25, 1, 1.28)
    y = course(stones, end, y, z, 4.1, 0.54, d + 0.2, [1, 1, 1])
    crown(stones, end, y, z, 4.1, d + 0.2, 3, false)
  }
}

function innerWard(stones) {
  const z = 0,
    d = 1.68
  for (const side of [-1, 1]) {
    const post = side * 4
    let y = course(stones, post, 0, z, 2.7, 1.22, d + 0.54, [1], 'granite')
    y = course(stones, post, y, z, 2.7, 1.22, d, [1, 1])
    course(stones, post, y, z, 2.7, 1.22, d, [1])
    const x = side * 8.24,
      width = 5.74
    y = course(stones, x, 0, z, width, 1.26, d + 0.8, [1, 1], 'granite')
    for (let i = 0; i < 5; i++) {
      y = course(stones, x, y, z, width, 0.96, d, i % 2 ? [1, 1, 1] : [1, 2, 2, 1])
    }
    y = course(stones, x, y, z, width, 0.56, d + 0.3, [1, 1, 1], 'trim')
    y = course(stones, x, y, z, width, 0.8, d, [1, 2, 2, 1])
    y = arcade(stones, x, y, z, width, d, 2, 1.9)
    y = course(stones, x, y, z, width, 0.62, d, [1, 1, 1, 1])
    crown(stones, x, y, z, width, d, 5, true)
  }
  const y = arch(stones, 0, 3.66, z, d, 5.35, 2.65, 3.65, 9)
  crown(stones, 0, y, z, 9.86, d, 7, false)
}

function keep(stones) {
  const z = -4.6,
    d = 1.86,
    width = 11.4
  const row = (y, h, bond, extra = 0, kind) => course(stones, 0, y, z, width, h, d + extra, bond, kind)
  let y = row(0, 1.25, [1, 1, 1, 1], 0.62, 'granite')
  for (let i = 0; i < 6; i++) {
    y = row(y, 1.02, i % 2 ? [1, 1, 1, 1, 1] : [1, 2, 2, 2, 2, 1])
  }
  y = row(y, 0.62, [1, 2, 2, 2, 2, 1], 0.42, 'trim')
  y = arcade(stones, 0, y, z, width, d, 3, 1.32)
  y = row(y, 0.66, [1, 1, 1, 1, 1], 0.32, 'trim')
  y = arcade(stones, 0, y, z, width, d, 4, 2.1)
  y = row(y, 0.73, [1, 1, 1, 1, 1, 1])
  crown(stones, 0, y, z, width, d, 9, true)
}

function tripleCrown() {
  const stones = []
  outerWall(stones)
  innerWard(stones)
  keep(stones)
  return stones
}

// Fit each freestanding section vertically. Scaling the profile as well
// as its center preserves contact along every joint, including wedges.
export function fitSection(stones, section, height) {
  const last = section.at(-1)
  const scale = height / (last.y + last.profile[2][1])
  for (const stone of section) {
    stone.y *= scale
    for (const point of stone.profile) point[1] *= scale
    stones.push(stone)
  }
}

// All widths include the projecting battlements, so a gap between towers
// stays open from the ground to the roof. Each story steps back slightly.
export function watchtower(stones, { x, width, height, depth, columns, rows, windows, teeth, flag }) {
  const section = []
  const full = Array(columns).fill(1)
  const offset = [0.5, ...Array(columns - 1).fill(1), 0.5]
  let y = 0
  for (let i = 0; i < rows; i++) {
    const foot = i < 2
    y = course(
      section,
      x,
      y,
      0,
      width - Math.min(i * 0.22, 0.44),
      foot ? 1.05 : 0.83,
      depth + (foot ? 0.62 : 0),
      i % 2 ? offset : full,
      foot ? 'granite' : 'stone'
    )
  }
  for (const [index, openings] of windows.entries()) {
    const w = width - 0.44 - (0.36 * (index + 1)) / windows.length
    y = course(section, x, y, 0, w + 0.32, 0.48, depth + 0.34, full, 'trim')
    y = arcade(section, x, y, 0, w, depth, openings, openings === 1 ? 1.55 : 1.24)
    y = course(section, x, y, 0, w, 0.64, depth, offset)
  }
  crown(section, x, y, 0, width - 0.8, depth, teeth, flag)
  fitSection(stones, section, height)
}

export function separateJoints(blocks) {
  // A hairline joint prevents coincident convex faces from producing
  // spurious contact impulses on the first physics step.
  for (const block of blocks) {
    for (const p of block.profile) {
      p[0] *= 0.9995
      p[1] *= 0.9995
    }
  }
}

function fiveTowers() {
  const stones = []
  watchtower(stones, {
    x: 0,
    width: 7.6,
    height: 18,
    depth: 2.04,
    columns: 4,
    rows: 6,
    windows: [1, 2, 3],
    teeth: 7,
    flag: true,
  })
  for (const side of [-1, 1]) {
    watchtower(stones, {
      x: side * 8.5,
      width: 5,
      height: 12.6,
      depth: 1.68,
      columns: 3,
      rows: 6,
      windows: [1, 1],
      teeth: 3,
      flag: false,
    })
    watchtower(stones, {
      x: side * 16.5,
      width: 6.6,
      height: 16,
      depth: 1.86,
      columns: 4,
      rows: 7,
      windows: [1, 1, 2],
      teeth: 5,
      flag: true,
    })
  }
  separateJoints(stones)
  return stones
}

export const levels = [
  {
    name: 'Gatehouse',
    goal: 50,
    strict: true,
    blocks: gatehouseCastle(),
    hint: 'Try hitting the supports beneath a tower.',
  },
  {
    name: 'High Citadel',
    goal: 65,
    blocks: citadel(),
    hint: 'The blue granite base resists impacts. Aim at the piers between the arched windows or just above the granite.',
  },
  {
    name: 'Triple Crown',
    goal: 75,
    blocks: tripleCrown(),
    hint: 'Break through the low outer wall, target the twin towers, then bring down the keep. A shot through both gates can reach its base.',
  },
  {
    name: 'Five Towers',
    goal: 75,
    halfWidth: 19.8,
    height: 18,
    blocks: fiveTowers(),
    hint: 'Each tower stands alone. Hit the supports below the lowest arches and watch where the rubble lands.',
  },
]
