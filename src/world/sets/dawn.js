import { solid } from '../solid.js'
import * as THREE from 'three'
import { Mason, KIND, archBand, archWall, dune, place, rng, terrain } from '../geometry.js'
import { stone, sand, motes, shared } from '../materials.js'
import { COMMON } from '../glsl.js'
import { Lanterns } from '../lanterns.js'

const { smoothstep, lerp } = THREE.MathUtils
const GX = 7, W = 4, H = 6.2
const ground = (x, z) => dune(x + 40, z + 30) * (0.25 + 0.75 * smoothstep(Math.hypot(x - GX, z), 6, 30)) * smoothstep(Math.hypot(x, z - 22), 2, 16) - 0.4

function gate() {
  const m = new Mason(41), K = KIND
  m.add(archWall(13, 14.4, W, H, 3), { col: '#7f6c80', kind: K.girih, at: place(GX, -0.6, 0) })
  m.add(archWall(10.4, 12.6, W + 0.7, H + 0.7, 0.5), { col: '#6c5a78', at: place(GX, -0.6, 1.7) })
  m.add(archBand(W + 0.7, H + 0.45, W, H, 0.5), { col: '#8c7a8c', kind: K.girih, at: place(GX, -0.6, 1.65) })
  m.box(13.8, 0.8, 3.8, GX, 13.8, 0, { col: '#8f7a88' }); for (let i = -3; i <= 3; i++) m.box(1, 1.1, 3, GX + i * 1.95, 14.6, 0, { col: '#8f7a88' })
  m.minaret(22, 1.25, GX - 7.6, 0, { y: -0.8 }); m.minaret(22, 1.25, GX + 7.6, 0, { y: -0.8 })
  // the city they came from, small on the horizon
  const r = rng(6)
  for (let i = 0; i < 46; i++) { const x = -150 + r() * 120, h = 4 + r() * 9; m.box(5 + r() * 6, h, 6, x, -2, -170 + r() * 20, { col: '#6a5878', kind: K.windows }); if (r() < 0.25) m.dome(3, 4, x, h - 2, -170, { seg: 14 }) }
  for (const x of [-140, -118, -96, -70, -52]) m.minaret(24 + r() * 10, 1.3, x, -168)
  m.dome(9, 13, -92, 12, -172).box(18, 14, 14, -92, -2, -172, { col: '#6a5878', kind: K.windows })
  return m.build()
}

export class Dawn {
  palette = ['sky', 'dawn']
  blend = (p) => smoothstep(p, 0.08, 0.72)
  stars = (p) => 1 - smoothstep(p, 0.2, 0.75) * 0.93
  lampR = 12; lampDist = 13; lampY = 0.4
  moon = new THREE.Vector3(0.2, 0.22, -0.95).normalize()
  glowDir = new THREE.Vector3(0.27, 0, -0.96)
  secrets = [{ x: 3.1, y: 2.0, z: 6.5, s: 1, tall: { x: GX + 2.9, y: 12, z: 6.5 } }]
  constructor(q) {
    this.group = new THREE.Group()
    this.group.add(solid(gate(), stone({ wakeCenter: [GX, 0, 0], wakeSpan: 400, warm: 0.12 }), q))
    const s = sand({ warmPos: [GX, 0, -4], warmR: 40 })
    this.group.add(new THREE.Mesh(terrain(520, 420, q.low ? 120 : 200, q.low ? 100 : 160, ground), s))
    // the sun, seen through the gate
    this.sun = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { ...shared('uTime'), uA: { value: 0 } },
      vertexShader: 'varying vec2 v;void main(){v=uv-.5;vec4 m=modelViewMatrix*vec4(0.,0.,0.,1.);m.xy+=v*260.;gl_Position=projectionMatrix*m;}',
      fragmentShader: 'uniform float uA,uTime;varying vec2 v;void main(){float d=length(v)*2.;float a=atan(v.y,v.x);float ray=.75+.25*sin(a*11.+uTime*.05)*sin(a*7.-uTime*.03);float disc=1.-smoothstep(.085,.09,d);gl_FragColor=vec4((vec3(1.,.80,.46)*disc*1.5+vec3(1.,.52,.2)*pow(max(1.-d,0.),3.4)*ray*.75)*uA,1.);}',
    })); this.sun.renderOrder = -7; this.group.add(this.sun)
    // light pouring through onto the sand
    this.pour = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { ...shared('uTime'), uA: { value: 0 } },
      vertexShader: 'varying vec2 v;void main(){v=uv;vec3 p=vec3((uv.x-.5)*mix(7.6,17.,uv.y),mix(9.5,.0,uv.y)*(1.-uv.y*.2),uv.y*20.);gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);}',
      fragmentShader: `${COMMON.split('vec3 skyCol')[0].replace(/uniform vec3[^;]*;/, '').replace(/uniform float[^;]*;/, 'uniform float uTime;')}uniform float uA;varying vec2 v;void main(){float s=.55+.45*vnoise(vec2(v.x*16.,uTime*.12));float a=smoothstep(0.,.18,v.x)*smoothstep(1.,.82,v.x)*(1.-v.y)*(1.-v.y);gl_FragColor=vec4(vec3(1.,.58,.28)*a*s*uA*.34,1.);}`,
    })); this.pour.position.set(GX, 0, 0.5); this.group.add(this.pour)

    const r = rng(19), list = []
    for (let i = 0; i < (q.low ? 60 : 150); i++) { const z = -8 - r() * 110, spread = 34 + -z * 0.7; list.push({ x: (r() - 0.45) * spread * 1.6, y: 2 + r() * 62, z, s: 0.9 + r() * 1.1, r: r() }) }
    this.sky = new Lanterns(list, { halo: 5, sway: 1.2, color: '#ffa04a' }); this.group.add(this.sky.group)
    // the one the visitor sends
    this.letter = new Lanterns([{ x: 0, y: 0, z: 0, s: 1.5 }], { halo: 7, sway: 0.1 }); this.group.add(this.letter.group); this.letter.group.visible = false
    const posts = []; for (let i = 0; i < 5; i++) for (const k of [-1, 1]) posts.push({ x: GX + k * (4.6 + i * 0.7), y: ground(GX + k * (4.6 + i * 0.7), 5 + i * 4.2) + 0.55, z: 5 + i * 4.2, s: 1.1 })
    this.posts = new Lanterns(posts, { halo: 4.6, sway: 0 }); this.group.add(this.posts.group)
    const dust = motes(q.low ? 90 : 260, [50, 16, 40], { size: 0.7, rise: 0.3 }); this.group.add(dust)
    this.sent = -1
  }
  send(time) { this.sent = time }
  camera(p, cam, portrait) {
    const e = smoothstep(p, 0, 0.8)
    cam.pos.set(lerp(-5, -0.6, e), lerp(10, 4.2, e), lerp(44, 27, e))
    cam.look.set(portrait ? GX - 0.8 : lerp(4, 0.4, e), lerp(16, portrait ? 4.4 : 7.4, e), 0)
    if (portrait) cam.pos.x = GX - 0.8
    // keep the sun on the line from the visitor through the middle of the gate
    this.sunX = cam.pos.x + ((GX - cam.pos.x) / 27) * 257
    cam.fov = 48; cam.sway = 0.8
  }
  update(p, time, dt, w) {
    const k = smoothstep(p, 0.12, 0.85)
    this.sun.position.set(this.sunX, lerp(-52, 14, k), -230); this.sun.material.uniforms.uA.value = smoothstep(p, 0.15, 0.7)
    this.pour.material.uniforms.uA.value = smoothstep(p, 0.35, 0.85)
    for (let i = 0; i < this.sky.n; i++) this.sky.target[i] = smoothstep(p, 0.02 + this.sky.list[i].r * 0.4, 0.12 + this.sky.list[i].r * 0.4) * 0.95
    this.sky.group.position.y = lerp(-26, 2, smoothstep(p, 0, 0.9)) + time * 0.03 % 4
    for (let i = 0; i < this.posts.n; i++) this.posts.target[i] = 0.85
    this.sky.update(dt); this.posts.update(dt)
    if (this.sent >= 0) {
      const a = time - this.sent, g = this.letter.group; g.visible = a < 16; this.letter.target[0] = 1
      g.position.set(-3 + Math.sin(a * 0.7) * 0.6 + a * 0.35, 1.5 + a * a * 0.10 + a * 0.5, 14 - a * 1.7); this.letter.update(dt)
      if (a > 16) this.sent = -1
    }
    w.sky.moonAt.set(-0.55, lerp(0.42, 0.2, k), -0.9); w.sky.moonSize = 170
    w.sky.moon.material.uniforms.uA.value = 1 - k * 0.72
  }
}
