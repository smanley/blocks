import './style.css'
import { Siege, STEP, initPhysics, aimAt } from './physics.js'
import { View } from './view.js'
import { enableAudio, boom } from './sound.js'

const $ = (selector) => document.querySelector(selector)
const clamp = (n, min, max) => Math.max(min, Math.min(max, n))
const status = $('#status')
const help = $('dialog')

async function start() {
  await initPhysics()
  let sim = new Siege()
  const view = new View(sim.total * 4)
  const target = { x: 0, y: 6.84 }
  let sound = true,
    accumulator = 0,
    dirty = true
  const keys = new Set()

  function score() {
    const percentage = Math.floor((1000 * sim.damage) / sim.total) / 10
    $('#percent').textContent = percentage + '%'
    $('#damage').setAttribute('aria-valuenow', percentage)
    $('#damage i').style.width = percentage + '%'
    $('#count').textContent = String(sim.shots).padStart(2, '0')
    status.textContent = sim.won ? 'Castle breached · Victory' : ''
    $('#fire').disabled = !sim.ready
  }

  function reset() {
    sim.dispose()
    sim = new Siege()
    aim({ x: 0, y: 6.84 })
    view.sparks.length = 0
    accumulator = 0
    dirty = true
    score()
  }

  function fire() {
    if (help.open || !sim.fire(aimAt(target.x, target.y))) return
    if (sound) {
      enableAudio()
      boom(false)
    }
    dirty = true
    score()
  }

  function aim({ x, y }) {
    target.x = clamp(x, -19, 19)
    target.y = clamp(y, 0.24, 15)
    dirty = true
  }

  function point(e) {
    const location = view.target(e.clientX, e.clientY)
    const inside = Math.abs(location.x) <= 19 && location.y >= 0 && location.y <= 15
    if (e.pointerType === 'mouse') {
      e.currentTarget.style.cursor = inside ? 'none' : 'default'
      if (!inside) return false
    }
    aim(location)
    return true
  }

  $('main').addEventListener('pointermove', point)
  $('main').addEventListener('pointerdown', (e) => {
    if (e.button !== 0) return
    if (!point(e)) return
    if (e.pointerType === 'mouse') fire()
  })
  $('#fire').onclick = fire
  $('#reset').onclick = reset
  $('#sound').onclick = () => {
    sound = !sound
    $('#sound').classList.toggle('off', !sound)
    $('#sound').ariaLabel = $('#sound').title = sound ? 'Mute sound' : 'Enable sound'
    if (sound) enableAudio()
  }
  $('#help').onclick = () => help.showModal()
  $('#close').onclick = () => help.close()
  window.addEventListener('keydown', (e) => {
    if (help.open || e.ctrlKey || e.metaKey || e.altKey) return
    if (e.code.startsWith('Arrow')) keys.add(e.code)
    if (e.code === 'Space') {
      e.preventDefault()
      if (!e.repeat) fire()
    }
    if (e.code === 'KeyR' && !e.repeat) reset()
  })
  window.addEventListener('keyup', (e) => keys.delete(e.code))
  window.addEventListener('blur', () => keys.clear())
  window.addEventListener('resize', () => {
    view.resize()
    dirty = true
  })

  let last = performance.now()
  function frame(now) {
    requestAnimationFrame(frame)
    const dt = clamp((now - last) / 1000, 0, 0.1)
    last = now
    if (help.open) return
    if (keys.size) {
      aim({
        x: target.x + 12 * dt * (keys.has('ArrowRight') - keys.has('ArrowLeft')),
        y: target.y + 12 * dt * (keys.has('ArrowUp') - keys.has('ArrowDown')),
      })
    }
    if (sim.active) {
      const damage = sim.damage,
        ready = sim.ready
      accumulator += dt
      while (accumulator >= STEP) {
        sim.step()
        accumulator -= STEP
      }
      if (damage !== sim.damage || ready !== sim.ready) score()
      for (const point of sim.impacts) {
        view.burst(point)
        if (sound) boom(true)
      }
      sim.impacts.length = 0
      dirty = true
    }
    if (dirty) view.draw(sim, target, aimAt(target.x, target.y), dt)
    dirty = false
  }
  score()
  requestAnimationFrame(frame)
}

start().catch((error) => {
  status.textContent = 'Unable to start. Enable WebGL 2 and WebAssembly.'
  console.error(error)
})
