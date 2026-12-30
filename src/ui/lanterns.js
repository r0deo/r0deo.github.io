import gsap from 'gsap'
import { NOTES } from '../data.js'
import { gust } from '../audio.js'

// The hunt: nine lanterns, counted in binary, so the ninth reads 1001.
export class Hunt {
  found = new Set()
  constructor(world, ids) {
    this.world = world; this.ids = ids
    this.count = document.getElementById('count'); this.note = document.getElementById('note'); this.plain = document.getElementById('plain'); this.box = document.querySelector('.count')
    this.wicks = new Map()
    const layer = document.getElementById('wicks')
    world.secretsOnScreen((o, k, i) => {
      const b = document.createElement('button')
      b.className = 'wick'; b.type = 'button'; b.setAttribute('aria-label', 'Light the hidden lantern')
      b.onclick = () => { world.sets[k].secretLamps.target[i] = 1; b.disabled = true; b.classList.add('lit'); this.light(`${ids[k]}-${i}`) }
      layer.append(b); this.wicks.set(o, b)
    })
  }
  light(id) {
    if (this.found.has(id)) return
    this.found.add(id)
    const n = this.found.size
    gust(0.6)
    const bits = n.toString(2).padStart(4, '0')
    ;[...this.count.children].forEach((b, i) => { b.textContent = bits[i]; b.classList.toggle('one', bits[i] === '1') })
    this.count.setAttribute('aria-label', `${n} of 9 lanterns lit`); this.plain.textContent = `${n} of 9`
    this.box.classList.add('on')
    gsap.fromTo(this.count, { scale: 1.35 }, { scale: 1, duration: 1.2, ease: 'elastic.out(1,.5)', transformOrigin: '0 100%' })
    this.say(n === 1 && id !== 'arrival-wake' ? NOTES[id] + ' One lantern lit, eight to find.' : NOTES[id])
    if (n === 9) gsap.delayedCall(4.5, () => this.finale())
  }
  say(text) {
    this.note.textContent = text; this.note.classList.add('on')
    this.quiet?.kill(); this.quiet = gsap.delayedCall(9, () => this.note.classList.remove('on'))
  }
  // a message belongs to the chapter it was found in
  hush() { this.quiet?.kill(); this.note.classList.remove('on') }
  update() {
    this.world.secretsOnScreen((o, k, i, at) => {
      const b = this.wicks.get(o)
      b.classList.toggle('on', !!at && !b.disabled)
      if (at) b.style.transform = `translate(${at.x}px,${at.y}px)`
    })
  }
  finale() {
    const d = document.getElementById('ninth')
    d.showModal()
    const c = d.querySelector('canvas'), x = c.getContext('2d'), dpr = Math.min(devicePixelRatio, 2), W = (c.width = innerWidth * dpr), H = (c.height = innerHeight * dpr)
    // embers gather into the maker's signature
    const o = document.createElement('canvas'); o.width = W; o.height = H
    const y = o.getContext('2d'), s = Math.min(W * 0.34, H * 0.26); y.font = `700 ${s}px "Aref Ruqaa"`; y.textAlign = 'center'; y.direction = 'rtl'; y.fillText('علي', W / 2, H * 0.24)
    const im = y.getImageData(0, 0, W, H).data, pts = [], q = Math.max(3, Math.round(Math.sqrt((W * H) / 90000)))
    for (let j = 0; j < H * 0.6; j += q) for (let i = 0; i < W; i += q) if (im[(j * W + i) * 4 + 3] > 120) pts.push([i, j, Math.random() * W, H + Math.random() * H * 0.6, Math.random()])
    const still = matchMedia('(prefers-reduced-motion:reduce)').matches, t0 = performance.now()
    const draw = (now) => {
      if (!d.open) return
      const t = still ? 9 : (now - t0) / 1000; x.globalCompositeOperation = 'source-over'; x.clearRect(0, 0, W, H); x.globalCompositeOperation = 'lighter'
      for (const [tx, ty, sx, sy, r] of pts) {
        const k = Math.min(1, Math.max(0, (t - r * 1.6) / 2.6)), e = 1 - (1 - k) ** 4, w = Math.sin(t * 1.5 + r * 30) * dpr
        x.fillStyle = `rgba(255,${150 + r * 80},${70 + r * 60},${0.25 + 0.65 * e * (0.7 + 0.3 * Math.sin(t * 3 + r * 50))})`
        x.fillRect(sx + (tx - sx) * e + Math.sin(e * 6 + r * 6) * (1 - e) * 120 + w, sy + (ty - sy) * e + w, q * 0.62, q * 0.62)
      }
      if (!still) requestAnimationFrame(draw)
    }
    requestAnimationFrame(draw)
    gust(1.2)
  }
}

