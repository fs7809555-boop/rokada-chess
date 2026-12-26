import { options } from './storage'

let ctx: AudioContext | undefined
export function unlock() {
  if (!options.get().sound || !window.AudioContext) return
  try {
    ctx ??= new AudioContext()
    if (ctx.state === 'suspended') void ctx.resume().catch(() => undefined)
  } catch { /* The device has disabled audio. */ }
}
// Brief filtered noise bursts simulate a wood piece touching the board.
export function tap(capture = false, check = false) {
  const prefs = options.get()
  if (prefs.haptic) window.RokadaNative?.pulse()
  if (!prefs.sound || !ctx) return
  const audio = ctx
  function knock(delay: number, hz: number, volume: number) {
    const length = Math.round(audio.sampleRate * .098)
    const b = audio.createBuffer(1, length, audio.sampleRate)
    const data = b.getChannelData(0)
    for (let i = 0; i < length; i++) data[i] = (Math.random() * 2 - 1) * Math.exp(-7 * i / length)
    const src = audio.createBufferSource(), gain = audio.createGain(), filter = audio.createBiquadFilter()
    src.buffer = b
    filter.type = 'bandpass'
    filter.Q.value = 3.4
    filter.frequency.value = hz
    gain.gain.value = volume
    src.connect(filter).connect(gain).connect(audio.destination)
    src.start(audio.currentTime + delay)
  }
  knock(0, capture ? 625 : 885, 1)
  knock(.012, 1670, .48)
  if (capture) knock(.06, 725, 1)
  if (check) knock(.155, 2380, .67)
}
