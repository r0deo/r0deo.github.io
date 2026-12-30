import * as THREE from 'three'
import { solid, restful } from '../solid.js'
import { Reflector } from 'three/addons/objects/Reflector.js'
import { Mason, KIND, archWall, archBand, place } from '../geometry.js'
import { stone, motes, shared, GOBO } from '../materials.js'
import { COMMON } from '../glsl.js'
import { Lanterns } from '../lanterns.js'
import { brass, sweep, lathe, gear } from '../metal.js'

const { smoothstep, lerp } = THREE.MathUtils
const BAY = 10, BAYS = 8, WX = 6.2

function architecture() {
  const m = new Mason(21), K = KIND
  for (let i = 0; i <= BAYS; i++) {
    const z = -i * BAY
    m.add(archWall(WX * 2 + 0.4, 12, 4.35, 4.3, 1.1), { col: '#8c7a8c', at: place(0, 0, z) })
    // a mosaic band around every arch
    m.add(archBand(5, 4.75, 4.35, 4.3, 0.16), { col: '#8c7a8c', kind: K.girih, at: place(0, 0, z + 0.55) })
    for (const s of [-1, 1]) {
      m.tube(0.42, 0.36, 3.9, s * 4.95, 0.5, z + 0.7, { col: '#a99aa6', seg: 18 })
      m.tube(0.36, 0.62, 0.6, s * 4.95, 4.4, z + 0.7, { col: '#c0924c', kind: K.gold, seg: 18 })
      m.box(1.1, 0.5, 1.1, s * 4.95, 0, z + 0.7, { col: '#7a6a7c' })
    }
    if (i < BAYS) m.tube(0.02, 0.02, 4.4, 0, 7.8, z - BAY / 2, { col: '#c0924c', kind: K.gold, seg: 5 })
  }
  // terrace at the far end
  m.box(16, 0.5, 14, 0, -0.52, -BAY * BAYS - 7, { col: '#8a7a88' })
  for (let i = 0; i < 9; i++) m.tube(0.16, 0.16, 1, -7 + i * 1.75, 0, -BAY * BAYS - 13.4, { col: '#a99aa6', seg: 10 })
  m.box(15.4, 0.22, 0.5, 0, 1, -BAY * BAYS - 13.4, { col: '#a99aa6' })
  return m.build()
}

const surface = (body, extra = {}) => new THREE.ShaderMaterial({
  uniforms: { ...shared(), uGobo: { value: new THREE.Vector4(WX, BAY, 0, BAYS) }, uLamps: { value: Array.from({ length: BAYS }, () => new THREE.Vector4()) }, ...extra },
  side: THREE.DoubleSide,
  vertexShader: 'varying vec3 vW,vN;void main(){vec4 w=modelMatrix*vec4(position,1.);vW=w.xyz;vN=normalize(mat3(modelMatrix)*normal);gl_Position=projectionMatrix*viewMatrix*w;}',
  fragmentShader: `${COMMON}${GOBO}varying vec3 vW,vN;uniform vec4 uLamps[${BAYS}];
    vec3 lamps(vec3 N){vec3 s=vec3(0.);for(int i=0;i<${BAYS};i++){vec3 l=uLamps[i].xyz-vW;float d2=dot(l,l);s+=vec3(1.,.55,.22)*uLamps[i].w*(.2+.8*max(dot(N,l)/sqrt(d2),0.))/(1.+d2*.12);}return s;}
    ${body}`,
})

const WALL = /* glsl */ `void main(){
  vec3 N=vec3(-sign(vW.x),0.,0.);float z=-vW.z/${BAY}.;vec2 p=vec2((fract(z)-.5)*${BAY}.,vW.y);
  float right=step(0.,vW.x);
  vec3 alb=vec3(.13,.12,.20)*(.5+.7*fbm(vW.zy*.7));
  vec2 b=vW.zy*vec2(.55,1.1);b.x+=floor(b.y+.5)*.5;alb*=.82+.18*smoothstep(0.,.05,min(abs(fract(b.x)-.5),abs(fract(b.y)-.5)));
  float dado=step(vW.y,1.35);float line=1.-smoothstep(.0,.03,abs(vW.y-1.42)-.03);
  float g=strap(vW.zy*.9,.026);
  vec3 L=uLamp-vW;float near=pow(clamp(1.-length(L)/(uLampR*.9),0.,1.),2.);
  alb=mix(alb,mix(mosaic(vW.zy*.9)*1.1,vec3(.72,.44,.17),g),dado);
  alb=mix(alb,vec3(.72,.44,.17),line);
  vec3 emi=vec3(1.,.55,.18)*max(g*dado,line)*near*.8;
  // the window: moon side is open lattice, far side is a niche that echoes it
  vec2 w=p-vec2(0.,1.6);float a=archSdf(w,1.35,3.1);
  float inside=1.-smoothstep(-.03,.01,a);float frame=1.-smoothstep(.08,.12,abs(a-.22));
  float lat=smoothstep(.03,.07,girih(p*.62));
  alb=mix(alb,vec3(.42,.27,.13),frame);
  float fg=strap(vec2(a*2.2,atan(w.x,w.y-2.)*3.),.05)*frame;alb+=fg*vec3(.4,.24,.08);
  vec3 sky=skyCol(normalize(vec3(.5,.35+vW.y*.05,.2)))*1.6+uMoonCol*.55;
  if(right>.5){alb=mix(alb,vec3(.05,.035,.03),inside);emi+=sky*inside*lat*.75;}
  else{alb=mix(alb,mosaic(p*.62+.5)*.7,inside);alb=mix(alb,vec3(.6,.36,.14),inside*(1.-lat));emi+=vec3(1.,.55,.18)*inside*(1.-lat)*near*.7;}
  vec3 lit=uSkyMid*.35+vec3(.006,.007,.016)+uMoonCol*gobo(vW,N)*3.+lamps(N)+lampLight(vW,N);
  float ao=smoothstep(-.2,1.2,vW.y)*smoothstep(12.5,8.,vW.y);
  gl_FragColor=vec4(aerial(alb*lit*ao+emi,vW,1.),1.);}`

const CEIL = /* glsl */ `void main(){
  vec2 g=girih2(vW.xz*.4);float star=(1.-smoothstep(-.10,-.07,g.x))*(1.-g.y);
  vec2 id=floor(vW.xz*.4);float h=hash21(id);
  vec3 alb=vec3(.10,.08,.14);vec3 N=vec3(0.,-1.,0.);
  vec3 c=alb*(lamps(N)*.8+lampLight(vW,N)+uSkyMid*.3);c=mix(c,c*2.2+vec3(.03,.02,.006),strap(vW.xz*.4,.02));
  c+=(uMoonCol*.7+vec3(.1))*star*(.5+.5*h)*1.1;
  gl_FragColor=vec4(aerial(c,vW,1.),1.);}`

const FLOOR = /* glsl */ `uniform sampler2D tDiffuse;varying vec4 vU;
void main(){vec3 N=vec3(0.,1.,0.);vec3 V=normalize(cameraPosition-vW);
  vec2 p=vW.xz*.5;float g=strap(p*.5+.5,.016);
  float vein=pow(1.-abs(2.*fbm(p*1.3+fbm(p*.8)*2.)-1.),9.);
  vec3 alb=mix(vec3(.035,.035,.075),vec3(.11,.10,.17),vein*.6+.3*fbm(p*3.));
  float run=1.-smoothstep(2.1,2.14,abs(vW.x));alb=mix(alb,alb*.6+mosaic(p*.5+.5)*.35,run);
  float bd=1.-smoothstep(.04,.07,abs(abs(vW.x)-2.25));
  alb=mix(alb,vec3(.55,.33,.12),max(g*run,bd));
  float m=gobo(vW,N);
  vec3 lit=uSkyMid*.4+uMoonCol*m*3.2+lamps(N)*.8+lampLight(vW,N);
  vec3 c=alb*lit+uMoonCol*m*.05;
  float fr=mix(.12,.85,pow(1.-max(V.y,0.),4.));
  #ifdef REFLECT
  vec2 n=vec2(vnoise(p*5.)-.5,vnoise(p*5.+9.)-.5)*.006;
  c+=texture2D(tDiffuse,vU.xy/vU.w+n).rgb*fr;
  #else
  c+=(lamps(N)*vec3(.5,.35,.2))*fr*.25;
  #endif
  gl_FragColor=vec4(aerial(c,vW,1.),1.);}`

// The lamp from the tagline, built to come apart.
class Lamp {
  constructor() {
    this.group = new THREE.Group()
    const gold = brass({ engrave: [12, 3] }), plain = brass({ rough: 0.2 }), dark = brass({ color: '#8d5a2a', rough: 0.35 }), steel = brass({ color: '#7fb4b8', rough: 0.3 })
    gold.side = plain.side = THREE.DoubleSide
    const part = (g, m, ex, at = [0, 0, 0]) => { const o = new THREE.Mesh(g, m); o.home = new THREE.Vector3(...at); o.ex = new THREE.Vector3(...ex); this.group.add(o); return o }
    this.parts = [
      part(lathe([[0.02, 0], [0.62, 0.02], [0.6, 0.08], [0.3, 0.16], [0.2, 0.3], [0.3, 0.4]]), plain, [0, -1.35, 0], [0, -0.98, 0]),
      part(lathe([[0.3, -0.56], [0.85, -0.42], [1.2, -0.16], [1.26, 0.02]]), gold, [0, -0.72, 0]),
      part(lathe([[1.26, 0.02], [1.15, 0.2], [0.8, 0.36], [0.5, 0.46], [0.46, 0.56], [0.52, 0.6]]), gold, [0, 0.72, 0]),
      part(lathe([[0.54, 0], [0.5, 0.08], [0.36, 0.22], [0.16, 0.34], [0.06, 0.42], [0.14, 0.52], [0.1, 0.62], [0.02, 0.8]]), plain, [0, 1.35, 0], [0, 0.6, 0]),
      part(sweep([[0.8, -0.12, 0], [1.5, -0.05, 0], [2.05, 0.24, 0], [2.5, 0.46, 0]], (u) => 0.4 * (1 - u) ** 1.25 + 0.13 + 0.07 * smoothstep(u, 0.85, 1)), gold, [1.0, 0.1, 0]),
      part(sweep([[-1.05, 0.16, 0], [-1.6, 0.6, 0], [-2.12, 0.5, 0], [-2.1, -0.05, 0], [-1.6, -0.3, 0], [-1.35, -0.12, 0]], (u) => 0.085 + 0.05 * Math.sin(u * Math.PI)), plain, [-0.95, 0.05, 0]),
    ]
    // what nobody expects to find inside
    this.train = new THREE.Group(); this.group.add(this.train)
    const G = [[18, 0.62, 0, 0, 0, plain], [11, 0.375, 0.98, 0.22, 0, steel], [8, 0.27, -0.78, 0.5, 0.02, dark], [13, 0.44, -0.86, -0.62, -0.03, plain], [9, 0.3, 0.6, -0.78, 0.02, steel], [7, 0.23, 1.5, -0.12, 0.03, dark]]
    this.gears = G.map(([t, r, x, y, z, m], i) => {
      const o = new THREE.Mesh(gear(t, r, 0.1, t > 10 ? 5 : 3), m); o.position.set(x, y, z); o.speed = (i ? -1 : 1) * (18 / t); this.train.add(o)
      const ax = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.045, 0.34, 10), plain); ax.rotation.x = Math.PI / 2; ax.position.copy(o.position); this.train.add(ax)
      return o
    })
    this.core = new THREE.Mesh(new THREE.IcosahedronGeometry(0.16, 1), new THREE.MeshBasicMaterial({ color: new THREE.Color('#5ff0e0').multiplyScalar(2.2) }))
    this.train.add(this.core)
    this.coreLight = new THREE.PointLight('#5fe8dc', 6, 7, 1.6); this.train.add(this.coreLight)
    const flameMat = new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, uniforms: { ...shared('uTime'), uA: { value: 0 } },
      vertexShader: 'varying vec2 v;void main(){v=uv;vec4 mv=modelViewMatrix*vec4(0.,0.,0.,1.);mv.xy+=(position.xy+vec2(0.,.42))*1.5;gl_Position=projectionMatrix*mv;}',
      fragmentShader: `uniform float uTime,uA;varying vec2 v;void main(){vec2 p=(v-vec2(.5,.12))*vec2(2.6,1.35);p.x+=sin(uTime*7.+p.y*7.)*.06*p.y;
        float w=.42*sqrt(max(p.y,0.))*(1.-p.y*1.05);float f=smoothstep(.06,-.12,abs(p.x)-w)*step(0.,p.y);float h=exp(-length((v-vec2(.5,.35))*vec2(1.2,1.))*7.);
        vec3 c=mix(vec3(1.,.38,.08),vec3(1.,.86,.5),smoothstep(.0,.3,w-abs(p.x)))*f*1.7+vec3(1.,.5,.16)*h*.6;gl_FragColor=vec4(c*uA,1.);}`,
    })
    this.flame = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), flameMat); this.flame.position.set(2.58, 0.5, 0); this.group.add(this.flame)
    this.flameLight = new THREE.PointLight('#ff9a40', 0, 16, 1.5); this.flameLight.position.set(2.7, 1, 0.4); this.group.add(this.flameLight)
  }
  update(open, flame, time) {
    this.parts.forEach((o) => o.position.copy(o.home).addScaledVector(o.ex, open))
    this.parts[3].rotation.y = open * 2.2
    const k = 0.42 + 0.58 * open
    this.train.scale.setScalar(k); this.train.visible = open > 0.02
    this.gears.forEach((g) => (g.rotation.z = g.speed * time * 0.5))
    this.core.rotation.y = time
    this.coreLight.intensity = 9 * open
    this.flame.material.uniforms.uA.value = flame
    this.flameLight.intensity = 26 * flame * (0.9 + 0.1 * Math.sin(time * 13))
  }
}

export class Hall {
  palette = ['hall']
  lampR = 13; lampDist = 11; lampY = 0.6; lampPow = 1.15
  moon = new THREE.Vector3(0.76, 0.6, 0.12).normalize()
  secrets = [{ x: -4.9, y: 2.2, z: -24.6, s: 0.95 }, { x: -4.5, y: 2.5, z: -46.5, s: 0.95, tall: { x: 4.3, y: 3.6, z: -65 } }]
  constructor(q, world) {
    this.group = new THREE.Group()
    this.mat = stone({ lamps: BAYS, gobo: true, interior: true, strap: 0.7 })
    this.mat.uniforms.uGobo = { value: new THREE.Vector4(WX, BAY, 0, BAYS) }
    this.group.add(solid(architecture(), this.mat, q))
    const L = BAY * BAYS, lampsU = { uLamps: this.mat.uniforms.uLamps }
    const wall = surface(WALL, lampsU)
    for (const s of [-1, 1]) {
      const w = new THREE.Mesh(new THREE.PlaneGeometry(L, 12), wall)
      w.rotation.y = -s * Math.PI / 2; w.position.set(s * WX, 6, -L / 2); this.group.add(w)
    }
    const c = new THREE.Mesh(new THREE.PlaneGeometry(WX * 2, L), surface(CEIL, lampsU))
    c.rotation.x = Math.PI / 2; c.position.set(0, 11.9, -L / 2); this.group.add(c)

    const fg = new THREE.PlaneGeometry(WX * 2, L + 12), fm = surface(FLOOR, lampsU)
    let f
    if (q.reflect) {
      const vs = 'uniform mat4 textureMatrix;varying vec4 vU;varying vec3 vW,vN;void main(){vU=textureMatrix*vec4(position,1.);vec4 w=modelMatrix*vec4(position,1.);vW=w.xyz;vN=vec3(0.,1.,0.);gl_Position=projectionMatrix*viewMatrix*w;}'
      f = restful(new Reflector(fg, { textureWidth: q.reflect, textureHeight: q.reflect, multisample: 0, clipBias: 0.003, shader: { name: 'Floor', uniforms: { color: { value: null }, tDiffuse: { value: null }, textureMatrix: { value: null } }, vertexShader: vs, fragmentShader: '#define REFLECT\n' + fm.fragmentShader } }), world)
      Object.assign(f.material.uniforms, fm.uniforms)
    } else {
      f = new THREE.Mesh(fg, fm)
      fm.vertexShader = fm.vertexShader.replace('varying vec3 vW,vN;', 'varying vec3 vW,vN;varying vec4 vU;').replace('void main(){', 'void main(){vU=vec4(0.);')
    }
    f.rotation.x = -Math.PI / 2; f.position.set(0, 0.02, -L / 2); this.group.add(f)

    // moonbeams, as slices that hang in the dust
    const beams = [], len = 12
    for (let i = 0; i < BAYS; i++) for (let k = 0; k < 3; k++) beams.push([-(i + 0.5) * BAY + (k - 1) * 0.85, i * 3 + k])
    const bg = new THREE.PlaneGeometry(1, 1, 1, 1)
    const bm = new THREE.InstancedMesh(bg, new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, uniforms: { ...shared(), uL: { value: len } },
      vertexShader: 'uniform vec3 uMoonDir;uniform float uL;varying vec2 v;varying vec3 vW;void main(){v=uv;vec4 c=modelMatrix*instanceMatrix*vec4(0.,0.,0.,1.);vec3 p=c.xyz+vec3(0.,(uv.y-.5)*4.6,0.)-uMoonDir*uv.x*uL;vW=p;gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);}',
      fragmentShader: `${COMMON}varying vec2 v;varying vec3 vW;void main(){float e=smoothstep(0.,.22,v.y)*smoothstep(1.,.7,v.y);float bars=.55+.45*sin(v.y*32.+sin(v.y*9.)*2.);
        float n=.55+.6*fbm(vW.xy*.5+vec2(uTime*.05,-uTime*.03));float a=e*bars*n*smoothstep(1.,.1,v.x)*smoothstep(.0,.02,v.x)*step(0.,vW.y);
        a*=smoothstep(1.5,6.,length(vW-cameraPosition));gl_FragColor=vec4(uMoonCol*a*.062,1.);}`,
    }), beams.length)
    const o = new THREE.Object3D()
    beams.forEach(([z], i) => { o.position.set(WX - 0.05, 3.9, z); o.updateMatrix(); bm.setMatrixAt(i, o.matrix) })
    bm.frustumCulled = false
    this.group.add(bm)

    this.lampList = Array.from({ length: BAYS }, (_, i) => ({ x: 0, y: 7.2, z: -(i + 0.5) * BAY, s: 2 }))
    this.lamps = new Lanterns(this.lampList, { halo: 4.5, sway: 0.04 })
    this.group.add(this.lamps.group)
    const dust = motes(q.low ? 120 : 300, [11, 9, L], { size: 0.5, rise: 0.08, color: '#cfe0f0', opacity: 0.5 })
    dust.position.z = -L / 2
    this.group.add(dust)
    this.lamp = new Lamp(); this.group.add(this.lamp.group)
  }
  // which side of the picture the lamp keeps to, opposite the text
  side(p) { return lerp(lerp(1, -1, smoothstep(p, 0.25, 0.32)), 1, smoothstep(p, 0.48, 0.55)) * lerp(1, 1, p) }
  camera(p, cam, portrait) {
    const z = lerp(4.5, -(BAY * BAYS) - 1, p)
    const s = this.side(p) * (portrait ? 0 : 1), end = smoothstep(p, 0.84, 1)
    cam.pos.set(-s * 0.9 * (1 - end), 2.9 + end * 0.6, z)
    cam.look.set(-s * 0.9 * (1 - end), 3.3 + end * 2.5, z - 12)
    cam.fov = 56; cam.sway = 0.75
  }
  update(p, time, dt, w) {
    const portrait = w.portrait, cam = w.cam
    const s = this.side(p) * (portrait ? 0 : 1)
    const leave = smoothstep(p, 0.88, 0.99)
    const D = portrait ? 11.5 : 8.6
    const g = this.lamp.group
    g.position.set(cam.pos.x + s * 3.1, (portrait ? 4.6 : 3.0) + Math.sin(time * 0.8) * 0.12 + leave * 5, cam.pos.z - D - leave * 8)
    g.rotation.set(0.16 + w.ptrS.y * -0.12, -0.35 + Math.sin(time * 0.35) * 0.16 + w.ptrS.x * 0.5, 0)
    g.scale.setScalar(portrait ? 0.72 : 0.9)
    const open = smoothstep(p, 0.12, 0.34) * (1 - smoothstep(p, 0.68, 0.82))
    this.lamp.update(open, smoothstep(p, 0.78, 0.86), time)
    const U = this.mat.uniforms.uLamps.value
    this.lampList.forEach((l, i) => {
      const ahead = cam.pos.z - l.z
      this.lamps.target[i] = Math.max(ahead < 27 ? 0.8 : 0, w.near(l, 0.25))
      U[i].set(l.x, l.y - 0.6, l.z, this.lamps.lit.array[i] * 0.95 * (0.93 + 0.07 * Math.sin(time * 7 + i * 4)))
    })
    this.lamps.update(dt)
    w.sky.moonAt.set(0.1, 0.34, -1); w.sky.moonSize = 420
  }
}
