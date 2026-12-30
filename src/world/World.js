import * as THREE from 'three'
import { U, setPalette } from './uniforms.js'
import { Post } from './post.js'
import { Sky } from './sky.js'
import { Lanterns } from './lanterns.js'
import { Governor, ladder } from './quality.js'

const { clamp, lerp, smoothstep } = THREE.MathUtils
const MOON = new THREE.Vector3(-0.5, 0.55, 0.35).normalize()
const damp = (a, b, k, dt) => lerp(a, b, 1 - Math.exp(-k * dt))

export function pickQuality() {
  const coarse = matchMedia('(pointer:coarse)').matches, small = Math.min(innerWidth, innerHeight) < 600
  const low = coarse && small
  return {
    low, portrait: innerWidth / innerHeight < 0.85,
    reflect: low ? 0 : 1024, samples: low ? 2 : 4,
  }
}

// Owns the renderer and the camera. Scroll gives it one number, t: chapter index + local progress.
export class World {
  t = 0; tTarget = 0; wake = 0; time = 0
  ptr = new THREE.Vector2(0.25, 0.1); ptrS = new THREE.Vector2(0.25, 0.1); lastMove = -99
  override = null // iris value forced by a menu jump
  dimmer = 0
  sets = []
  constructor(canvas, q, reduced) {
    this.q = q; this.reduced = reduced
    const r = (this.renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance', stencil: false }))
    r.toneMapping = THREE.NoToneMapping
    r.setClearColor(0x020410)
    this.scene = new THREE.Scene()
    this.camera = new THREE.PerspectiveCamera(40, 1, 0.1, 2000)
    this.cam = { pos: new THREE.Vector3(), look: new THREE.Vector3(), fov: 40, sway: 1, roll: 0 }
    this.sky = new Sky(q.low ? 4000 : 9000)
    this.scene.add(this.sky.group)
    this.lampLight = new THREE.PointLight('#ffb060', 60, 30, 1.6)
    this.moonLight = new THREE.DirectionalLight('#9fc6de', 1.4)
    this.scene.add(this.lampLight, this.moonLight, this.moonLight.target)
    this.post = new Post(r, { samples: q.samples, levels: q.low ? 4 : 5 })
    this.ray = new THREE.Vector3(); this.v = new THREE.Vector3()
    this.fit()
  }
  // Brass needs something to reflect: a small dark room with a moon and a few lamps in it.
  bakeEnvironment() {
    const s = new THREE.Scene(), add = (c, i, w, h, x, y, z) => {
      const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: new THREE.Color(c).multiplyScalar(i), side: THREE.DoubleSide }))
      m.position.set(x, y, z); m.lookAt(0, 0, 0); s.add(m)
    }
    s.background = new THREE.Color('#070a22')
    add('#9fd0e8', 9, 5, 5, -8, 7, 4); add('#ffa040', 12, 2, 5, 8, 2, 3); add('#ff8a30', 6, 8, 1.2, 0, -5, 6)
    add('#ffd9a0', 14, 1, 1, 4, 6, 6); add('#2f3f90', 1.6, 12, 6, 0, 3, -10); add('#ffb060', 8, 1.2, 1.2, -5, -1, 8)
    const g = new THREE.PMREMGenerator(this.renderer)
    this.scene.environment = g.fromScene(s, 0.03).texture
    this.scene.environmentIntensity = 0.8
    g.dispose()
  }
  async add(set) {
    set.group.visible = false
    if (set.secrets?.length) {
      set.secretLamps = new Lanterns(set.secrets, { color: '#48e0cc', halo: 5.5, sway: 0.03 })
      set.group.add(set.secretLamps.group)
      this.hide(set)
    }
    this.scene.add(set.group)
    this.sets.push(set)
    set.group.visible = true
    if (this.renderer.compileAsync) await this.renderer.compileAsync(set.group, this.camera, this.scene)
    set.group.visible = false
  }
  // Work out the sharpest picture for this window, then let the governor choose from there
  fit() {
    const levels = ladder(innerWidth, innerHeight, devicePixelRatio || 1, this.q.low)
    const use = (i) => {
      this.dpr = levels[i].dpr; this.lite = levels[i].lite
      this.post.smooth(this.lite ? 2 : this.q.samples)
      this.resize()
    }
    this.levels = levels
    this.governor = new Governor(levels.length - 1, use)
    use(0)
  }
  resize() {
    const w = innerWidth, h = innerHeight
    this.w = w; this.h = h
    this.portrait = w / h < 0.85
    this.renderer.setPixelRatio(this.dpr)
    this.renderer.setSize(w, h, false)
    this.post.size(Math.round(w * this.dpr), Math.round(h * this.dpr), this.dpr < Math.min(devicePixelRatio || 1, 2) - 0.05)
    this.camera.aspect = w / h
    U.uAspect.value = w / h; U.uPx.value = this.dpr
    this.sets.forEach((s) => { s.layout?.(this.portrait); this.hide(s) })
  }
  // A hidden lantern can have a second hiding place, `tall`, for upright screens
  hide(set) {
    if (!set.secrets?.some((o) => o.tall)) return
    for (const o of set.secrets) if (o.tall) { o.wide ??= { x: o.x, y: o.y, z: o.z }; Object.assign(o, this.portrait ? o.tall : o.wide) }
    set.secretLamps.place()
  }
  point(x, y) { this.ptr.set((x / this.w) * 2 - 1, 1 - (y / this.h) * 2); this.lastMove = this.time }
  // How strongly the visitor's light falls on a point, measured on screen
  near(o, r = 0.2) {
    const v = this.v.set(o.x, o.y, o.z).project(this.camera)
    if (v.z > 1) return 0
    const dx = (v.x - this.ptrS.x) * this.camera.aspect, dy = v.y - this.ptrS.y
    return this.lampOn * clamp(1.6 - Math.hypot(dx, dy) / r, 0, 1)
  }
  frame(dt, still) {
    if (!this.sets.length) return
    dt = Math.min(dt, 0.1)
    if (!still) this.time += dt
    const { cam, camera, time } = this
    this.t = this.reduced || still ? this.tTarget : damp(this.t, this.tTarget, 7, dt)
    const max = this.sets.length - 0.0001, t = clamp(this.t, 0, max), i = Math.floor(t), p = t - i
    const set = this.sets[i]
    if (this.active !== set) { if (this.active) this.active.group.visible = false; set.group.visible = true; this.active = set }

    // with nobody at the lamp, it wanders by itself
    const idle = time - this.lastMove > 5
    if (idle && !this.reduced) this.ptr.set(Math.sin(time * 0.23) * 0.55, Math.sin(time * 0.31 + 1) * 0.28)
    this.ptrS.x = damp(this.ptrS.x, this.ptr.x, idle ? 1.2 : 6, dt); this.ptrS.y = damp(this.ptrS.y, this.ptr.y, idle ? 1.2 : 6, dt)
    this.lampOn = damp(this.lampOn ?? 0, idle ? 0.35 : 1, 3, dt)
    U.uPtr.value.copy(this.ptrS); U.uTime.value = time; U.uWake.value = this.wake
    U.uLampPow.value = this.lampOn * (set.lampPow ?? 1) * (0.94 + 0.06 * Math.sin(time * 11) * Math.sin(time * 7.3))
    U.uLampR.value = set.lampR ?? 18

    setPalette(set.palette[0], set.palette[1], set.blend ? set.blend(p) : 0, set.coldUntilWoken ? 0.12 + 0.88 * this.wake : 1)
    this.sky.stars.value = set.stars ? set.stars(p) : 1
    cam.sway = 1; cam.roll = 0
    U.uMoonDir.value.copy(set.moon ?? MOON)
    set.glowDir ? U.uGlowDir.value.copy(set.glowDir) : U.uGlowDir.value.set(0, 0, -1)
    set.camera(p, cam, this.portrait, time)
    const calm = this.reduced ? 0 : 1
    camera.fov = this.portrait ? Math.min(95, 2 * Math.atan(Math.tan((cam.fov * Math.PI) / 360) * 1.32) * (180 / Math.PI)) : cam.fov
    camera.position.copy(cam.pos)
    camera.up.set(Math.sin(cam.roll), Math.cos(cam.roll), 0)
    camera.lookAt(cam.look)
    const sx = this.ptrS.x * cam.sway * calm, sy = this.ptrS.y * cam.sway * calm
    camera.translateX(sx * 1.1); camera.translateY(sy * 0.55 + Math.sin(time * 0.4) * 0.08 * cam.sway * calm)
    camera.rotateY(-sx * 0.028); camera.rotateX(sy * 0.018)
    camera.updateProjectionMatrix(); camera.updateMatrixWorld()

    // put the lamp in the world, on the ray under the pointer
    const ray = this.ray.set(this.ptrS.x, this.ptrS.y, 0.5).unproject(camera).sub(camera.position).normalize()
    let D = set.lampDist ?? 22
    const floor = set.lampY ?? 1
    if (ray.y < 0) D = Math.min(D, Math.max(1, (camera.position.y - floor) / -ray.y))
    U.uLamp.value.copy(camera.position).addScaledVector(ray, D)
    this.lampLight.position.copy(U.uLamp.value); this.lampLight.intensity = 55 * U.uLampPow.value
    this.moonLight.color.copy(U.uMoonCol.value)
    this.moonLight.position.copy(U.uMoonDir.value).multiplyScalar(50)

    this.sky.moon.material.uniforms.uA.value = 1
    set.update(p, time, dt, this)
    set.secretLamps?.update(dt)
    this.sky.update(camera)

    // joins between chapters
    const n = Math.round(t), d = Math.abs(t - n), join = n > 0 && n < this.sets.length
    const f = this.post.final.uniforms
    const shut = join ? 1 - smoothstep(d, 0.004, 0.06) : 0
    f.iris.value = this.reduced ? 0 : Math.max(n === 1 ? 0 : shut, this.override ?? 0)
    f.dim.value = Math.max(n === 1 || this.reduced ? shut : 0, this.dimmer)
    this.post.render(this.scene, camera, this.reduced ? 0 : time)
  }
  // Screen positions of the hidden lanterns in the current scene
  secretsOnScreen(cb) {
    this.sets.forEach((s, k) => s.secrets?.forEach((o, i) => cb(o, k, i, s === this.active ? this.screen(o) : null)))
  }
  labelsOnScreen(cb) {
    this.sets.forEach((s) => s.labels?.forEach((o) => cb(o, s === this.active && o.when(this.t % 1) ? this.screen(o) : null)))
  }
  screen(o) {
    const v = this.v.set(o.x, o.y, o.z).project(this.camera)
    return v.z < 1 && Math.abs(v.x) < 0.97 && Math.abs(v.y) < 0.95 ? { x: (v.x + 1) * 0.5 * this.w, y: (1 - v.y) * 0.5 * this.h } : null
  }
  govern(ms) { this.governor.tick(ms) }
}
