// Convex stone profiles in counterclockwise order, extruded along Z.
// Keep the drawing and collision hulls on the same set of vertices.
export function prism(points, z, depth, kind = 'stone') {
  const x = points.reduce((sum, p) => sum + p[0], 0) / 4
  const y = points.reduce((sum, p) => sum + p[1], 0) / 4
  const profile = points.map(([px, py]) => [px - x, py - y])
  return { x, y, z, profile, depth, kind }
}

function box(x, bottom, z, width, height, depth, kind) {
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
function course(stones, x, y, z, width, height, depth, bond, kind) {
  let left = x - width / 2
  const unit = width / bond.reduce((a, b) => a + b)
  for (const length of bond) {
    const w = length * unit
    stones.push(box(left + w / 2, y, z, w, height, depth, kind))
    left += w
  }
  return y + height
}

function crown(stones, x, y, z, width, depth, count, flag) {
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
  // The outer joints also define the spandrels. The keystone is held
  // by compression between its neighbors, with no hidden support.
  const polar = (r, i) => [r * Math.cos((i * Math.PI) / 9), spring + r * Math.sin((i * Math.PI) / 9)]
  for (let i = 0; i < 9; i++) {
    const key = i === 4
    const inside = key ? radius - 0.22 : radius
    stones.push(
      prism(
        [polar(inside, i), polar(outer, i), polar(outer, i + 1), polar(inside, i + 1)],
        0,
        d + (key ? 0.98 : 0.48),
        key ? 'key' : 'trim'
      )
    )
    if (key) continue
    const [a, b] = [polar(outer, i), polar(outer, i + 1)]
    const edge = i < 4 ? half : -half
    stones.push(prism([a, [edge, a[1]], [edge, b[1]], b], 0, d))
  }

  let y = polar(outer, 4)[1]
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

export function castle() {
  const stones = []
  gatehouse(stones)
  for (const side of [-1, 1]) {
    turret(stones, side * 14.24)
    curtain(stones, side)
  }
  return stones
}
