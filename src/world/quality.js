// Keeps the picture as sharp as the device can really draw it.
// The first level is full quality. A slow frame rate alone is no reason to blur the picture: Safari,
// embedded pages and battery savers cap every page near 30 fps however little there is to draw.
// So before settling for less, it checks that drawing less actually makes the frames come faster.
const median = (a) => a.sort((x, y) => x - y)[a.length >> 1]

export class Governor {
  level = 0; state = 'watch'; buf = []; skip = 60; calm = 0; wait = 4; cap = 0
  constructor(last, apply, { slow = 26, fast = 19, frames = 36, settle = 8 } = {}) {
    Object.assign(this, { last, apply, slow, fast, frames, settle })
  }
  set(i) { if (i === this.level) return; this.level = i; this.skip = this.settle; this.apply(i) }
  tick(ms) {
    if (!this.last) return
    if (ms > 250) { this.skip = Math.max(this.skip, this.settle); return } // the tab was away
    if (this.skip-- > 0) return
    this.buf.push(ms)
    if (this.buf.length < this.frames) return
    const m = median(this.buf); this.buf = []
    this[this.state](m, Math.max(this.slow, this.cap))
  }
  watch(m, limit) {
    if (m > limit && this.level < this.last) { this.ref = m; this.from = this.level; this.set(this.last); this.state = 'probe' }
    else if (this.level && m < this.fast) { if (++this.calm >= this.wait) { this.calm = 0; this.from = this.level; this.set(this.level - 1); this.state = 'rise' } }
    else this.calm = 0
  }
  // everything was turned down: did that help?
  probe(m) {
    this.state = 'watch'
    if (m > this.ref * 0.82) { this.cap = this.ref * 1.2; this.set(this.from) } // no: resolution was never the problem, give it all back
    else if (this.last - 1 > this.from) { this.set(this.last - 1); this.state = 'climb' }
  }
  // it helped: come back up one step at a time, as far as the device allows
  climb(m, limit) {
    if (m > limit) { this.set(this.level + 1); this.state = 'watch' }
    else if (this.level - 1 > this.from) this.set(this.level - 1)
    else this.state = 'watch'
  }
  rise(m, limit) {
    this.state = 'watch'
    if (m > limit) { this.wait *= 2; this.set(this.from) }
  }
}

// What each level draws. `dpr` is device pixels per CSS pixel, `lite` halves the reflection rate and the edge smoothing.
export function ladder(w, h, native, phone) {
  const budget = phone ? 2.9e6 : 5.2e6
  const top = Math.min(native, phone ? 3 : 2, Math.sqrt(budget / (w * h)))
  // never softer than this: about 900 lines on a computer, two thirds of a sharp phone screen
  const floor = Math.min(top, phone ? 1.8 : Math.max(1, 900 / Math.min(w, h)))
  const steps = [top, Math.max(floor, top * 0.85), Math.max(floor, top * 0.72), floor].filter((v, i, a) => !i || a[i - 1] - v > 0.05)
  const levels = steps.map((dpr) => ({ dpr, lite: false }))
  if (!phone) levels.splice(1, 0, { dpr: top, lite: true }); for (const l of levels.slice(2)) l.lite = !phone
  return levels
}
