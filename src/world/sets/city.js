import * as THREE from 'three'
import { solid, restful } from '../solid.js'
import { Reflector } from 'three/addons/objects/Reflector.js'
import { Mason, KIND, rng, dune, terrain, archWall, archShape, place } from '../geometry.js'
import { stone, sand, motes, shared } from '../materials.js'
import { COMMON } from '../glsl.js'
import { Lanterns } from '../lanterns.js'

const GATE_W = 4.2, GATE_H = 7

const groundY = (x, z) => {
  // flat court around the pool and palace, dunes everywhere else
  const court = Math.max(0, Math.min(1, (Math.abs(x) - 15) / 26)), far = Math.max(0, Math.min(1, (z - 60) / 50))
  const k = z < 4 ? Math.max(court * 0.35, 0) : Math.max(court, far * Math.min(1, Math.max(0, (Math.abs(x) - 6) / 16)))
  return -0.12 + dune(x, z) * k * 1.25
}

function buildCity() {
  const m = new Mason(11), r = m.r, K = KIND
  const S = ['#98848c', '#a58d88', '#8b7c8e', '#ab958c']
  // gate house
  m.add(archWall(17, 21, GATE_W, GATE_H, 5), { col: '#a48c88', kind: K.girih, at: place(0, 0, 0) })
  m.add(archWall(12.4, 17, GATE_W + 0.9, GATE_H + 0.9, 0.6), { col: '#7d6c80', kind: K.plain, at: place(0, 0, 2.7) })
  m.box(18.4, 1.1, 6, 0, 21, 0, { col: '#b39a90' })
  for (let i = -4; i <= 4; i++) m.box(1.1, 1.5, 5, i * 2.05, 22.1, 0, { col: '#b39a90' })
  m.minaret(33, 1.7, -10.6, 0.6); m.minaret(33, 1.7, 10.6, 0.6)
  // wings
  for (const s of [-1, 1]) {
    m.box(27, 10.5, 5, s * 25.5, 0, -1, { col: S[0], kind: K.arcade, cw: 4.4, ch: 10.5 })
    m.box(28, 0.8, 5.8, s * 25.5, 10.5, -1, { col: S[3] })
    for (let i = 0; i < 13; i++) m.box(1, 1.1, 5, s * (13.2 + i * 2.05), 11.3, -1, { col: S[3] })
    m.box(9, 14, 9, s * 42.5, 0, -1, { col: S[1], kind: K.windows })
    m.dome(4.9, 7, s * 42.5, 14, -1)
    m.minaret(42, 1.9, s * 31, -30)
    m.box(16, 17, 15, s * 24, 0, -20, { col: S[2], kind: K.windows })
    m.dome(6, 8.6, s * 24, 17, -20)
    m.box(10, 23, 10, s * 14, 0, -34, { col: S[1], kind: K.windows })
    m.dome(4.4, 7, s * 14, 23, -34, { col: '#8a6a3c' })
  }
  // keep and great dome
  m.box(30, 18, 22, 0, 0, -26, { col: S[0], kind: K.windows })
  m.box(23, 6, 19, 0, 18, -26, { col: S[1], kind: K.arcade, cw: 2.9, ch: 6 })
  m.tube(9.4, 9.2, 5, 0, 24, -26, { col: S[3], kind: K.windows, seg: 40, ch: 5, cw: 2.4 })
  m.tube(9.9, 9.9, 0.7, 0, 28.8, -26, { col: '#c79a55', kind: K.gold, seg: 40 })
  m.dome(10.4, 15, 0, 29.3, -26, { seg: 48 })
  // the old town climbs away on both sides
  for (let i = 0; i < 210; i++) {
    const s = r() < 0.5 ? -1 : 1, d = Math.pow(r(), 0.8), x = s * (46 + d * 120 + r() * 14), z = 2 - r() * 88
    const rise = Math.max(0, 1 - Math.abs(x) / 175) * Math.min(1, -z / 40 + 0.2) * 13
    const w = 5 + r() * 8, h = 4 + r() * 9 + (r() < 0.12 ? 6 : 0), y = groundY(x, z) - 1.6
    m.box(w, h + rise + 1.6, 5 + r() * 8, x, y, z, { col: S[(r() * 4) | 0], kind: K.windows, cw: 2.7, ch: 3.6, ry: (r() - 0.5) * 0.3 })
    const q = r()
    if (q < 0.15) m.dome(w * 0.36, w * 0.46, x, y + h + rise + 1.6, z, { seg: 18, col: q < 0.09 ? '#2a6f76' : '#6d5a86' })
  }
  for (const [x, z, h] of [[-74, -40, 38], [66, -52, 44], [104, -30, 34], [-120, -60, 40], [88, -66, 48], [-52, -58, 46]]) m.minaret(h, 1.6, x, z)
  m.hadba(40, 2.7, -58, -14)
  // pool rim
  for (const s of [-1, 1]) m.box(1.5, 0.45, 60, s * 8.2, -0.05, 38, { col: '#b5a09a' })
  m.box(18, 0.45, 1.5, 0, -0.05, 68, { col: '#b5a09a' }); m.box(18, 0.45, 1.5, 0, -0.05, 8, { col: '#b5a09a' })
  // lantern posts
  for (let i = 0; i < 9; i++) for (const s of [-1, 1]) m.tube(0.16, 0.1, 2.6, s * 9.6, 0, 12 + i * 7, { col: '#5a4650', seg: 6 }).box(0.6, 0.3, 0.6, s * 9.6, 0, 12 + i * 7, { col: '#5a4650' })
  return m.build()
}

function palms() {
  const m = new Mason(5), r = m.r, at = []
  for (let i = 0; i < 9; i++) for (const s of [-1, 1]) at.push([s * (17 + r() * 9), 9 + i * 8.5 + r() * 4, 8 + r() * 5])
  for (const [x, z, h] of at) {
    const y = groundY(x, z) - 0.4, lean = (r() - 0.5) * 0.012
    const t = new THREE.CylinderGeometry(0.2, 0.42, h, 7, 5, true); t.translate(0, h / 2, 0)
    m.add(t, { col: '#3b2f42', bend: lean, at: place(x, y, z) })
    const cx = x + lean * h * h
    for (let f = 0; f < 19; f++) {
      const L = 3.6 + r() * 1.6, g = new THREE.PlaneGeometry(1.5, L, 2, 7); g.translate(0, L / 2, 0)
      const p = g.attributes.position, up = f < 5 ? 1.25 : 0.6
      for (let k = 0; k < p.count; k++) {
        const u = p.getY(k) / L, side = p.getX(k)
        p.setXYZ(k, side * (Math.sin(Math.min(1, u * 1.15 + 0.08) * Math.PI) * 0.9 + 0.06), up * L * u * 0.7 - L * u * u * 0.95 + Math.abs(side) * -0.45, L * u * 0.86)
      }
      const uv = g.attributes.uv, c = new Float32Array(uv.count * 2)
      for (let k = 0; k < uv.count; k++) c.set([uv.getX(k) * 2 - 1, uv.getY(k)], k * 2)
      g.setAttribute('cell', new THREE.BufferAttribute(c, 2))
      g.computeVertexNormals()
      m.add(g, { kind: KIND.frond, col: '#1f3f3a', at: place(cx, y + h, z, (f / 15) * Math.PI * 2 + r() * 0.4) })
    }
  }
  return m.build()
}

function door() {
  const g = new THREE.ShapeGeometry(archShape(GATE_W, GATE_H), 1)
  return g
}

function nameTexture() {
  const c = document.createElement('canvas'), x = c.getContext('2d')
  c.width = 2048; c.height = 1200
  x.fillStyle = '#fff'; x.textAlign = 'center'; x.textBaseline = 'alphabetic'
  const font = (s) => (x.font = `400 ${s}px "Aref Ruqaa"`)
  font(100); font(100 * (1720 / x.measureText('Ali').width))
  x.fillText('Ali', 1024, 1010)
  const t = new THREE.CanvasTexture(c)
  t.anisotropy = 8
  return { t, ratio: c.width / c.height }
}

export class City {
  palette = ['night']
  coldUntilWoken = true
  constructor(q, world) {
    this.group = new THREE.Group()
    const mat = stone()
    const city = solid(buildCity(), mat, q), trees = new THREE.Mesh(palms(), stone({ leaf: true }))
    const land = new THREE.Mesh(terrain(620, 420, q.low ? 130 : 220, q.low ? 90 : 150, groundY), sand())
    land.position.z = 0
    this.group.add(city, trees, land)

    // doors: two leaves of the same arch, clipped down the middle in the shader
    this.doors = [-1, 1].map((s) => {
      const d = new THREE.Mesh(door(), new THREE.ShaderMaterial({
        side: THREE.DoubleSide, uniforms: { ...shared(), uS: { value: s }, uOpen: { value: 0 } },
        vertexShader: `uniform float uS;varying vec3 vW,vN;varying vec2 v;void main(){v=position.xy;vec3 p=position;p.x-=uS*${GATE_W.toFixed(1)};vec4 w=modelMatrix*vec4(p,1.);vW=w.xyz;vN=normalize(mat3(modelMatrix)*normal);gl_Position=projectionMatrix*viewMatrix*w;}`,
        fragmentShader: /* glsl */ `${COMMON}uniform float uS,uOpen;varying vec3 vW,vN;varying vec2 v;
          void main(){if(v.x*uS<.0)discard;vec3 N=normalize(vN);if(!gl_FrontFacing)N=-N;
            float g=strap(v*.36,.02),g2=strap(v*.36,.075);
            float ed=archSdf(v,${GATE_W.toFixed(1)},${GATE_H.toFixed(1)});float b=1.-smoothstep(.0,.05,abs(abs(ed+.35)-.1));
            float seam=1.-smoothstep(.03,.07,abs(abs(v.x)-.12));
            float grain=fbm(v*vec2(9.,.9));
            vec3 wood=vec3(.10,.045,.035)*(.5+grain);wood*=1.-g2*.5;
            vec3 gold=vec3(.95,.62,.25);float m=max(max(g,b),seam);
            vec3 lit=uMoonCol*max(dot(N,uMoonDir),0.)*.5+uSkyMid*.7+lampLight(vW,N);
            float near=pow(clamp(1.-length(uLamp-vW)/uLampR,0.,1.),2.);
            float pulse=.5+.5*sin(uTime*1.2-length(v-vec2(0.,6.))*.8);
            vec3 c=mix(wood*lit*2.,gold*(lit*.7+.05)+gold*(near*.8*uLampPow+uWake*(.10+.16*pulse)),m);
            gl_FragColor=vec4(aerial(c,vW,1.),1.);}`,
      }))
      d.position.set(s * GATE_W, 0, 1.4)
      this.group.add(d)
      return d
    })
    // the glow waiting behind them
    this.beyond = new THREE.Mesh(new THREE.PlaneGeometry(GATE_W * 2.4, 16), new THREE.ShaderMaterial({
      uniforms: { ...shared(), uOpen: { value: 0 } },
      vertexShader: 'varying vec2 v;void main(){v=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
      fragmentShader: `${COMMON}varying vec2 v;uniform float uOpen;void main(){vec2 p=v-vec2(.5,.3);float g=exp(-dot(p,p)*5.);
        float rays=.75+.25*sin(atan(p.x,p.y)*16.+uTime*.3);gl_FragColor=vec4(mix(vec3(.02,.012,.04),vec3(1.,.56,.2)*1.5*rays,g*uOpen),1.);}`,
    }))
    this.beyond.position.set(0, 8, -2.4)
    this.group.add(this.beyond)

    // reflecting pool
    const waterShader = {
      name: 'Water',
      uniforms: { color: { value: null }, tDiffuse: { value: null }, textureMatrix: { value: null }, uTime: { value: 0 } },
      vertexShader: 'uniform mat4 textureMatrix;varying vec4 vU;varying vec3 vW;void main(){vU=textureMatrix*vec4(position,1.);vW=(modelMatrix*vec4(position,1.)).xyz;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
      fragmentShader: /* glsl */ `${COMMON}uniform vec3 color;uniform sampler2D tDiffuse;varying vec4 vU;varying vec3 vW;
        void main(){vec2 p=vW.xz;float t=uTime*.5;
          vec2 n=vec2(vnoise(p*vec2(.9,.35)+t)+.5*vnoise(p*vec2(2.6,1.1)-t*1.3),vnoise(p*vec2(.7,.5)-t*.8+9.)+.5*vnoise(p*vec2(2.1,1.4)+t+4.))-.75;
          float D=length(cameraPosition-vW);
          // the visitor's light leaves a ring on the water
          float dl=length(p-uLamp.xz);n+=normalize(p-uLamp.xz+1e-3)*sin(dl*3.-uTime*4.)*exp(-dl*.35)*.7;
          vec2 uv=vU.xy/vU.w+n*vec2(.012,.03)*(.35+min(D*.012,.8));
          vec3 r=texture2D(tDiffuse,uv).rgb;
          vec3 V=normalize(cameraPosition-vW);float fr=mix(.42,1.,pow(1.-max(V.y,0.),4.));
          vec3 c=r*fr*vec3(.80,.92,1.)+vec3(.002,.008,.018);
          c+=lampLight(vW,vec3(0.,1.,0.))*.10;
          gl_FragColor=vec4(aerial(c,vW,.7),1.);}`,
    }
    const pg = new THREE.PlaneGeometry(15.4, 59)
    if (q.reflect) {
      this.water = restful(new Reflector(pg, { textureWidth: q.reflect, textureHeight: q.reflect, shader: waterShader, clipBias: 0.003, multisample: 0 }), world)
      Object.assign(this.water.material.uniforms, shared())
    } else {
      this.water = new THREE.Mesh(pg, new THREE.ShaderMaterial({
        uniforms: shared(), vertexShader: 'varying vec3 vW;void main(){vW=(modelMatrix*vec4(position,1.)).xyz;gl_Position=projectionMatrix*viewMatrix*vec4(vW,1.);}',
        // phones skip the second render: the gatehouse is ray-traced here as a flat, patterned plane
        fragmentShader: /* glsl */ `${COMMON}varying vec3 vW;void main(){vec2 p=vW.xz;vec3 V=normalize(vW-cameraPosition);float t=uTime*.5;
          vec2 n=vec2(vnoise(p*vec2(2.4,1.2)+t),vnoise(p*vec2(1.8,2.2)-t+9.))-.5;
          vec3 R=normalize(vec3(V.x+n.x*.022,-V.y+n.y*.03,V.z));vec3 c=skyCol(R)*.75;
          vec3 h=vW+R*((2.6-vW.z)/min(R.z,-.01));
          if(h.y<21.){float ax=abs(h.x);
            if(ax<8.5){float a=archSdf(h.xy,4.2,7.);float in_=step(a,0.);float face=max(step(archSdf(h.xy,5.1,7.9),0.),max(step(6.2,ax),step(17.,h.y)));
              vec3 wall=vec3(.07,.055,.11);vec3 tile=mosaic(h.xy*.5)*(.25+uWake*.9);
              c=mix(wall,tile,face)+vec3(1.,.5,.15)*strap(h.xy*.5,.024)*face*(.06+.34*uWake*exp(-h.y*.1));
              c=mix(c,vec3(.03,.014,.012)+vec3(.95,.55,.2)*strap(h.xy*.36,.02)*(.08+uWake*.22),in_);}
            else if(h.y<10.5+3.*step(38.,ax)){float f=abs(fract((ax-12.)/4.4)-.5)*4.4;c=vec3(.05,.045,.10);c+=vec3(1.,.5,.17)*uWake*.45*(1.-smoothstep(-.1,.1,archSdf(vec2(f,h.y),1.,3.6)));}}
          gl_FragColor=vec4(aerial(c*vec3(.8,.92,1.)*mix(.55,1.,pow(1.-max(-V.y,0.),4.)),vW,.7),1.);}`,
      }))
    }
    this.water.rotation.x = -Math.PI / 2
    this.water.position.set(0, 0.12, 38)
    this.group.add(this.water)

    this.hangName()

    const posts = []
    for (let i = 0; i < 9; i++) for (const s of [-1, 1]) posts.push({ x: s * 9.6, y: 3.05, z: 12 + i * 7, s: 1.15 })
    this.lamps = new Lanterns(posts, { halo: 5.5, sway: 0.02 })
    const drift = [], r = rng(8)
    for (let i = 0; i < (q.low ? 16 : 34); i++) drift.push({ x: (r() - 0.5) * 130, y: 14 + r() * 40, z: -10 - r() * 60, s: 0.8 + r() * 0.9 })
    this.drift = new Lanterns(drift, { halo: 7, sway: 1.6 })
    this.group.add(this.lamps.group, this.drift.group)
    const dust = motes(q.low ? 120 : 320, [70, 22, 90], { size: 0.9, rise: 0.35 })
    dust.position.z = 48
    this.group.add(dust)
    this.lampY = 3
  }
  // the name, hung in the sky behind the domes
  hangName() {
    const { t, ratio } = nameTexture()
    this.ratio = ratio
    this.name = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.ShaderMaterial({
        transparent: true, depthWrite: false, uniforms: { ...shared(), uT: { value: t }, uR: { value: ratio } },
        vertexShader: 'varying vec2 v;varying vec4 vC;void main(){v=uv;vC=projectionMatrix*modelViewMatrix*vec4(position,1.);gl_Position=vC;}',
        fragmentShader: /* glsl */ `${COMMON}varying vec2 v;varying vec4 vC;uniform sampler2D uT;uniform float uR;uniform vec2 uPtr;uniform float uAspect;
          void main(){float a=texture2D(uT,v).a;
            float soft=texture2D(uT,v,4.5).a;
            float sweep=smoothstep(0.,.35,uWake*1.5-v.x*.9-fbm(v*vec2(uR,1.)*4.)*.35);
            vec2 d=(vC.xy/vC.w-uPtr)*vec2(uAspect,1.);float near=exp(-dot(d,d)*7.);
            float edge=smoothstep(.95,.55,texture2D(uT,v,2.).a);
            float inlay=strap(v*vec2(uR,1.)*7.,.05);
            float sheen=pow(max(0.,sin(v.x*7.-uTime*.35+v.y*2.)),18.);
            vec3 silver=vec3(.50,.62,.82)*(.42+.3*v.y);
            vec3 gold=mix(vec3(1.,.50,.14),vec3(1.,.78,.40),v.y)*(.86+edge*.4+sheen*.5);
            vec3 c=mix(silver,gold,clamp(sweep+near*.7,0.,1.));
            c*=1.-inlay*.16;c+=vec3(1.,.8,.45)*near*.5;
            float burn=sweep*(1.-sweep)*4.;c+=vec3(1.,.6,.2)*burn*2.;
            float fa=max(fwidth(a)*.75,.02);float al=smoothstep(.5-fa,.5+fa,a);vec2 bd=smoothstep(vec2(0.),vec2(.16),min(v,1.-v));soft*=bd.x*bd.y;
            vec3 halo=mix(vec3(.10,.14,.3),vec3(1.,.45,.12),sweep)*soft*(1.-al)*.13;
            gl_FragColor=vec4(c*al+halo,al);}`,
        blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor,
      }))
      this.name.renderOrder = -5
      this.group.add(this.name)
    this.layout(innerWidth / innerHeight < 0.85)
  }
  layout(portrait) {
    // on a wide window it balances the moon, on a phone it stands over the dome
    const k = THREE.MathUtils.clamp(innerWidth / innerHeight / 1.72, 0.5, 1), w = portrait ? 54 : 66 * k
    this.name.scale.set(w, w / this.ratio, 1)
    this.name.position.set(portrait ? 0 : 55 * k, portrait ? 91 : 67 + (1 - k) * 14, -84)
  }
  secrets = [{ x: -14, y: 4.4, z: 56, s: 1.5, tall: { x: -7, y: 10.5, z: 56 } }]
  camera(p, cam, portrait) {
    const e = p * p * (3 - 2 * p)
    const z = THREE.MathUtils.lerp(portrait ? 104 : 94, -1.5, Math.pow(e, 1.05))
    cam.pos.set(Math.sin(p * 2.6) * 1.6 * (1 - p), THREE.MathUtils.lerp(4.4, 3.4, e), z)
    cam.look.set(0, THREE.MathUtils.lerp(portrait ? 27 : 22.5, 4.6, Math.min(1, e * 1.25)), Math.min(-20, z - 40))
    cam.fov = THREE.MathUtils.lerp(38, 58, e)
    cam.sway = 1 - p * 0.7
  }
  update(p, time, dt, w) {
    const open = THREE.MathUtils.smoothstep(p, 0.6, 0.93)
    this.doors[0].rotation.y = -open * 1.75; this.doors[1].rotation.y = open * 1.75
    this.beyond.material.uniforms.uOpen.value = open
    const wake = w.wake
    this.list(this.lamps, w, wake)
    for (let i = 0; i < this.drift.n; i++) this.drift.target[i] = wake > 0.25 + (i % 9) * 0.07 ? 0.9 : 0
    this.lamps.update(dt); this.drift.update(dt)
    this.drift.group.position.y = Math.sin(time * 0.1) * 1.5
    w.sky.moonAt.set(-0.42, 0.33, -1); w.sky.moonSize = 250
  }
  list(l, w, wake) {
    for (let i = 0; i < l.n; i++) {
      const o = l.list[i], order = 1 - (o.z - 12) / 56
      const near = w.near(o)
      l.target[i] = Math.max(wake > 0.05 + (1 - order) * 0.25 ? 0.85 : 0, near)
    }
  }
}
