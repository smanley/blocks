import './style.css'
import { Siege, STEP, initPhysics, aimAt } from './physics.js'
import { levels } from './castle.js'
import { randomCastle, STAGES } from './random.js'
import { View } from './view.js'
import { enableAudio, boom } from './sound.js'

const $ = (selector) => document.querySelector(selector)
const clamp = (n, min, max) => Math.max(min, Math.min(max, n))
const status = $('#status')
const picker = $('#level')
const next = $('#next')
const help = $('dialog')
const number = (n) => String(n).padStart(2, '0')
const newSeed = () =>
  Math.floor(Math.random() * 0x100000000)
    .toString(16)
    .padStart(8, '0')

function route() {
  if (location.hash === '#random') {
    history.replaceState(null, '', '#random-1-' + newSeed())
  }
  const match = /^#random-(\d+)-([0-9a-f]{8})$/i.exec(location.hash)
  if (match && +match[1] >= 1 && +match[1] <= STAGES) {
    return { stage: +match[1], seed: match[2] }
  }
  const index = levels.findIndex((_, i) => location.hash === '#level-' + (i + 1))
  return { stage: Math.max(0, index) + 1 }
}

async function start() {
  await initPhysics()
  const view = new View()
  let sim, stage, seed, castle, drag
  let campaignStage = 1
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

  function loadLevel() {
    const selected = route()
    stage = selected.stage
    seed = selected.seed
    castle = seed ? randomCastle(parseInt(seed, 16), stage) : levels[stage - 1]
    if (!seed) campaignStage = stage
    const { goal, strict, hint, name } = castle
    const count = seed ? STAGES : levels.length
    const last = stage === count
    picker.replaceChildren()
    for (let i = 1; i <= count; i++) {
      const label = seed
        ? `Stage ${number(i)} / ${number(count)}`
        : `Level ${number(i)} / ${levels[i - 1].name}`
      picker.add(new Option(label, i - 1))
    }
    picker.selectedIndex = stage - 1
    $('#campaign').setAttribute('aria-pressed', !seed)
    $('#random').setAttribute('aria-pressed', Boolean(seed))
    $('#shuffle').hidden = !seed
    $('#target').textContent = `Target ${strict ? '>' : '≥'} ${goal}%`
    $('#damage').style.setProperty('--goal', goal + '%')
    $('#rules').textContent = seed
      ? 'Each stage gets bigger. Shuffle generates a new castle at this stage. Reset retries this layout.'
      : 'Use the level selector to switch castles or choose Next level after a victory.'
    $('#hint').textContent = hint
    $('#status span').textContent = name + (last ? ' · Victory' : ' breached')
    next.textContent = last ? (seed ? 'New run' : 'Play again') : seed ? 'Next stage →' : 'Next level →'
    next.hidden = false
    document.body.dataset.level = seed ? 'random' : stage
    view.prepare(castle)
    reset()
  }

  function reset() {
    drag = null
    sim?.dispose()
    sim = new Siege(castle)
    $('#objective').textContent = `Move at least ${sim.required} of ${sim.total} stones to win.`
    aim({ x: 0, y: 6.84 })
    view.sparks.length = 0
    accumulator = 0
    dirty = true
    score()
  }

  function go(n, key) {
    location.hash = key ? `random-${n}-${key}` : `level-${n}`
  }
  $('#campaign').onclick = () => {
    if (seed) go(campaignStage)
  }
  $('#random').onclick = () => {
    if (!seed) go(1, newSeed())
  }
  $('#shuffle').onclick = () => go(stage, newSeed())
  picker.onchange = () => {
    picker.blur()
    go(picker.selectedIndex + 1, seed)
  }
  next.onclick = () => {
    if (seed && stage === STAGES) go(1, newSeed())
    else go((stage % (seed ? STAGES : levels.length)) + 1, seed)
  }
  window.addEventListener('hashchange', loadLevel)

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
    target.x = clamp(x, -view.limitX, view.limitX)
    target.y = clamp(y, 0.24, view.limitY)
    dirty = true
  }

  function point(e) {
    const location = view.target(e.clientX, e.clientY)
    const inside = Math.abs(location.x) <= view.limitX && location.y >= 0 && location.y <= view.limitY
    if (e.pointerType === 'mouse') e.currentTarget.style.cursor = inside ? 'none' : 'default'
    if (inside) aim(location)
    return inside
  }

  // Touch drags move the existing aim by the same distance on either axis.
  // Only taps within the range place the crosshair directly under the finger.
  const range = $('main')
  function moveThumb(e) {
    const dx = e.clientX - drag.x
    const dy = e.clientY - drag.y
    if (!drag.moved && dx * dx + dy * dy < 9) return
    drag.moved = true
    drag.x = e.clientX
    drag.y = e.clientY
    const scale = view.aimScale
    aim({ x: target.x + dx * scale, y: target.y - dy * scale })
  }

  range.addEventListener('pointerdown', (e) => {
    if (e.button !== 0 || drag) return
    if (e.pointerType === 'touch') {
      drag = { id: e.pointerId, x: e.clientX, y: e.clientY, moved: false }
      range.setPointerCapture(e.pointerId)
    } else if (point(e) && e.pointerType === 'mouse') fire()
  })
  range.addEventListener('pointermove', (e) => {
    if (drag?.id === e.pointerId) moveThumb(e)
    else if (!drag && e.pointerType !== 'touch') point(e)
  })
  range.addEventListener('pointerup', (e) => {
    if (drag?.id !== e.pointerId) return
    moveThumb(e)
    if (!drag.moved) point(e)
    drag = null
  })
  function cancelDrag(e) {
    if (drag?.id === e.pointerId) drag = null
  }
  range.addEventListener('pointercancel', cancelDrag)
  range.addEventListener('lostpointercapture', cancelDrag)
  // Browsers can suppress a click after a fast drag or during a second touch.
  // The reload check in fire() also guards against a follow-up click.
  const trigger = $('#fire')
  trigger.addEventListener('pointerup', (e) => {
    if (e.pointerType === 'touch' && trigger.contains(document.elementFromPoint(e.clientX, e.clientY))) fire()
  })
  trigger.onclick = fire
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

  let last = performance.now()
  function frame(now) {
    requestAnimationFrame(frame)
    // Bound catch-up work after a slow frame or a suspended tab.
    const dt = clamp((now - last) / 1000, 0, 2 * STEP)
    last = now
    // WebKit can update the viewport after the rotation event.
    if (view.width !== innerWidth || view.height !== innerHeight) {
      drag = null
      view.resize()
      dirty = true
    }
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
        dirty = true
        sim.step()
        accumulator -= STEP
      }
      if (damage !== sim.damage || ready !== sim.ready) score()
      for (const point of sim.impacts) {
        view.burst(point)
        if (sound) boom(true)
      }
      sim.impacts.length = 0
    }
    if (dirty) view.draw(sim, target, aimAt(target.x, target.y))
    dirty = false
  }
  loadLevel()
  requestAnimationFrame(frame)
}

start().catch((error) => {
  status.textContent = 'Unable to start. Enable WebGL 2 and WebAssembly.'
  console.error(error)
})
