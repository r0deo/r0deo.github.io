// The only sound is desert wind, synthesised here. There is no music and there are no audio files.
let ctx, master, air, on = false, place = 0

// how much of it reaches each chapter: city, palace hall, carpet flight, treasury, observatory, contact
const EXPOSED = [0.85, 0.28, 1, 0.22, 0.5, 0.7]
const breeze = () => EXPOSED[place]

function start() {
  ctx = new (window.AudioContext || window.webkitAudioContext)()
  master = ctx.createGain(); master.gain.value = 0; master.connect(ctx.destination)
  wind()
}
// Three layers on each side: a low body, a mid rush that swells and falls in gusts, and dry sand hissing past.
function wind() {
  const sr = ctx.sampleRate, len = sr * 11
  air = ctx.createGain(); air.gain.value = breeze(); air.connect(master)
  const slow = (hz, depth, base, param) => { const o = ctx.createOscillator(), g = ctx.createGain(); o.frequency.value = hz; g.gain.value = depth; param.value = base; o.connect(g).connect(param); o.start() }
  ;[-1, 1].forEach((side) => {
    const b = ctx.createBuffer(1, len, sr), d = b.getChannelData(0); let p0 = 0, p1 = 0, p2 = 0
    for (let i = 0; i < len; i++) { const w = Math.random() * 2 - 1; p0 = 0.99765 * p0 + w * 0.099; p1 = 0.963 * p1 + w * 0.2965; p2 = 0.57 * p2 + w * 1.0527; d[i] = (p0 + p1 + p2 + w * 0.1848) * 0.2 }
    for (let i = 0; i < sr; i++) { const k = i / sr; d[i] = d[i] * Math.sqrt(k) + d[len - sr + i] * Math.sqrt(1 - k) } // no seam when it loops
    const n = ctx.createBufferSource(); n.buffer = b; n.loop = true; n.loopEnd = 10; n.playbackRate.value = 1 + side * 0.03
    const pan = ctx.createStereoPanner(); pan.pan.value = side * 0.7; pan.connect(air)
    const layer = (type, f, q, vol, gusts) => {
      const flt = ctx.createBiquadFilter(), g = ctx.createGain(); flt.type = type; flt.Q.value = q
      slow(0.053 + side * 0.009, f * 0.32, f, flt.frequency)
      slow(0.11 + side * 0.017, vol * gusts * 0.6, vol, g.gain); slow(0.037 - side * 0.006, vol * gusts * 0.4, vol, g.gain)
      n.connect(flt).connect(g).connect(pan)
    }
    layer('lowpass', 240, 0.4, 0.55, 0.45); layer('bandpass', 620, 1.1, 0.5, 0.85); layer('highpass', 4200, 0.3, 0.05, 0.95)
    n.start()
  })
}
// the wind answers when something happens: the city wakes, a lantern is lit
export function gust(k = 1) {
  if (!on) return
  const g = air.gain, t = ctx.currentTime
  g.cancelScheduledValues(t); g.setTargetAtTime(breeze() * (1 + k), t, 0.5); g.setTargetAtTime(breeze(), t + 1.6, 1.4)
}
export function enter(chapter) {
  if (chapter === place) return
  place = chapter
  if (ctx) { air.gain.cancelScheduledValues(ctx.currentTime); air.gain.setTargetAtTime(breeze(), ctx.currentTime, 1.2) }
}
export async function toggle() {
  if (!ctx) start()
  on = !on
  if (on) await ctx.resume()
  master.gain.cancelScheduledValues(ctx.currentTime); master.gain.setTargetAtTime(on ? 0.75 : 0, ctx.currentTime, 0.5)
  return on
}
document.addEventListener('visibilitychange', () => { if (ctx && on) document.hidden ? ctx.suspend() : ctx.resume() })
