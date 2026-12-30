import gsap from 'gsap'
import { SplitText } from 'gsap/SplitText'
gsap.registerPlugin(SplitText)

// Words arrive when the camera reaches them. Each beat owns a stretch of its chapter.
export class Beats {
  constructor() {
    this.list = [...document.querySelectorAll('.chapter')].flatMap((c, chapter) =>
      [...c.querySelectorAll('.beat')].map((el) => ({ el, chapter, a: +el.dataset.in, b: +el.dataset.out, on: false })))
    // only one beat is readable at a time, so each heading stands directly under the page title
    document.querySelectorAll('.beat h3').forEach((h) => h.setAttribute('aria-level', 2))
    const split = SplitText.create('.beat h2,.beat h3,.beat .big', { type: 'words', wordsClass: 'word' })
    split.elements.forEach((h) => h.querySelectorAll('.word').forEach((w, i) => w.style.setProperty('--i', i)))
  }
  update(t) {
    const c = Math.min(5, Math.floor(t)), p = t - c
    for (const b of this.list) {
      const on = b.chapter === c && p >= b.a && p <= b.b
      if (on !== b.on) { b.on = on; b.el.classList.toggle('on', on) }
    }
  }
  // Still positions used when the visitor prefers reduced motion
  still(t) {
    const c = Math.min(5, Math.floor(t)), p = t - c, own = this.list.filter((b) => b.chapter === c)
    const b = own.find((x) => p >= x.a && p <= x.b) || own.reduce((m, x) => (Math.abs(x.a - p) < Math.abs(m.a - p) ? x : m))
    return c + (b.b > 1 ? 1 : (b.a + b.b) / 2)
  }
}
