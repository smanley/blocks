import './style.css'
import { Siege, STEP, initPhysics, aimAt } from './physics.js'
import { levels } from './castle.js'
import { View } from './view.js'
import { enableAudio, boom } from './sound.js'

const $ = (selector) => document.querySelector(selector)
const clamp = (n, min, max) => Math.max(min, Math.min(max, n))
const status = $('#status')
const picker = $('#level')
const next = $('#next')
const levelFromHash = () =>
  Math.max(
    0,
    levels.findIndex((_, i) => location.hash === '#level-' + (i + 1))
  )
const help = $('dialog')

async function start() {
  await initPhysics()
  levels.forEach(({ name }, i) =>
    picker.add(new Option(`Level ${String(i + 1).padStart(2, '0')}  /  ${name}`, i))
  )
  let level = levelFromHash()
  let sim = new Siege(level)
  const view = new View(4 * Math.max(...levels.map((l) => l.blocks.length)))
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
    status.hidden = !sim.won
    $('#fire').disabled = !sim.ready
  }

  function showLevel() {
    picker.selectedIndex = level
    const { goal, strict, hint } = levels[level]
    $('#target').textContent = `Target ${strict ? '>' : '≥'} ${goal}%`
    $('#damage').style.setProperty('--goal', goal + '%')
    $('#objective').textContent = `Move at least ${sim.required} of ${sim.total} stones to win.`
    $('#hint').textContent = hint
    const last = level === levels.length - 1
    $('#status span').textContent = levels[level].name + (last ? ' · Victory' : ' breached')
    next.textContent = last ? 'Play again' : 'Next level →'
    next.hidden = false
    document.body.dataset.level = level + 1
    score()
  }

  function reset() {
    sim.dispose()
    sim = new Siege(level)
    aim({ x: 0, y: 6.84 })
    view.sparks.length = 0
    accumulator = 0
    dirty = true
    showLevel()
  }

  picker.onchange = () => {
    picker.blur()
    location.hash = 'level-' + (picker.selectedIndex + 1)
  }
  next.onclick = () => {
    location.hash = 'level-' + (((level + 1) % levels.length) + 1)
  }
  window.addEventListener('hashchange', () => {
    const selected = levelFromHash()
    if (selected !== level) {
      level = selected
      reset()
    }
  })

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
    if (help.open || e.target === picker || e.ctrlKey || e.metaKey || e.altKey) return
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
  showLevel()
  requestAnimationFrame(frame)
}

start().catch((error) => {
  status.textContent = 'Unable to start. Enable WebGL 2 and WebAssembly.'
  console.error(error)
})
