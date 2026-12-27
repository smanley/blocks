// Paint the distant terrain once per resize. The ground shares the
// camera's vanishing point and grid spacing with the 3D scene.
export function landscape(canvas, width, height, horizon, focal, ratio) {
  canvas.width = Math.round(width * ratio)
  canvas.height = Math.round(height * ratio)
  const ctx = canvas.getContext('2d')
  ctx.scale(ratio, ratio)
  const scale = Math.min(height, width * 0.94)
  let seed = 512
  const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647

  function path(points, color, weight = 1, fill = null) {
    ctx.beginPath()
    for (const [x, y] of points) ctx.lineTo(x, y)
    if (fill) {
      ctx.fillStyle = fill
      ctx.fill()
    }
    ctx.strokeStyle = color
    ctx.lineWidth = weight
    ctx.stroke()
  }
  function wash(x, y, r, color) {
    const glow = ctx.createRadialGradient(x, y, 0, x, y, r)
    glow.addColorStop(0, color)
    glow.addColorStop(1, 'transparent')
    ctx.fillStyle = glow
    ctx.fillRect(x - r, y - r, r * 2, r * 2)
  }
  const sky = ctx.createLinearGradient(0, 0, 0, horizon)
  sky.addColorStop(0, '#030810')
  sky.addColorStop(0.56, '#061623')
  sky.addColorStop(1, '#134153')
  ctx.fillStyle = sky
  ctx.fillRect(0, 0, width, horizon + 1)
  for (let i = 0; i < (width * horizon) / 1230; i++) {
    const x = random() * width,
      y = random() * horizon
    const size = random() ** 4
    ctx.fillStyle = 'rgba(179,230,255,' + (0.15 + random() * 0.75) + ')'
    ctx.fillRect(x, y, 0.65 + size, 0.65 + size)
    if (random() < 0.03) {
      path(
        [
          [x - 2, y],
          [x + 3, y],
        ],
        '#abebff9e',
        0.7
      )
      path(
        [
          [x, y - 3],
          [x, y + 4],
        ],
        '#abebffbb',
        0.8
      )
      wash(x, y, 8, '#8eeaff44')
    }
  }

  const narrow = width < height * 1.48
  const sunX = narrow ? 0.154 * width : 0.124 * width
  const sunY = horizon - scale * (narrow ? 0.29 : 0.247)
  const r = scale * 0.075
  if (sunX > r) {
    wash(sunX, sunY, r * 2.9, '#fa724127')
    wash(sunX, sunY, r * 1.45, '#ff82402b')
    ctx.save()
    ctx.beginPath()
    ctx.arc(sunX, sunY, r, 0, Math.PI * 2)
    ctx.clip()
    const sun = ctx.createLinearGradient(0, sunY - r, 0, sunY + r)
    sun.addColorStop(0, '#ffd182')
    sun.addColorStop(0.55, '#ff8f52')
    sun.addColorStop(1, '#ff4758')
    ctx.fillStyle = sun
    ctx.fillRect(sunX - r, sunY - r, 2 * r, r * 0.78)
    for (let i = 0; i < 9; i++) {
      ctx.fillRect(sunX - r, sunY + r * (-0.195 + i * 0.14), 2 * r, r * (0.117 - i * 0.011))
    }
    ctx.restore()
  }

  // Connect jittered contour lines into triangular facets.
  function mountains(layer, fill, ink, outline) {
    const count = Math.ceil(width / (scale * 0.042))
    const crest = []
    for (let i = -2; i <= count + 2; i++) {
      const x = (i / count) * width
      const peak = Math.abs(Math.sin((x / scale) * 7.3 + layer * 4))
      const side = Math.min(1, Math.abs(x - width / 2) / (0.63 * focal))
      const high = (0.046 + peak * 0.107 + random() * 0.061) * side
      crest.push([x, horizon - (high + 0.027) * scale * (1 - layer * 0.26)])
    }
    path([...crest, [width + 10, horizon], [0, horizon]], outline, 1, fill)
    let prev = crest
    for (let j = 1; j <= 4; j++) {
      const row = crest.map(([x, y]) => [x + (random() - 0.5) * scale * 0.07, y + ((horizon - y) * j) / 4])
      path(row, ink, 0.75)
      for (let i = 1; i < row.length; i++) {
        path([prev[i], row[i], prev[i - 1]], ink, 0.75)
      }
      prev = row
    }
  }
  mountains(0, '#0b2334', '#164054', '#27647a')
  mountains(1, '#061929', '#154157', '#25667c')
  mountains(2, '#06121f', '#113246', '#22566a')

  const floor = ctx.createLinearGradient(0, horizon, 0, height)
  floor.addColorStop(0, '#0a2633')
  floor.addColorStop(0.45, '#051625')
  floor.addColorStop(1, '#030812')
  ctx.fillStyle = floor
  ctx.fillRect(0, horizon, width, height - horizon)
  wash(width / 2, horizon + 0.12 * focal, 0.54 * focal, '#00dbcd13')
  ctx.save()
  ctx.beginPath()
  ctx.rect(0, horizon, width, height - horizon)
  ctx.clip()
  const grid = ctx.createLinearGradient(0, horizon, 0, height)
  grid.addColorStop(0, '#20879d25')
  grid.addColorStop(0.4, '#20aabb6b')
  grid.addColorStop(1, '#1d889940')
  const center = width / 2
  for (let i = -80; i <= 80; i++) {
    path(
      [
        [center, horizon],
        [center + (i * 2.7 * (height - horizon)) / 5.6, height],
      ],
      grid,
      0.9
    )
  }
  for (let depth = 3.6; depth < 195; depth += 2.7) {
    const y = horizon + (5.6 * focal) / depth
    path(
      [
        [0, y],
        [width, y],
      ],
      grid,
      0.9
    )
  }
  ctx.restore()
  path(
    [
      [0, horizon],
      [width, horizon],
    ],
    '#278197',
    1
  )
}
