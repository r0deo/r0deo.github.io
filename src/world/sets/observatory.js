import * as THREE from 'three'
import { Mason, KIND, place } from '../geometry.js'
import { stone, motes, shared } from '../materials.js'
import { COMMON } from '../glsl.js'
import { brass, gear, lathe } from '../metal.js'
import { CONSTELLATIONS, STRENGTHS } from '../../data.js'

const { smoothstep, lerp, clamp } = THREE.MathUtils
const N = CONSTELLATIONS.length, STEP = 0.66
export const SKY_FROM = 0.1, SKY_TO = 0.94
const SPAN = (SKY_TO - SKY_FROM) / N

function terrace() {
  const m = new Mason(17), K = KIND
  const floor = new THREE.CircleGeometry(13, 64), p = floor.attributes.position, c = new Float32Array(p.count * 2)
  for (let i = 0; i < p.count; i++) c.set([p.getX(i) * 0.8 + 100, p.getY(i) * 0.8 + 100], i * 2)
  floor.setAttribute('cell', new THREE.BufferAttribute(c, 2))
  m.add(floor, { col: '#6f6488', kind: K.girih, at: place(0, 0, 0, 0, 1, 1, 1, -Math.PI / 2) })
  m.tube(13.2, 13.2, 1.2, 0, -1.2, 0, { col: '#7f7092', seg: 64 }); m.tube(12.6, 9, 14, 0, -15, 0, { col: '#7f7092', seg: 48, kind: K.windows })
  for (let i = 0; i < 48; i++) { const a = (i / 48) * 6.283; m.tube(0.14, 0.14, 0.9, Math.cos(a) * 12.4, 0, Math.sin(a) * 12.4, { col: '#a294b0', seg: 8 }) }
  m.add(new THREE.TorusGeometry(12.4, 0.16, 8, 96), { col: '#a294b0', at: place(0, 0.95, 0, 0, 1, 1, 1, Math.PI / 2) })
  for (const [r, h, y] of [[2.6, 0.3, 0], [2.1, 0.3, 0.3], [1.1, 0.5, 0.6]]) m.tube(r, r * 0.96, h, 0, y, 0, { col: '#75668a', seg: 8 }).add(new THREE.CircleGeometry(r * 0.96, 8), { col: '#8a7a9c', at: place(0, y + h, 0, 0, 1, 1, 1, -Math.PI / 2) })
  return m.build()
}

// A brass band with the core strengths cut into it
function inscription() {
  const c = document.createElement('canvas'); c.width = 4096; c.height = 112
  const x = c.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, 4096, 112); x.fillStyle = '#1a0d04'; x.textBaseline = 'middle'
  const t = STRENGTHS.join('   ✦   ') + '   ✦   '; x.font = '400 60px "Aref Ruqaa"'
  const w = x.measureText(t).width; x.save(); x.scale(4096 / w, 1); x.fillText(t, 0, 54); x.restore()
  x.fillRect(0, 8, 4096, 3); x.fillRect(0, 101, 4096, 3)
  const tex = new THREE.CanvasTexture(c); tex.anisotropy = 8; tex.wrapS = THREE.RepeatWrapping
  return tex
}

export class Observatory {
  palette = ['sky']
  lampR = 13; lampDist = 11; lampY = 0.5
  moon = new THREE.Vector3(0.5, 0.6, 0.4).normalize()
  secrets = [{ x: -10.4, y: 4.5, z: -1.5, s: 1.2, tall: { x: -2.2, y: 7, z: 2 } }]
  constructor(q) {
    this.group = new THREE.Group()
    this.group.add(new THREE.Mesh(terrace(), stone({ wakeSpan: 1e4, warm: 0.1 })))
    // a sea of cloud under the tower
    const sea = new THREE.Mesh(new THREE.PlaneGeometry(900, 900), new THREE.ShaderMaterial({
      uniforms: shared(), vertexShader: 'varying vec3 vW;void main(){vec4 w=modelMatrix*vec4(position,1.);vW=w.xyz;gl_Position=projectionMatrix*viewMatrix*w;}',
      fragmentShader: `${COMMON}varying vec3 vW;void main(){vec2 p=vW.xz*.022;float t=uTime*.012;float n=fbm(p+t+fbm(p*2.-t)*1.2);float n2=fbm(p+t+fbm(p*2.-t)*1.2+uMoonDir.xz*.10);
        float lit=clamp(.5+(n-n2)*3.4,0.,1.);vec3 c=mix(uSkyMid*.8,uMoonCol*.34+uSkyLow*.3,lit*smoothstep(.25,.75,n));gl_FragColor=vec4(aerial(c,vW,1.5),1.);}`,
    })); sea.rotation.x = -Math.PI / 2; sea.position.y = -14; this.group.add(sea)

    // the armillary sphere
    const A = (this.arm = new THREE.Group()); A.position.set(0, 3.95, 0); A.scale.setScalar(0.86); this.group.add(A)
    const gold = brass({ rough: 0.22 }), deep = brass({ color: '#a8692e', rough: 0.35 }), cut = brass({ engrave: [40, 1], rough: 0.3 })
    const flat = (r, w, d, m, seg = 128) => new THREE.Mesh(new THREE.CylinderGeometry(r, r, w, seg, 1, true), m)
    gold.side = deep.side = cut.side = THREE.DoubleSide
    this.stand = new THREE.Mesh(lathe([[0.7, 0], [0.62, 0.12], [0.2, 0.3], [0.14, 0.6], [0.26, 0.8], [0.12, 0.95]]), gold); this.stand.position.y = -3.25; A.add(this.stand)
    const cradle = new THREE.Mesh(new THREE.TorusGeometry(2.55, 0.075, 10, 80, Math.PI), gold); cradle.rotation.z = Math.PI; A.add(cradle)
    const band = new THREE.MeshStandardMaterial({ map: inscription(), color: '#e2a650', metalness: 1, roughness: 0.3, side: THREE.DoubleSide, emissive: '#ff9a3a', emissiveIntensity: 0.05 })
    this.horizon = flat(2.55, 0.34, 0, band); A.add(this.horizon)
    this.rings = [[2.3, cut, 0.16, 1.571, 0], [2.3, cut, 0.16, 1.571, 1.571], [2.12, gold, 0.1, 0.41, 0], [1.9, deep, 0.24, 0.9, 0.5], [1.62, gold, 0.08, 1.2, 1.4]].map(([r, m, w, rx, rz], i) => {
      const g = new THREE.Group(), o = flat(r, w, 0, m); o.rotation.set(rx, 0, rz); g.add(o); A.add(g); g.sp = [0.05, 0.05, -0.12, 0.17, -0.24][i]; return g
    })
    const gr = new THREE.Mesh(gear(36, 1.18, 0.05, 6), deep); gr.rotation.x = 1.2; this.rings[4].add(gr)
    this.core = new THREE.Mesh(new THREE.SphereGeometry(0.52, 40, 28), new THREE.ShaderMaterial({
      uniforms: shared(), vertexShader: 'varying vec2 v;varying vec3 vN,vW;void main(){v=uv;vN=normalize(mat3(modelMatrix)*normal);vec4 w=modelMatrix*vec4(position,1.);vW=w.xyz;gl_Position=projectionMatrix*viewMatrix*w;}',
      fragmentShader: `${COMMON}varying vec2 v;varying vec3 vN,vW;void main(){float g=strap(v*vec2(10.,5.),.05);float f=pow(1.-max(dot(normalize(vN),normalize(cameraPosition-vW)),0.),2.);gl_FragColor=vec4(mix(vec3(1.,.58,.22)*1.15,vec3(.12,.05,.02),g)+vec3(1.,.5,.2)*f*.7,1.);}`,
    })); A.add(this.core)
    this.light = new THREE.PointLight('#ffb060', 11, 16, 1.6); A.add(this.light)

    // the sky's own coordinate net
    const gp = [], R = 130
    for (let i = 0; i < 24; i++) for (let k = 0; k < 40; k++) { const a = (i / 24) * 6.283, f = (t) => { const b = lerp(-0.1, 1.35, t); gp.push(Math.cos(a) * Math.cos(b) * R, Math.sin(b) * R, Math.sin(a) * Math.cos(b) * R) }; f(k / 40); f((k + 0.55) / 40) }
    for (const b of [0.12, 0.36, 0.6, 0.85, 1.1]) for (let k = 0; k < 160; k++) for (const o of [0, 0.55]) { const a = ((k + o) / 160) * 6.283; gp.push(Math.cos(a) * Math.cos(b) * R, Math.sin(b) * R, Math.sin(a) * Math.cos(b) * R) }
    const gg = new THREE.BufferGeometry(); gg.setAttribute('position', new THREE.Float32BufferAttribute(gp, 3))
    this.net = new THREE.LineSegments(gg, new THREE.LineBasicMaterial({ color: '#c99a5a', transparent: true, opacity: 0.09, depthWrite: false })); this.net.rotation.z = 0.3; this.group.add(this.net)

    // constellations: one figure per discipline, hung where the camera will turn next
    this.figs = CONSTELLATIONS.map((c, i) => {
      const th = i * STEP, d = new THREE.Vector3(-Math.sin(th), 0, -Math.cos(th)), rt = new THREE.Vector3(-d.z, 0, d.x), g = new THREE.Group()
      const u = { ...shared('uTime', 'uPtr', 'uAspect', 'uPx'), uA: { value: 0 }, uDraw: { value: 0 } }
      const sg = new THREE.BufferGeometry(); sg.setAttribute('position', new THREE.Float32BufferAttribute(c.stars.flatMap(([, x, y]) => [x, y, 0]), 3)); sg.setAttribute('k', new THREE.Float32BufferAttribute(c.stars.map((_, j) => j), 1))
      const stars = new THREE.Points(sg, new THREE.ShaderMaterial({
        transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: u,
        vertexShader: 'attribute float k;uniform float uA,uPx,uTime,uAspect;uniform vec2 uPtr;varying float vI;void main(){gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);vec2 d=(gl_Position.xy/gl_Position.w-uPtr)*vec2(uAspect,1.);float n=exp(-dot(d,d)*60.);vI=smoothstep(k*.08,k*.08+.4,uA)*(.85+.15*sin(uTime*2.+k*2.))*(1.+n*.8);gl_PointSize=uPx*(34.+n*26.);}',
        fragmentShader: 'varying float vI;void main(){vec2 p=gl_PointCoord-.5;float d=length(p)*2.;float c=pow(max(1.-d*2.6,0.),2.);float r=exp(-abs(p.x)*70.)*exp(-abs(p.y)*9.)+exp(-abs(p.y)*70.)*exp(-abs(p.x)*9.);vec2 q=mat2(.707,.707,-.707,.707)*p;r+=.4*(exp(-abs(q.x)*90.)*exp(-abs(q.y)*18.)+exp(-abs(q.y)*90.)*exp(-abs(q.x)*18.));gl_FragColor=vec4((vec3(1.,.95,.84)*c*2.2+vec3(1.,.72,.4)*r*.6*max(1.-d,0.)+vec3(.5,.7,1.)*pow(max(1.-d,0.),3.)*.16)*vI,1.);}',
      }))
      const lp = [], lt = []
      c.lines.forEach(([a, b], j) => { const [, ax, ay] = c.stars[a], [, bx, by] = c.stars[b], n = 24; for (let k = 0; k < n; k++) for (const o of [k, k + 1]) { const t = lerp(0.06, 0.94, o / n); lp.push(lerp(ax, bx, t), lerp(ay, by, t), 0); lt.push((j + t) / c.lines.length) } })
      const lg = new THREE.BufferGeometry(); lg.setAttribute('position', new THREE.Float32BufferAttribute(lp, 3)); lg.setAttribute('t', new THREE.Float32BufferAttribute(lt, 1))
      const lines = new THREE.LineSegments(lg, new THREE.ShaderMaterial({
        transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: u,
        vertexShader: 'attribute float t;varying float vT;void main(){vT=t;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
        fragmentShader: 'uniform float uDraw,uA;varying float vT;void main(){float on=smoothstep(uDraw+.01,uDraw-.01,vT);float head=exp(-abs(vT-uDraw)*40.)*step(uDraw,.99);gl_FragColor=vec4(vec3(1.,.74,.42)*(on*.5+head*2.)*uA,1.);}',
      }))
      g.add(stars, lines)
      g.position.copy(d).multiplyScalar(38).addScaledVector(rt, 13.5); g.position.y = 17
      g.quaternion.setFromRotationMatrix(new THREE.Matrix4().lookAt(new THREE.Vector3(-d.x * 10.5, 3.6, -d.z * 10.5), g.position, new THREE.Vector3(0, 1, 0))); g.rotateY(0)
      g.home = { d, rt }; g.stars = stars; g.u = u
      this.group.add(g); return g
    })
    this.layout(q.portrait)
    // star names are real text, laid over the sky
    this.labels = CONSTELLATIONS.flatMap((c, i) => c.stars.map(([text, x, y]) => ({ text, star: true, fig: this.figs[i], lx: x, ly: y, x: 0, y: 0, z: 0, when: () => this.active === i && this.figs[i].u.uA.value > 0.6 })))
    const dust = motes(q.low ? 70 : 160, [22, 9, 22], { size: 0.5, rise: 0.16 }); this.group.add(dust)
  }
  layout(portrait) {
    this.figs.forEach((g) => {
      const { d, rt } = g.home
      g.position.copy(d).multiplyScalar(38).addScaledVector(rt, portrait ? 0 : 9.5); g.position.y = portrait ? 25 : 23.5; g.scale.setScalar(portrait ? 9.2 : 12)
    })
    const v = new THREE.Vector3()
    this.labels?.forEach((l) => { l.fig.updateMatrixWorld(); v.set(l.lx, l.ly, 0).applyMatrix4(l.fig.matrixWorld); l.x = v.x; l.y = v.y; l.z = v.z })
  }
  index(p) { return clamp((p - SKY_FROM) / SPAN, 0, N - 0.001) }
  camera(p, cam, portrait) {
    const f = this.index(p), i = Math.floor(f), th = (i + smoothstep(f - i, 0.8, 1) * (i < N - 1 ? 1 : 0)) * STEP
    const rise = 1 - smoothstep(p, 0, 0.1), end = smoothstep(p, 0.95, 1), R = portrait ? 12.5 : 10.5
    const sx = Math.sin(th), sz = Math.cos(th), off = portrait ? 0 : 3.1
    cam.pos.set(sx * R, 3.4 - rise * 2.2 + end * 4, sz * R)
    cam.look.set(-cos(th) * off, (portrait ? 6.4 : 7.7) + rise * 5 + end * 6, Math.sin(th) * off)
    cam.fov = 54; cam.sway = 0.7
    this.active = i; this.local = f - i
  }
  update(p, time, dt, w) {
    this.rings.forEach((g, i) => { g.rotation.y = time * g.sp + p * 9 * (i % 2 ? 1 : -1) * 0.5 + w.ptrS.x * 0.3 * (i + 1) * 0.3 })
    this.horizon.rotation.y = -time * 0.05 - p * 6
    this.core.rotation.y = time * 0.2; this.core.scale.setScalar(1 + 0.02 * Math.sin(time * 2))
    this.figs.forEach((g, i) => {
      const on = i === this.active && p > 0.05 && p < 0.965 ? 1 - smoothstep(this.local, 0.82, 0.96) * (i < N - 1 ? 1 : 0) : 0
      const u = g.u; u.uA.value += (on - u.uA.value) * (1 - Math.exp(-dt * (on ? 2.6 : 5))); u.uDraw.value += ((on ? 1.05 : 0) - u.uDraw.value) * (1 - Math.exp(-dt * (on ? 1.8 : 4)))
      g.visible = u.uA.value > 0.01
    })
    w.sky.moonAt.set(-0.75, 0.42, 0.55); w.sky.moonSize = 180
  }
}
const cos = Math.cos
