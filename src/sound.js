// Short filtered noise bursts for the report and stone impacts.
let context, noise
export function enableAudio() {
  if (!window.AudioContext) return
  if (!context) {
    context = new AudioContext()
    noise = context.createBuffer(1, context.sampleRate, context.sampleRate)
    const data = noise.getChannelData(0)
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1
  }
  if (context.state !== 'running') {
    // Mobile audio may be interrupted. Retry on the next user gesture.
    context.resume().catch(() => {})
  }
}

export function boom(impact) {
  if (!context) return
  const t = context.currentTime
  const source = context.createBufferSource()
  const filter = context.createBiquadFilter()
  const gain = context.createGain()
  source.buffer = noise
  filter.frequency.setValueAtTime(impact ? 3900 : 1800, t)
  filter.frequency.exponentialRampToValueAtTime(impact ? 260 : 90, t + 0.13)
  gain.gain.setValueAtTime(impact ? 0.65 : 1.3, t)
  gain.gain.exponentialRampToValueAtTime(0.001, t + (impact ? 0.39 : 0.89))
  source.connect(filter).connect(gain).connect(context.destination)
  source.start()
}
