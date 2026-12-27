import RAPIER from '@dimforge/rapier3d-compat'
import { prism } from './castle.js'

export const STEP = 1 / 60
export const PIVOT = { x: 0, y: 2.6, z: 29.6 }
export const MUZZLE = 4.1
export const TARGET_Z = 1.2
const GRAVITY = 9.81
const SPEED = 54
const RADIUS = 0.65
const RELOAD = 1.08
const BALL_LIFETIME = 6
export const MAX_BALLS = Math.ceil(BALL_LIFETIME / RELOAD)
const STONE_DENSITY = 2.3 // tonnes per cubic metre
const DISPLACEMENT = 0.48
const SHATTER_SPEED = 8.5

export async function initPhysics() {
  await RAPIER.init()
}

// Find the low ballistic arc from the end of the barrel to the target.
export function aimAt(x, y) {
  const dz = PIVOT.z - TARGET_Z
  const range = Math.hypot(x, dz)
  let pitch = Math.atan2(y - PIVOT.y, range)
  for (let i = 0; i < 4; i++) {
    const flight = (range / Math.cos(pitch) - MUZZLE) / SPEED
    pitch = Math.atan2(y - PIVOT.y + (GRAVITY * flight * flight) / 2, range)
  }
  const flat = Math.cos(pitch) / range
  return { x: x * flat, y: Math.sin(pitch), z: -dz * flat }
}

function hull({ profile, depth }) {
  const points = new Float32Array(24)
  let index = 0
  for (const z of [-depth / 2, depth / 2]) {
    for (const [x, y] of profile) {
      points[index++] = x
      points[index++] = y
      points[index++] = z
    }
  }
  return RAPIER.ColliderDesc.convexHull(points)
}

function collider(shape) {
  const [a, b, c, d] = shape.profile
  if (a[1] === b[1] && c[1] === d[1] && a[0] === d[0] && b[0] === c[0]) {
    return RAPIER.ColliderDesc.cuboid(b[0], c[1], shape.depth / 2)
  }
  return hull(shape)
}

function cut(a, b, t) {
  return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]
}

// Split through the depth and across two different diagonals. The pieces
// exactly tile the parent volume, even for the tapered arch stones.
function fragments({ profile: [a, b, c, d], depth, x, y }, direct) {
  const lo = cut(a, b, 0.34),
    hi = cut(d, c, 0.66)
  // Secondary collisions split once, keeping rubble piles cheaper to solve.
  if (!direct) {
    return [prism([a, lo, hi, d], 0, depth, 'chip'), prism([lo, b, c, hi], 0, depth, 'chip')]
  }
  const fraction = 0.5 + 0.12 * Math.sin(15 * x + 7 * y)
  const back = fraction * depth,
    front = depth - back
  const left = cut(a, d, 0.63),
    right = cut(b, c, 0.37)
  return [
    prism([a, lo, hi, d], back / 2, front, 'chip'),
    prism([lo, b, c, hi], back / 2, front, 'chip'),
    prism([a, b, right, left], -front / 2, back, 'chip'),
    prism([left, right, c, d], -front / 2, back, 'chip'),
  ]
}

function transform(p, q, v) {
  const tx = 2 * (q.y * v.z - q.z * v.y)
  const ty = 2 * (q.z * v.x - q.x * v.z)
  const tz = 2 * (q.x * v.y - q.y * v.x)
  return {
    x: p.x + v.x + q.w * tx + q.y * tz - q.z * ty,
    y: p.y + v.y + q.w * ty + q.z * tx - q.x * tz,
    z: p.z + v.z + q.w * tz + q.x * ty - q.y * tx,
  }
}

export class Siege {
  constructor({ blocks, goal, strict }) {
    this.world = new RAPIER.World({ x: 0, y: -GRAVITY, z: 0 })
    this.world.timestep = STEP
    this.world.numSolverIterations = 4
    this.world.integrationParameters.contact_natural_frequency = 42
    this.world.maxCcdSubsteps = 1
    this.events = new RAPIER.EventQueue(true)
    this.world.createCollider(
      RAPIER.ColliderDesc.cuboid(150, 1, 150).setTranslation(0, -1, 0).setFriction(0.88)
    )
    this.stones = new Map()
    this.balls = new Map()
    this.shots = 0
    this.damage = 0
    this.time = 0
    this.readyAt = 0
    this.firedAt = -Infinity
    this.impacts = []
    this.active = false
    this.broken = new Map()
    this.struck = false
    this.position = { x: 0, y: 0, z: 0 }
    this.total = blocks.length
    const threshold = (this.total * goal) / 100
    this.required = strict ? Math.floor(threshold) + 1 : Math.ceil(threshold)
    for (const shape of blocks) this.addStone(shape, shape, { moved: false })
  }

  get won() {
    return this.damage >= this.required
  }
  get ready() {
    return this.time >= this.readyAt
  }

  addStone(shape, pos, source) {
    const body = this.world.createRigidBody(
      RAPIER.RigidBodyDesc.dynamic().setTranslation(pos.x, pos.y, pos.z).setAngularDamping(0.1)
    )
    const stone = this.world.createCollider(
      collider(shape)
        .setDensity(STONE_DENSITY)
        .setFriction(0.78)
        .setRestitution(0.06)
        .setActiveEvents(RAPIER.ActiveEvents.CONTACT_FORCE_EVENTS),
      body
    )
    const strength = shape.kind === 'granite' ? 1.65 : 1
    const breakImpulse = shape.kind === 'chip' ? Infinity : body.mass() * SHATTER_SPEED * strength
    stone.setContactForceEventThreshold((breakImpulse / STEP) * 0.5)
    const entry = { body, shape, source, breakImpulse }
    this.stones.set(stone.handle, entry)
    return entry
  }

  fire(direction) {
    if (!this.ready) return false
    const { x, y, z } = direction
    const body = this.world.createRigidBody(
      RAPIER.RigidBodyDesc.dynamic()
        .setTranslation(PIVOT.x + MUZZLE * x, PIVOT.y + MUZZLE * y, PIVOT.z + MUZZLE * z)
        .setLinvel(x * SPEED, y * SPEED, z * SPEED)
        .setCcdEnabled(true)
    )
    const ball = this.world.createCollider(
      RAPIER.ColliderDesc.ball(RADIUS)
        .setDensity(7.8)
        .setRestitution(0.16)
        .setFriction(0.5)
        .setActiveEvents(RAPIER.ActiveEvents.CONTACT_FORCE_EVENTS),
      body
    )
    this.balls.set(ball.handle, { body, radius: RADIUS, birth: this.time, hit: false })
    this.firedAt = this.time
    this.readyAt = this.time + RELOAD
    this.active = true
    this.shots++
    return true
  }

  fracture(handle, direct) {
    const { shape, source, body } = this.stones.get(handle)
    const q = body.rotation(),
      p = body.translation()
    for (const part of fragments(shape, direct)) {
      const position = transform(p, q, part)
      // Rest positions are in the original, unrotated castle.
      part.x += shape.x
      part.y += shape.y
      part.z += shape.z
      const chip = this.addStone(part, position, source).body
      chip.setRotation(q, true)
      chip.setLinvel(body.velocityAtPoint(chip.worldCom()), true)
      chip.setAngvel(body.angvel(), true)
    }
    this.world.removeRigidBody(body)
    this.stones.delete(handle)
  }

  step() {
    this.time += STEP
    this.world.step(this.events)
    const broken = this.broken
    broken.clear()
    this.events.drainContactForceEvents((event) => {
      const impulse = event.totalForceMagnitude() * STEP
      const a = event.collider1(),
        b = event.collider2()
      const ball = this.balls.get(a) || this.balls.get(b)
      if (ball && !ball.hit && impulse > 1) {
        ball.hit = true
        this.struck = true
        this.impacts.push(ball.body.translation())
      }
      for (const handle of [a, b]) {
        const stone = this.stones.get(handle)
        if (stone && impulse > stone.breakImpulse) {
          broken.set(handle, Boolean(ball || broken.get(handle)))
        }
      }
    })
    // Ignore compression impulses from the initial settling of unhit arches.
    if (this.struck) {
      for (const [handle, direct] of broken) this.fracture(handle, direct)
    }
    this.updateMotion()
  }

  updateMotion() {
    this.active = this.balls.size > 0
    for (const [handle, { body, shape, source }] of this.stones) {
      if (body.isSleeping()) continue
      this.active = true
      const pos = body.translation(this.position)
      if (pos.y < -10) {
        this.world.removeRigidBody(body)
        this.stones.delete(handle)
      }
      if (source.moved) continue
      const distance2 = (pos.x - shape.x) ** 2 + (pos.y - shape.y) ** 2 + (pos.z - shape.z) ** 2
      if (distance2 > DISPLACEMENT ** 2) {
        source.moved = true
        this.damage++
      }
    }
    for (const [handle, ball] of this.balls) {
      if (this.time - ball.birth > BALL_LIFETIME) {
        this.world.removeRigidBody(ball.body)
        this.balls.delete(handle)
      }
    }
  }

  dispose() {
    this.events.free()
    this.world.free()
  }
}
