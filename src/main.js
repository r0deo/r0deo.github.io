import '@fontsource/aref-ruqaa/latin-400.css'
import '@fontsource/aref-ruqaa/arabic-700.css'
import '@fontsource/alegreya-sans/latin-400.css'
import '@fontsource/alegreya-sans/latin-500.css'
import '@fontsource/alegreya-sans/latin-700.css'
import '@fontsource/alegreya-sans/latin-400-italic.css'
import './styles/main.css'
import gsap from 'gsap'
import Lenis from 'lenis'
import { World, pickQuality } from './world/World.js'
import { City } from './world/sets/city.js'
import { Hall } from './world/sets/hall.js'
import { Flight } from './world/sets/flight.js'
import { Vault } from './world/sets/vault.js'
import { Observatory, SKY_FROM, SKY_TO } from './world/sets/observatory.js'
import { Dawn } from './world/sets/dawn.js'
import { CONSTELLATIONS, STRENGTHS } from './data.js'
import { drawStars } from './ui/star.js'
import { Beats } from './ui/beats.js'
import { Hunt } from './ui/lanterns.js'
import { Shots } from './ui/shots.js'
import { letter } from './ui/letter.js'
import { toggle, enter, gust } from './audio.js'

const $ = (s) => document.querySelector(s), $$ = (s) => [...document.querySelectorAll(s)]
const root = document.documentElement
const reduced = matchMedia('(prefers-reduced-motion:reduce)').matches
const breathe = () => new Promise((r) => setTimeout(r, 0))
const N = CONSTELLATIONS.length

const threshold = $('#threshold')
const progress = (k) => threshold.style.setProperty('--k', k)

function furnish() {
  drawStars()
  $('#shown').innerHTML = CONSTELLATIONS.map((c) => `<section class="fig"><h3>${c.figure}</h3><p class="field">${c.field}</p><ul>${c.stars.map(([s]) => `<li>${s}</li>`).join('')}</ul></section>`).join('')
  $('#pick').innerHTML = CONSTELLATIONS.map((c) => `<button type="button" aria-pressed="false" aria-label="${c.figure}: ${c.field}"><i></i></button>`).join('')
  $('#strengths').textContent = STRENGTHS.join(', ').toLowerCase()
}

function dialogs(lenis) {
  const cv = $('#cv'), ninth = $('#ninth')
  $('#short').onclick = () => { cv.showModal(); cv.scrollTop = 0; lenis?.stop() }
  for (const d of [cv, ninth]) {
    d.addEventListener('close', () => lenis?.start())
    d.addEventListener('click', (e) => { if (e.target === d) d.close() })
  }
}

async function boot() {
  furnish()
  let world
  try {
    const q = pickQuality()
    if (!document.createElement('canvas').getContext('webgl2')) throw new Error('WebGL 2 is not available')
    progress(0.08)
    await Promise.race([
      Promise.all([document.fonts.load('400 100px "Aref Ruqaa"'), document.fonts.load('700 100px "Aref Ruqaa"', 'علي'), document.fonts.load('400 20px "Alegreya Sans"')]),
      new Promise((r) => setTimeout(r, 4000)),
    ])
    world = new World($('#world'), q, reduced)
    world.bakeEnvironment()
    const sets = [City, Hall, Flight, Vault, Observatory, Dawn]
    for (const [i, S] of sets.entries()) { await breathe(); await world.add(new S(q, world)); progress(0.15 + ((i + 1) / sets.length) * 0.85) }
  } catch (err) {
    console.warn('Showing the still version of the page:', err)
    root.classList.add('still'); threshold.remove(); dialogs(); letter(() => {})
    $('#sound').remove()
    return
  }
  root.classList.add('live', 'gl')
  await Promise.race([document.fonts.ready, new Promise((r) => setTimeout(r, 1500))])
  world.resize()
  run(world)
}

function run(world) {
  const chapters = $$('.chapter'), ids = chapters.map((c) => c.id)
  const lenis = reduced ? null : new Lenis({ lerp: 0.09, wheelMultiplier: 0.85 })
  const beats = new Beats(), hunt = new Hunt(world, ids)
  const shots = new Shots(world, world.sets[ids.indexOf('treasures')])
  dialogs(lenis)
  if (import.meta.env.DEV) Object.assign(window, { world, lenis, hunt })

  // scroll position ⇄ t (chapter index + local progress)
  let marks = []
  const measure = () => { const vh = innerHeight; marks = chapters.map((c, i) => ({ top: c.offsetTop, h: c.offsetHeight - (i === chapters.length - 1 ? vh : 0) })) }
  const toT = (y) => { for (let i = marks.length - 1; i >= 0; i--) if (y >= marks[i].top - 0.5) return i + Math.min(i === marks.length - 1 ? 0.9999 : 0.99999, Math.max(0, (y - marks[i].top) / marks[i].h)); return 0 }
  const toY = (i, p) => marks[i].top + marks[i].h * p
  measure()
  let size = [innerWidth, innerHeight]
  addEventListener('resize', () => {
    // ignore the address bar sliding in and out on phones
    if (innerWidth === size[0] && Math.abs(innerHeight - size[1]) < 130 && world.q.low) return
    const t = toT(scrollY); size = [innerWidth, innerHeight]; world.fit(); measure()
    const c = Math.floor(t); scrollTo(0, toY(c, t - c))
  })

  // ---- the visitor's light
  const ember = $('#ember'), dot = ember.children[0], halo = ember.children[1], at = { x: innerWidth / 2, y: innerHeight / 2, hx: innerWidth / 2, hy: innerHeight / 2 }
  if (matchMedia('(hover:hover) and (pointer:fine)').matches) root.classList.add('torch')
  addEventListener('pointermove', (e) => {
    at.x = e.clientX; at.y = e.clientY; world.point(e.clientX, e.clientY)
    if (e.pointerType !== 'mouse') return
    const hit = e.target.closest?.('a,button'), txt = e.target.closest?.('input,textarea,dialog')
    root.classList.toggle('near', !!hit); root.classList.toggle('text', !!txt)
  }, { passive: true })
  addEventListener('pointerdown', (e) => world.point(e.clientX, e.clientY), { passive: true })

  // ---- hold to wake the city
  const wake = $('#wake'), label = wake.querySelector('.label')
  const hold = { v: 0, down: false, done: false }
  const awaken = (byHand) => {
    if (hold.done) { if (byHand) hunt.light('arrival-wake'); return }
    hold.done = true; hold.down = false
    wake.classList.add('lit'); wake.style.setProperty('--h', 1); label.textContent = 'Scroll to walk in'
    gsap.to(world, { wake: 1, duration: reduced ? 0 : byHand ? 4.2 : 3, ease: 'power1.inOut' })
    gust(1.2)
    if (byHand) { hunt.light('arrival-wake'); navigator.vibrate?.(30) }
  }
  const press = (e) => { if (hold.done) { if (e.type === 'pointerdown') hunt.light('arrival-wake'); return } hold.down = true; wake.classList.add('held'); gust(0.5) }
  const release = () => { hold.down = false; wake.classList.remove('held') }
  wake.addEventListener('pointerdown', press); wake.addEventListener('contextmenu', (e) => e.preventDefault())
  for (const ev of ['pointerup', 'pointercancel', 'blur']) addEventListener(ev, release)
  wake.addEventListener('keydown', (e) => { if ((e.key === 'Enter' || e.key === ' ') && !e.repeat) press(e) })
  wake.addEventListener('keyup', release)
  wake.addEventListener('click', (e) => { if (e.detail === 0 && !hold.done && hold.v < 0.05) awaken(true) }) // screen readers click without holding

  // ---- travelling between chapters through the star
  const land = { arrival: 0, contact: 0.94 }
  let travelling = false
  const go = (id, p = land[id] ?? 0.075) => {
    const i = ids.indexOf(id)
    if (i < 0 || travelling) return
    const arrive = () => { const y = toY(i, p); lenis ? lenis.scrollTo(y, { immediate: true, force: true }) : scrollTo(0, y); world.t = world.tTarget = toT(y); chapters[i].tabIndex = -1; chapters[i].focus({ preventScroll: true }) }
    history.replaceState(null, '', '#' + id)
    if (reduced) return arrive()
    travelling = true; world.override = 0; gust(0.6)
    gsap.timeline({ onComplete: () => { world.override = null; travelling = false } })
      .to(world, { override: 1, duration: 0.8, ease: 'power2.inOut', onComplete: arrive })
      .to(world, { override: 0, duration: 1.3, ease: 'power2.inOut' }, '+=.15')
  }
  document.addEventListener('click', (e) => {
    const a = e.target.closest('a[href^="#"]')
    if (a) { e.preventDefault(); go(a.getAttribute('href').slice(1)) }
  })

  addEventListener('hashchange', () => go(location.hash.slice(1) || 'arrival'))

  // ---- the observatory's index of figures
  const figs = $$('.fig'), picks = $$('#pick button'), sky = ids.indexOf('observatory')
  const span = (SKY_TO - SKY_FROM) / N
  picks.forEach((b, i) => (b.onclick = () => { const y = toY(sky, SKY_FROM + (i + 0.4) * span); lenis ? lenis.scrollTo(y, { duration: 1.6 }) : scrollTo(0, y) }))
  let fig = -1
  const showFig = (t) => {
    const i = Math.min(N - 1, Math.max(0, Math.floor((t - sky - SKY_FROM) / span)))
    if (i === fig) return
    fig = i; figs.forEach((f, k) => f.classList.toggle('on', k === i)); picks.forEach((b, k) => b.setAttribute('aria-pressed', k === i))
  }

  // ---- names laid over the world
  const tags = new Map(), layer = $('#tags')
  world.labelsOnScreen((o) => { const d = document.createElement('div'); d.className = o.star ? 'tag star' : 'tag'; const s = document.createElement('span'); s.textContent = o.text; d.append(s); layer.append(d); tags.set(o, d) })

  // ---- sound, letter
  const sound = $('#sound')
  sound.onclick = async () => { const on = await toggle(); sound.setAttribute('aria-pressed', on); sound.querySelector('.word').textContent = on ? 'Sound on' : 'Sound off' }
  letter(() => world.sets[5].send(world.time))

  // ---- one loop for everything
  const moons = $$('.moons a')
  let chapter = -1, last = performance.now(), snapped = null
  const frame = (now) => {
    const ms = now - last; last = now
    lenis?.raf(now)
    const t = toT(scrollY)
    if (reduced) {
      let s = beats.still(t)
      if (Math.floor(t) === sky && t - sky > SKY_FROM) s = sky + SKY_FROM + (Math.floor((t - sky - SKY_FROM) / span) + 0.4) * span
      s = Math.min(s, 5.9999)
      beats.update(s)
      if (s !== snapped) { snapped = s; gsap.killTweensOf(world, 'dimmer'); gsap.timeline().to(world, { dimmer: 1, duration: 0.18 }).add(() => (world.tTarget = s)).to(world, { dimmer: 0, duration: 0.3 }) }
    } else { beats.update(t); world.tTarget = t }
    showFig(t)
    const c = Math.floor(t)
    if (c !== chapter) { chapter = c; enter(c); hunt.hush(); moons.forEach((m, i) => (i === c ? m.setAttribute('aria-current', 'true') : m.removeAttribute('aria-current'))) }

    if (!hold.done) {
      hold.v = Math.max(0, Math.min(1, hold.v + (hold.down ? ms / 1500 : -ms / 700)))
      wake.style.setProperty('--h', hold.v); world.wake = hold.v * 0.3
      if (hold.v >= 1) awaken(true)
      else if (t > 0.2) awaken(false)
    }
    world.frame(ms / 1000)
    world.govern(ms)
    hunt.update()
    shots.update()
    world.labelsOnScreen((o, p) => { const d = tags.get(o); d.classList.toggle('on', !!p); if (p) d.style.transform = `translate(${p.x.toFixed(1)}px,${p.y.toFixed(1)}px)` })
    at.hx += (at.x - at.hx) * 0.16; at.hy += (at.y - at.hy) * 0.16
    dot.style.transform = `translate(${at.x}px,${at.y}px)`; halo.style.translate = `${at.hx}px ${at.hy}px`
    requestAnimationFrame(frame)
  }
  // the first picture is seen through the opening star
  history.scrollRestoration = 'manual'
  const start = ids.indexOf(location.hash.slice(1)), y0 = start > 0 ? toY(start, land[ids[start]] ?? 0.075) : 0
  lenis ? lenis.scrollTo(y0, { immediate: true, force: true }) : scrollTo(0, y0)
  world.t = world.tTarget = toT(y0)
  world.override = reduced ? 0 : 1
  requestAnimationFrame((n) => { last = n; frame(n) })
  gsap.to(threshold, { autoAlpha: 0, duration: 0.7, delay: 0.5, onComplete: () => threshold.remove() })
  if (!reduced) gsap.to(world, { override: 0, duration: 2, delay: 0.8, ease: 'power2.inOut', onComplete: () => (world.override = null) })
}
boot()
