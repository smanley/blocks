import * as THREE from 'three'
import { masonry } from './masonry.js'
import { cannon } from './cannon.js'
import { landscape } from './landscape.js'
import { TARGET_Z, MAX_BALLS, PIVOT, MUZZLE } from './physics.js'

const eye = new THREE.Vector3(0, 5.6, 36)
const gold = new THREE.MeshBasicMaterial({ color: 0xffb74e, side: THREE.DoubleSide })

function pennant() {
  const flag = new THREE.Group()
  const cloth = new THREE.Shape()
  cloth.moveTo(0, 2.91)
  cloth.bezierCurveTo(0.9, 3.32, 1.53, 2.47, 2.6, 2.84)
  cloth.lineTo(2, 2.27)
  cloth.lineTo(2.59, 1.92)
  cloth.bezierCurveTo(1.65, 1.61, 0.95, 2.38, 0, 1.91)
  const fabric = new THREE.ShapeGeometry(cloth)
  flag.add(new THREE.Mesh(new THREE.CylinderGeometry(0.036, 0.045, 2.74, 6).translate(0, 1.65, 0), gold))
  flag.add(new THREE.Mesh(new THREE.OctahedronGeometry(0.106).translate(0, 3.09, 0), gold))
  flag.add(new THREE.Mesh(fabric, new THREE.MeshBasicMaterial({ color: 0xff8535, side: THREE.DoubleSide })))
  flag.add(
    new THREE.LineSegments(new THREE.EdgesGeometry(fabric), new THREE.LineBasicMaterial({ color: 0xffda79 }))
  )
  return flag
}

function projectile() {
  const ball = new THREE.Mesh(
    new THREE.IcosahedronGeometry(1, 1),
    new THREE.MeshBasicMaterial({ color: 0xb44811 })
  )
  ball.add(
    new THREE.LineSegments(
      new THREE.EdgesGeometry(ball.geometry),
      new THREE.LineBasicMaterial({ color: 0xffda84 })
    )
  )
  return ball
}

function perspective(camera, width, height, horizon, focal) {
  camera.aspect = width / height
  camera.fov = (360 / Math.PI) * Math.atan(height / (2 * focal))
  camera.setViewOffset(width, height, 0, height / 2 - horizon, width, height)
  camera.updateProjectionMatrix()
}

export class View {
  constructor() {
    this.renderer = new THREE.WebGLRenderer({
      canvas: document.querySelector('#scene'),
      alpha: true,
      antialias: true,
    })
    this.renderer.autoClear = false
    this.renderer.setClearColor(0x000000, 0)
    this.world = new THREE.Scene()
    this.camera = new THREE.PerspectiveCamera(50, 1, 0.1, 200)
    this.camera.position.copy(eye)
    this.gunCamera = this.camera.clone()
    this.flags = Array.from({ length: 3 }, pennant)
    this.balls = Array.from({ length: MAX_BALLS }, projectile)
    this.world.add(...this.flags, ...this.balls)
    this.foreground = new THREE.Scene()
    this.gun = cannon()
    const light = new THREE.DirectionalLight(0xffe7b4, 2.8)
    light.position.set(-3, 6, -1)
    this.foreground.add(this.gun.mount, light, new THREE.AmbientLight(0xffb564, 1))
    this.reticle = document.querySelector('#reticle')
    this.effects = document.querySelector('#effects').getContext('2d')
    this.sparks = []
  }

  prepare({ blocks, halfWidth = 0, height = 0 }) {
    // Reserve enough instances for four pieces per stone, reusing buffers
    // across restarts and smaller castles.
    const capacity = blocks.length * 4
    if (!this.stones || this.stones.mesh.instanceMatrix.count < capacity) {
      if (this.stones) {
        const { mesh } = this.stones
        this.world.remove(mesh)
        mesh.dispose()
        mesh.geometry.dispose()
        mesh.material.dispose()
      }
      this.stones = masonry(capacity)
      this.world.add(this.stones.mesh)
    }
    this.limitX = Math.max(19, halfWidth + 0.4)
    this.limitY = Math.max(15, height + 0.3)
    this.resize()
  }

  resize() {
    const w = innerWidth,
      h = innerHeight
    // Keep touch targets and canvases in the same coordinate system during rotation.
    this.width = w
    this.height = h
    document.body.style.width = w + 'px'
    document.body.style.height = h + 'px'
    // Keep the static landscape sharp and bound fill cost on Retina displays.
    const ratio = Math.min(devicePixelRatio, 1.5, Math.sqrt(900000 / (w * h)))
    this.stones.setPixelRatio(ratio)
    // Leave room for the pennants and controls on the tallest stages.
    this.focal = Math.min(1.05 * h, 0.9 * w, (12.8 * h) / (this.limitY - 3.2))
    if (this.limitX > 19) this.focal = Math.min(this.focal, (16.3 * w) / this.limitX)
    this.horizon = h * (w < h ? 0.49 : 0.535)
    this.renderer.setDrawingBufferSize(w, h, ratio)
    perspective(this.camera, w, h, this.horizon, this.focal)
    const gunFocal = Math.min(1.05 * h, 1.18 * w)
    const gunHorizon = (w < h ? 0.96 : 1.075) * h - 0.48 * gunFocal
    perspective(this.gunCamera, w, h, gunHorizon, gunFocal)
    this.gunOffset = gunHorizon - this.horizon
    this.gunFocal = gunFocal
    landscape(document.querySelector('#land'), w, h, this.horizon, this.focal, Math.min(devicePixelRatio, 2))
    this.effects.canvas.width = w
    this.effects.canvas.height = h
  }

  get aimScale() {
    return (eye.z - TARGET_Z) / this.focal
  }

  target(x, y) {
    const scale = this.aimScale
    return { x: (x - this.width / 2) * scale, y: eye.y + (this.horizon - y) * scale }
  }

  project({ x, y, z }) {
    const scale = this.focal / (eye.z - z)
    return [this.width / 2 + x * scale, this.horizon + (eye.y - y) * scale]
  }

  burst(point) {
    for (let i = 0; i < 40; i++) {
      const angle = i * 2.4,
        speed = Math.random() * 9
      this.sparks.push({
        ...point,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed + 1,
        life: Math.random() * 0.48,
      })
    }
  }

  updateStones(stones) {
    this.stones.update(stones)
    let index = 0
    for (const { body, shape } of stones.values()) {
      if (shape.kind !== 'flag') continue
      const flag = this.flags[index++]
      flag.visible = true
      flag.position.copy(body.translation())
      flag.quaternion.copy(body.rotation())
      flag.scale.setScalar(shape.x === 0 ? 1.04 : 0.86)
    }
    for (; index < this.flags.length; index++) this.flags[index].visible = false
  }

  draw(sim, aim, direction) {
    const dt = this.lastStones === sim.stones ? sim.time - this.lastTime : 0
    if (dt || this.lastStones !== sim.stones) {
      this.updateStones(sim.stones)
      this.lastStones = sim.stones
      this.lastTime = sim.time
    }
    let index = 0
    for (const { body, radius, birth } of sim.balls.values()) {
      const ball = this.balls[index++]
      ball.visible = true
      ball.scale.setScalar(radius)
      body.translation(ball.position)
      // Ease away from the close-up gun framing as the shot leaves the muzzle.
      const blend = Math.max(0, 1 - (sim.time - birth) / 0.24) ** 2
      const zoom = 1 + blend * (this.gunFocal / this.focal - 1)
      ball.scale.multiplyScalar(zoom)
      ball.position.x *= zoom
      ball.position.y =
        eye.y +
        (ball.position.y - eye.y) * zoom -
        (blend * this.gunOffset * (eye.z - ball.position.z)) / this.focal
      ball.quaternion.copy(body.rotation())
    }
    for (; index < this.balls.length; index++) this.balls[index].visible = false
    const elapsed = sim.time - sim.firedAt
    this.gun.aim(direction, 0.65 * Math.exp(-9 * elapsed))
    this.renderer.clear()
    this.renderer.render(this.world, this.camera)
    this.renderer.clearDepth()
    this.renderer.render(this.foreground, this.gunCamera)
    const [x, y] = this.project({ ...aim, z: TARGET_Z })
    this.reticle.style.transform = `translate(${x}px,${y}px)`
    this.drawEffects(direction, elapsed, dt)
  }

  drawEffects(direction, elapsed, dt) {
    const ctx = this.effects
    const visible = elapsed < 0.16 || this.sparks.length > 0
    if (this.effectsVisible) ctx.clearRect(0, 0, this.width, this.height)
    this.effectsVisible = visible
    if (!visible) return
    if (elapsed < 0.16) {
      const scale = this.gunFocal / (eye.z - PIVOT.z - MUZZLE * direction.z)
      const x = this.width / 2 + MUZZLE * direction.x * scale
      const y = this.horizon + this.gunOffset + (eye.y - PIVOT.y - MUZZLE * direction.y) * scale
      const radius = scale * (1.55 + elapsed * 6)
      const flash = ctx.createRadialGradient(x, y, 0, x, y, radius)
      flash.addColorStop(0, '#fffbe3')
      flash.addColorStop(0.42, '#ffa037c0')
      flash.addColorStop(1, '#ff510000')
      ctx.globalAlpha = 1 - elapsed / 0.16
      ctx.fillStyle = flash
      ctx.fillRect(x - radius, y - radius, radius * 2, radius * 2)
      ctx.globalAlpha = 1
    }
    ctx.lineWidth = 1.8
    for (const p of this.sparks) {
      const [x, y] = this.project(p)
      p.life -= dt
      p.vy -= dt * 12
      p.x += p.vx * dt
      p.y += p.vy * dt
      ctx.strokeStyle = p.life > 0.19 ? '#ffe693' : '#ff8535'
      ctx.beginPath()
      ctx.moveTo(x, y)
      ctx.lineTo(x + p.vx * 1.3, y - p.vy * 1.3)
      ctx.stroke()
    }
    if (this.sparks.length) this.sparks = this.sparks.filter((p) => p.life > 0)
  }
}
