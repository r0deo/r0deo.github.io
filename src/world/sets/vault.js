import * as THREE from 'three'
import { solid } from '../solid.js'
import { Mason, KIND, archShape, archBand, place, rng, vnoise } from '../geometry.js'
import { stone, motes, shared } from '../materials.js'
import { COMMON } from '../glsl.js'
import { Lanterns } from '../lanterns.js'
import { brass, sweep, lathe } from '../metal.js'

const { smoothstep, lerp, clamp } = THREE.MathUtils
const GAP = 26, NICHES = [0, GAP, GAP * 2]
const HUES = ['#35d6c4', '#ff9a3c', '#a678ff']
const heap = (x, z) => {
  let h = 0
  for (const [cx, cz, r, a] of HEAPS) h = Math.max(h, a * Math.exp(-(((x - cx) / r) ** 2 + ((z - cz) / (r * 0.75)) ** 2)))
  return h + vnoise(x * 0.8, z * 0.8) * 0.22
}
const HEAPS = [[-7, -2.4, 3.4, 2.1], [8, -2.2, 3.2, 1.8], [17.5, -2.6, 3.4, 2.5], [35, -2.3, 3.6, 2.2], [44, -2.4, 3.2, 1.9], [60, -2.4, 3.6, 2.4], [-13, 2, 3, 1.1], [13, 1, 3, 1], [39, 1.2, 3, 0.9], [66, 1.5, 3.4, 1.4]]

function architecture() {
  const m = new Mason(31), K = KIND
  for (const x of NICHES) {
    // recessed arch, three steps deep, each one ringed with mosaic
    for (let i = 0; i < 3; i++) {
      const w = 4.6 - i * 0.55, h = 3.9 - i * 0.3, z = -4 - i * 0.9
      const s = new THREE.Shape(); s.moveTo(-GAP / 2, 0); s.lineTo(-GAP / 2, 14); s.lineTo(GAP / 2, 14); s.lineTo(GAP / 2, 0); s.closePath()
      s.holes.push(archShape(w, h, new THREE.Path()))
      if (!i) m.add(new THREE.ExtrudeGeometry(s, { depth: 0.9, bevelEnabled: false }), { col: '#34305a', at: place(x, 0, z - 0.9) })
      m.add(archBand(w + 0.42, h + 0.3, w - 0.55, h - 0.3, 0.9, 2.6), { col: '#8c7a8c', kind: i === 1 ? K.plain : K.girih, at: place(x, 0, z + (i ? -0.05 : 0.08) - 0.9) })
    }
  }
  for (let i = -1; i < 3; i++) {
    const x = GAP * (i + 0.5)
    m.box(2.4, 0.9, 2.4, x, 0, -3.2, { col: '#5d4e66' }); m.tube(0.85, 0.72, 9, x, 0.9, -3.2, { col: '#75647e', kind: K.brick, seg: 24, cw: 1, ch: 2 })
    m.tube(0.72, 1.35, 1.2, x, 9.6, -3.2, { col: '#c0924c', kind: K.gold, seg: 24 })
  }
  return m.build()
}

function plinths() {
  const m = new Mason(32), K = KIND
  for (const x of NICHES) {
    for (const [r, h, y] of [[1.9, 0.28, 0], [1.55, 0.3, 0.28], [1.2, 0.55, 0.58]]) m.tube(r, r, h, x, y, 0, { col: '#5a5080', seg: 8, kind: y > 0.5 ? K.girih : 0, cw: 0.26, ch: 0.275 }).add(new THREE.CircleGeometry(r, 8), { col: '#7d6c86', at: place(x, y + h, 0, 0, 1, 1, 1, -Math.PI / 2, 0) })
  }
  return m.build()
}

// Davs: a manuscript, and a glass that shows where it falls short of the rule
class Manuscript {
  spin = 0.1
  constructor() {
    this.group = new THREE.Group()
    this.lens = { value: new THREE.Vector2(0.3, 0.5) }
    this.seen = { value: new Float32Array(24) }
    const page = new THREE.PlaneGeometry(3.7, 2.5, 60, 1); const p = page.attributes.position
    for (let i = 0; i < p.count; i++) { const x = p.getX(i), a = Math.abs(x) / 1.85; p.setZ(i, 0.34 * Math.pow(a, 0.45) * (1 - a * 0.55)) }
    page.computeVertexNormals()
    const mat = new THREE.ShaderMaterial({
      side: THREE.DoubleSide, uniforms: { ...shared(), uLens: this.lens, uSeen: this.seen },
      vertexShader: 'varying vec2 v;varying vec3 vW,vN;void main(){v=uv;vec4 w=modelMatrix*vec4(position,1.);vW=w.xyz;vN=normalize(mat3(modelMatrix)*normal);gl_Position=projectionMatrix*viewMatrix*w;}',
      fragmentShader: /* glsl */ `${COMMON}varying vec2 v;varying vec3 vW,vN;uniform vec2 uLens;uniform float uSeen[24];
        void main(){vec3 N=normalize(vN);if(!gl_FrontFacing){gl_FragColor=vec4(.05,.02,.03,1.);return;}
          float right=step(.5,v.x);vec2 p=vec2(fract(v.x*2.),v.y);
          vec3 c=vec3(.74,.55,.33)*(.86+.2*fbm(v*vec2(14.,10.)));c*=1.-.35*exp(-abs(v.x-.5)*26.);
          vec2 e=min(p,1.-p);float ed=min(e.x*1.48,e.y);
          float rule=1.-smoothstep(.003,.006,abs(ed-.05));float rule2=1.-smoothstep(.002,.004,abs(ed-.066));
          float band=step(.018,ed)*step(ed,.045);
          c=mix(c,mix(vec3(.05,.12,.36),vec3(.75,.48,.16),strap(p*vec2(1.48,1.)*18.,.05)),band*.9);
          c=mix(c,vec3(.62,.38,.12),max(rule,rule2));
          // illuminated heading
          float hd=step(.78,p.y)*step(p.y,.90)*step(.10,p.x)*step(p.x,.90);
          c=mix(c,mix(mosaic(p*vec2(9.,6.))*1.8,vec3(.85,.55,.2),strap(p*vec2(9.,6.),.035)),hd);
          // twelve lines a page
          float L=(p.y-.10)/.65*12.;float id=floor(L);float inl=step(0.,L)*step(L,12.)*step(.12,p.x)*step(p.x,.88);
          float idx=11.-id+right*12.;float hs=hash11(idx*7.3+2.);
          float w=step(vnoise(vec2(p.x*22.+idx*13.,idx)),.74);float len=step(p.x,.88-.25*hs*step(.8,hs));
          float hgt=.13+.10*vnoise(vec2(p.x*120.,idx*3.));
          float ink=inl*w*len*(1.-smoothstep(hgt,hgt+.07,abs(fract(L)-.45-.05*sin(p.x*70.+idx))));
          c=mix(c,vec3(.10,.05,.05),ink*.85);
          float seen=0.;for(int i=0;i<24;i++)if(abs(float(i)-idx)<.5)seen=uSeen[i];
          float gap=step(.72,hash11(idx*3.7+5.));
          vec3 good=vec3(.05,.75,.66),bad=vec3(1.,.42,.08);
          float row=inl*(1.-smoothstep(.36,.46,abs(fract(L)-.5)));
          vec3 lit=uSkyMid*.7+vec3(.42,.40,.42)+lampLight(vW,N)*.5+uMoonCol*max(dot(N,uMoonDir),0.)*.35;
          vec3 o=c*lit;
          vec2 dv=(v-uLens)*vec2(1.48,1.);float in_=1.-smoothstep(.155,.165,length(dv));
          o=mix(o,o*1.25+vec3(.03,.06,.06),in_);
          o+=row*mix(good,bad,gap)*seen*(.10+.32*in_)*len;
          o+=ink*mix(good,bad,gap)*(seen*.5+in_*.9);
          float tick=step(.89,p.x)*step(p.x,.925)*inl*(1.-smoothstep(.22,.3,abs(fract(L)-.5)));o=mix(o,mix(good*.7,bad*1.4,gap),tick*seen);
          gl_FragColor=vec4(o,1.);}`,
    })
    const book = new THREE.Group()
    book.add(new THREE.Mesh(page, mat))
    const cover = new THREE.Mesh(new THREE.BoxGeometry(3.95, 2.72, 0.06), new THREE.MeshStandardMaterial({ color: '#3c0f1e', roughness: 0.55, metalness: 0.2 })); cover.position.z = -0.06
    const spine = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.1, 2.72, 12), brass({ rough: 0.35 })); spine.position.z = -0.1
    for (let i = 0; i < 4; i++) { const g = page.clone(); g.scale(1 - 0.004 * i, 1 - 0.004 * i, 1 - 0.13 * i); const s = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ color: '#b39468', roughness: 0.9, side: THREE.DoubleSide })); s.position.z = -0.012 * (i + 1); book.add(s) }
    book.add(cover, spine)
    this.glass = new THREE.Group()
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.42, 0.045, 14, 64), brass({ rough: 0.18 }))
    const disc = new THREE.Mesh(new THREE.CircleGeometry(0.41, 48), new THREE.MeshStandardMaterial({ color: '#c8fff4', transparent: true, opacity: 0.10, roughness: 0.05, metalness: 0.9 }))
    const stem = new THREE.Mesh(lathe([[0.03, 0], [0.05, 0.1], [0.035, 0.2], [0.06, 0.45], [0.075, 0.8], [0.03, 0.98], [0, 1]], 20), brass({ engrave: [3, 6] })); stem.rotation.z = Math.PI + 0.7; stem.position.set(0.29, -0.33, 0)
    this.glass.add(ring, disc, stem); this.glass.position.z = 0.5
    book.add(this.glass)
    this.group.add(book); book.rotation.x = -0.42
    this.group.position.y = 2.95
  }
  update(k, time, w, dt) {
    // the glass follows the visitor's hand, or reads by itself
    const auto = w.lampOn < 0.6 || w.portrait
    const X = auto ? 0.5 + 0.34 * Math.sin(time * 0.5) : clamp((w.ptrS.x - (w.portrait ? 0 : 0.36)) * 1.15 + 0.5, 0.08, 0.92)
    const Y = auto ? 0.45 + 0.3 * Math.sin(time * 1.13) : clamp(w.ptrS.y * 1.1 + 0.42, 0.08, 0.9)
    const L = this.lens.value; L.x += (X - L.x) * (1 - Math.exp(-dt * 5)); L.y += (Y - L.y) * (1 - Math.exp(-dt * 5))
    this.glass.position.set((L.x - 0.5) * 3.7, (L.y - 0.5) * 2.5, 0.42)
    const s = this.seen.value
    for (let i = 0; i < 24; i++) {
      const y = 0.1 + ((11 - (i % 12) + 0.5) / 12) * 0.65, x = i < 12 ? 0.25 : 0.75
      if (Math.abs(L.y - y) < 0.13 && Math.abs(L.x - x) < 0.3) s[i] = Math.min(1, s[i] + dt * 2.4)
    }
    this.group.rotation.y = -0.12 + Math.sin(time * 0.4) * 0.05 + w.ptrS.x * 0.12
  }
}

// Rebaz: a coffee pot between what a cup costs and what it sells for
class Dallah {
  constructor() {
    this.group = new THREE.Group()
    const cu = brass({ color: '#d5804a', engrave: [10, 3] }), pl = brass({ color: '#e0a050', rough: 0.2 })
    const pot = (this.pot = new THREE.Group())
    pot.add(new THREE.Mesh(lathe([[0, 0], [0.62, 0], [0.66, 0.06], [0.84, 0.3], [0.88, 0.62], [0.68, 1.02], [0.4, 1.34], [0.36, 1.6], [0.5, 1.92], [0.6, 2.06]]), cu))
    pot.add(new THREE.Mesh(new THREE.TorusGeometry(0.375, 0.045, 10, 48).rotateX(Math.PI / 2).translate(0, 1.48, 0), pl), new THREE.Mesh(new THREE.TorusGeometry(0.61, 0.035, 10, 48).rotateX(Math.PI / 2).translate(0, 2.06, 0), pl))
    this.lid = new THREE.Mesh(lathe([[0.62, 0], [0.56, 0.12], [0.34, 0.3], [0.14, 0.52], [0.07, 0.66], [0.14, 0.76], [0.08, 0.88], [0.05, 1.04], [0, 1.24]]), pl); this.lid.position.y = 2.07; pot.add(this.lid)
    pot.add(new THREE.Mesh(sweep([[0.4, 1.5, 0], [0.75, 1.86, 0], [1.2, 2.2, 0], [1.55, 2.24, 0], [1.72, 1.98, 0]], (u) => 0.3 * (1 - u) ** 0.8 + 0.025, 44, 16, 0.5), cu))
    pot.add(new THREE.Mesh(sweep([[-0.52, 1.95, 0], [-1.05, 2.08, 0], [-1.42, 1.72, 0], [-1.32, 1.12, 0], [-0.98, 0.72, 0], [-0.76, 0.66, 0]], (u) => 0.075 + 0.03 * Math.sin(u * 3.14)), pl))
    this.group.add(pot)
    const coin = new THREE.CylinderGeometry(0.33, 0.33, 0.075, 28), cm = brass({ rough: 0.24 }), cc = brass({ color: '#b8653a', rough: 0.3 })
    this.stacks = [[-1.95, cc, 9], [2.35, cm, 24]].map(([x, m, n]) => { const s = new THREE.InstancedMesh(coin, m, n); s.userData = { x, n, h: 0 }; s.frustumCulled = false; this.group.add(s); return s })
    this.cup = new THREE.Mesh(lathe([[0, 0], [0.17, 0], [0.19, 0.05], [0.33, 0.42], [0.35, 0.46], [0.31, 0.42], [0.16, 0.08], [0, 0.07]], 32), new THREE.MeshStandardMaterial({ color: '#dfe6e4', roughness: 0.25, metalness: 0.1 })); this.cup.position.set(1.25, 0, 0.9)
    this.group.add(this.cup)
    this.steam = new THREE.Mesh(new THREE.PlaneGeometry(1.5, 2.6), new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { ...shared('uTime'), uA: { value: 0.6 } },
      vertexShader: 'varying vec2 v;void main(){v=uv;vec4 m=modelViewMatrix*vec4(0.,0.,0.,1.);m.xy+=position.xy;gl_Position=projectionMatrix*m;}',
      fragmentShader: `${COMMON.split('vec3 skyCol')[0].replace(/uniform vec3[^;]*;/, '').replace(/uniform float[^;]*;/, 'uniform float uTime;')}uniform float uA;varying vec2 v;void main(){vec2 p=v;p.x+=(fbm(vec2(v.x*2.,v.y*2.-uTime*.5))-.47)*.7*v.y;float w=.04+.22*v.y;float s=exp(-pow((p.x-.5)/w,2.));
        float n=fbm(vec2(p.x*5.,v.y*3.-uTime*.7));gl_FragColor=vec4(vec3(.75,.62,.56)*s*smoothstep(.3,.75,n)*smoothstep(0.,.1,v.y)*smoothstep(1.,.35,v.y)*uA,1.);}`,
    })); this.steam.position.set(1.72, 3.3, 0); this.group.add(this.steam)
    this.group.position.y = 1.16; this.group.scale.setScalar(0.84)
    this.o = new THREE.Object3D()
  }
  update(k, time, w, dt) {
    this.pot.rotation.y = -0.35 + Math.sin(time * 0.3) * 0.12 + w.ptrS.x * 0.7
    this.lid.position.y = 2.07 + Math.max(0, w.lampOn * w.near({ x: NICHES[1], y: 4, z: 0 }, 0.35)) * 0.28 + Math.abs(Math.sin(time * 6)) * 0.012
    // raise your hand and the asking price rises with it; the cost stays what it is
    const want = [6, clamp(14 + (w.lampOn < 0.6 ? Math.sin(time * 0.6) : w.ptrS.y * 1.6) * 9, 7, 24)]
    this.stacks.forEach((s, j) => {
      const d = s.userData; d.h += (want[j] * smoothstep(k, 0, 0.6) - d.h) * (1 - Math.exp(-dt * 4))
      for (let i = 0; i < d.n; i++) {
        const v = clamp(d.h - i, 0, 1)
        this.o.position.set(d.x + Math.sin(i * 2.3) * 0.022, 0.04 + i * 0.08 + (1 - v) * 1.4, 0.35 + Math.cos(i * 3.1) * 0.022); this.o.rotation.y = i; this.o.scale.setScalar(v < 0.02 ? 0.0001 : Math.min(1, v * 1.6)); this.o.updateMatrix(); s.setMatrixAt(i, this.o.matrix)
      }
      s.instanceMatrix.needsUpdate = true
    })
    const y = this.group.position.y, S = 0.84
    this.costLabel && (this.costLabel.y = y + (this.stacks[0].userData.h * 0.08 + 0.35) * S, this.priceLabel.y = y + (this.stacks[1].userData.h * 0.08 + 0.35) * S)
  }
}

// Taskly: a knot that remembers how to be a circle
class Knot {
  constructor() {
    this.group = new THREE.Group()
    this.u = { ...shared(), uK: { value: 0 } }
    const g = new THREE.PlaneGeometry(1, 1, 520, 14)
    this.mesh = new THREE.Mesh(g, new THREE.ShaderMaterial({
      uniforms: this.u, side: THREE.DoubleSide,
      vertexShader: /* glsl */ `uniform float uK,uTime;varying vec3 vW,vN;varying vec2 v;
        vec3 knot(float a){float p=3.,q=7.;float r=1.05+.48*cos(q*a);return vec3(r*cos(p*a),r*sin(p*a),.62*sin(q*a));}
        // the three turns open into one ring as uK goes to 1
        vec3 path(float s){float a=s*6.2831853;vec3 k=knot(a)*vec3(1.,1.,1.);vec3 c=vec3(cos(a),sin(a),0.)*1.35;
          float w=smoothstep(0.,1.,clamp(uK*1.7-.7*(.5+.5*cos(a)),0.,1.));return mix(k,c,w)+.03*sin(a*5.+uTime*1.5)*vec3(0.,0.,1.);}
        void main(){float s=uv.x,e=.0012;vec3 c=path(s),t=normalize(path(s+e)-path(s-e));
          vec3 up=normalize(vec3(c.xy*.6,.8));vec3 n=normalize(cross(t,up)),b=cross(n,t);float a=uv.y*6.2831853,r=mix(.115,.17,uK);
          vec3 N=n*cos(a)+b*sin(a);v=uv;vec4 w=modelMatrix*vec4(c+N*r,1.);vW=w.xyz;vN=normalize(mat3(modelMatrix)*N);gl_Position=projectionMatrix*viewMatrix*w;}`,
      fragmentShader: /* glsl */ `${COMMON}uniform float uK;varying vec3 vW,vN;varying vec2 v;
        void main(){vec3 N=normalize(vN),V=normalize(cameraPosition-vW);
          float tw=fract(v.x*90.+v.y*3.);float cord=smoothstep(0.,.18,tw)*smoothstep(1.,.82,tw);
          float strand=step(.72,fract(v.x*30.+v.y));
          vec3 silk=mix(vec3(.24,.08,.52),vec3(.05,.42,.34),smoothstep(.25,.9,uK));
          vec3 a=mix(silk,vec3(.95,.62,.24),strand);
          vec3 l=uSkyMid+vec3(.05,.04,.09)+uMoonCol*pow(max(dot(N,uMoonDir),0.),1.3)*.7+vec3(1.,.72,.42)*pow(max(dot(N,normalize(vec3(.6,.5,.6))),0.),2.)*1.0+lampLight(vW,N);
          float f=pow(1.-max(dot(N,V),0.),2.6);
          vec3 c=a*l*(.35+.65*cord)+mix(vec3(.45,.24,1.),vec3(.1,1.,.75),uK)*f*.45;
          // a spark runs the length of the cord: slow while tangled, quick once clear
          float run=exp(-abs(fract(v.x-uTime*mix(.05,.35,uK))-.5)*mix(60.,22.,uK));c+=vec3(1.,.8,.45)*run*(.35+uK*.35);
          gl_FragColor=vec4(c,1.);}`,
    }))
    this.mesh.frustumCulled = false
    this.group.add(this.mesh); this.group.position.y = 3.35
  }
  update(k, time, w, dt) {
    const near = w.lampOn > 0.6 ? w.near({ x: NICHES[2], y: 3.3, z: 0 }, 0.42) : 0
    const want = Math.max(smoothstep(k, 0.42, 0.7), near)
    const u = this.u.uK; u.value += (want - u.value) * (1 - Math.exp(-dt * 1.7))
    this.group.rotation.set(-0.25 + w.ptrS.y * -0.2, Math.sin(time * 0.22) * 0.9 * (1 - u.value) + Math.sin(time * 0.4) * 0.22 * u.value - 0.25 + w.ptrS.x * 0.3, 0)
  }
}

export class Vault {
  palette = ['vault']
  lampR = 11; lampDist = 9.5; lampY = 0.5; lampPow = 1.2
  moon = new THREE.Vector3(-0.35, 0.75, 0.55).normalize()
  stars = () => 0.25
  beats = [[0.16, 0.36], [0.43, 0.63], [0.7, 0.9]]
  constructor(q) {
    this.group = new THREE.Group()
    this.mat = stone({ lamps: 6, interior: true, strap: 0.5 })
    this.shell = new THREE.Group(); this.group.add(this.shell)
    this.shell.add(solid(architecture(), this.mat, q)); this.group.add(new THREE.Mesh(plinths(), this.mat))
    const gm = new THREE.PlaneGeometry(130, 22, q.low ? 200 : 360, q.low ? 34 : 60); gm.rotateX(-Math.PI / 2); gm.translate(GAP, 0, 4)
    const gp = gm.attributes.position
    for (let i = 0; i < gp.count; i++) { const x = gp.getX(i), z = gp.getZ(i); const near = Math.min(...NICHES.map((n) => Math.hypot(x - n, z))); gp.setY(i, heap(x, z) * smoothstep(near, 1.5, 3.6) - 0.05) }
    gm.computeVertexNormals()
    // the hoard: a skin of coins drawn in the shader, real ones scattered on top
    this.group.add(new THREE.Mesh(gm, new THREE.ShaderMaterial({
      uniforms: { ...shared(), uLamps: this.mat.uniforms.uLamps },
      vertexShader: 'varying vec3 vW,vN;void main(){vec4 w=modelMatrix*vec4(position,1.);vW=w.xyz;vN=normal;gl_Position=projectionMatrix*viewMatrix*w;}',
      fragmentShader: /* glsl */ `${COMMON}varying vec3 vW,vN;uniform vec4 uLamps[6];
        void main(){vec3 N=normalize(vN),V=normalize(cameraPosition-vW);vec2 p=vW.xz*3.1;vec2 id=floor(p);float best=9.;vec2 bid=id;vec2 bo=vec2(0.);
          for(int j=-1;j<=1;j++)for(int i=-1;i<=1;i++){vec2 g=id+vec2(i,j);vec2 o=g+.5+(vec2(hash21(g),hash21(g+31.))-.5)*.8;float d=length(p-o);float z=d-hash21(g+7.)*.35;if(z<best){best=z;bid=g;bo=p-o;}}
          float h=hash21(bid+3.);vec2 tl=(vec2(hash21(bid+11.),hash21(bid+17.))-.5)*1.1;float d=length(bo);
          vec3 n=normalize(N+vec3(tl.x,0.,tl.y)*.75);float rim=smoothstep(.40,.44,d)*smoothstep(.56,.5,d);float gapd=smoothstep(.50,.62,d);
          vec3 g=mix(vec3(.95,.58,.20),vec3(.80,.40,.18),h)*(1.-gapd*.85)*(1.+rim*.35);
          vec3 l=vec3(.006,.007,.02);vec3 R=reflect(-V,n);
          for(int i=0;i<6;i++){vec3 L=uLamps[i].xyz-vW;float d2=dot(L,L);L/=sqrt(d2);l+=vec3(1.,.55,.24)*uLamps[i].w*(max(dot(n,L),0.)*.45+pow(max(dot(R,L),0.),18.)*3.)/(1.+d2*.05);}
          vec3 L=uLamp-vW;float ld=length(L);L/=ld;l+=uLampCol*uLampPow*pow(clamp(1.-ld/uLampR,0.,1.),2.)*(max(dot(n,L),0.)*.7+pow(max(dot(R,L),0.),14.)*4.);
          l+=uMoonCol*pow(max(dot(R,uMoonDir),0.),10.)*.35;
          gl_FragColor=vec4(aerial(g*l,vW,1.),1.);}`,
    })))
    const n = q.low ? 260 : 700, coins = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.17, 0.17, 0.035, 18), brass({ rough: 0.25 }), n), r = rng(12), o = new THREE.Object3D()
    for (let i = 0; i < n; i++) {
      const c = HEAPS[(r() * HEAPS.length) | 0], x = c[0] + (r() - 0.5) * c[2] * 3, z = c[1] + (r() - 0.35) * c[2] * 2.2
      const near = Math.min(...NICHES.map((k) => Math.hypot(x - k, z)))
      o.position.set(x, heap(x, z) * smoothstep(near, 1.5, 3.6) + 0.02, z); o.rotation.set((r() - 0.5) * 1.6, r() * 6, (r() - 0.5) * 1.6); o.updateMatrix(); coins.setMatrixAt(i, o.matrix)
    }
    this.group.add(coins)
    // a wash of its own colour behind each treasure
    this.wash = NICHES.map((x, i) => {
      const m = new THREE.Mesh(new THREE.PlaneGeometry(8, 9), new THREE.ShaderMaterial({
        uniforms: { ...shared('uTime'), uC: { value: new THREE.Color(HUES[i]) }, uA: { value: 0 } }, vertexShader: 'varying vec2 v;void main(){v=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
        fragmentShader: `${COMMON.split('vec3 skyCol')[0].replace(/uniform vec3[^;]*;/, '').replace(/uniform float[^;]*;/, 'uniform float uTime;')}uniform vec3 uC;uniform float uA;varying vec2 v;
          void main(){vec2 p=(v-vec2(.5,.4))*vec2(1.,1.1);float g=exp(-dot(p,p)*9.);float a=atan(p.y,p.x);float rays=.8+.2*sin(a*24.+sin(uTime*.2)*2.);
          float s=strap(v*vec2(5.,5.6)+.5,.03);gl_FragColor=vec4(vec3(.006,.006,.02)+uC*uA*(g*.42*rays+s*g*.55+s*.02),1.);}`,
      })); m.position.set(x, 4.4, -6.6); this.shell.add(m); return m
    })
    this.spots = NICHES.map((x, i) => { const l = new THREE.PointLight(HUES[i], 0, 14, 1.5); l.position.set(x, 4.5, -3.5); this.group.add(l); return l })
    this.keyL = new THREE.PointLight('#ffd0a0', 40, 14, 1.4); this.group.add(this.keyL)

    this.items = [new Manuscript(), new Dallah(), new Knot()]
    this.items.forEach((it, i) => { it.group.position.x = NICHES[i]; it.y = it.group.position.y; it.s = it.group.scale.x; this.group.add(it.group) })
    // when a treasure steps aside, the real product takes its place here (see ui/shots.js)
    this.want = [0, 0, 0]; this.away = [0, 0, 0]
    this.frames = NICHES.map((x) => ({ x, y: 3.15, z: 0 }))
    this.lampList = []
    for (let i = -1; i < 3; i++) for (const s of [-1, 1]) this.lampList.push({ x: GAP * (i + 0.5) + s * 2.2, y: 6.2 + s * 0.5, z: -1.6, s: 1.5 })
    this.lamps = new Lanterns(this.lampList, { halo: 4.4, sway: 0.03 }); this.group.add(this.lamps.group)
    const dust = motes(q.low ? 90 : 240, [90, 8, 10], { size: 0.42, rise: 0.12 }); dust.position.set(GAP, 0, 1); this.group.add(dust)
    this.secrets = [{ x: -7.6, y: 2.75, z: -2, s: 1, tall: { x: -4.4, y: 3.1, z: -1 } }, { x: 54.5, y: 1.9, z: -1.6, s: 1 }]
    const cost = { text: 'Unit cost', x: NICHES[1] - 1.95 * 0.84, y: 2.4, z: 0.3, when: (p) => p > 0.44 && p < 0.63 && !this.want[1] }, price = { text: 'Selling price', x: NICHES[1] + 2.35 * 0.84, y: 3.4, z: 0.3, when: (p) => p > 0.44 && p < 0.63 && !this.want[1] }
    Object.assign(this.items[1], { costLabel: cost, priceLabel: price })
    this.labels = [cost, price]
  }
  // from the visitor's side of the room, each treasure stands in the middle of its arch
  layout(portrait) { this.shell.position.x = portrait ? 0 : 1.9 }
  camera(p, cam, portrait) {
    const x = lerp(lerp(lerp(-9, 0, smoothstep(p, 0, 0.17)), GAP, smoothstep(p, 0.34, 0.46)), GAP * 2, smoothstep(p, 0.61, 0.73)) + smoothstep(p, 0.9, 1) * 6
    // the treasure stays on the right, words on the left
    const dx = portrait ? 0 : -2.5, z = portrait ? 12.5 : 8.8, up = smoothstep(p, 0.9, 1)
    cam.pos.set(x + dx * 1.15, 3.3 + up * 3, z + Math.sin(p * 9) * 0.3)
    cam.look.set(x + dx, (portrait ? 0.2 : 3.0) + up * 9, 0)
    cam.fov = 46; cam.sway = 0.8
  }
  update(p, time, dt, w) {
    this.items.forEach((it, i) => {
      const [a, b] = this.beats[i], on = smoothstep(p, a - 0.12, a) * (1 - smoothstep(p, b, b + 0.12)), k = clamp((p - a + 0.03) / (b - a), 0, 1)
      it.group.visible = on > 0.001 || Math.abs(w.cam.pos.x - NICHES[i]) < 18
      const o = (this.away[i] = w.reduced ? this.want[i] : THREE.MathUtils.damp(this.away[i], this.want[i], 4.5, dt)), e = smoothstep(o, 0, 0.92)
      it.group.position.y = it.y
      if (it.group.visible) it.update(k, time, w, dt)
      it.group.position.y = lerp(it.y, 1.3, e); it.group.scale.setScalar(it.s * (1 - e) + 0.0001)
      this.wash[i].material.uniforms.uA.value = 0.12 + on * (0.88 + e * 0.7)
      this.spots[i].intensity = 6 + on * 60
    })
    this.keyL.position.set(w.cam.pos.x + 5.2, 5.6, 4.6)
    const U = this.mat.uniforms.uLamps.value, near = this.lampList.map((l, i) => [Math.abs(l.x - w.cam.pos.x), i]).sort((a, b) => a[0] - b[0]).slice(0, 6)
    this.lampList.forEach((l, i) => (this.lamps.target[i] = Math.max(Math.abs(l.x - w.cam.pos.x) < 17 ? 0.75 : 0, w.near(l, 0.25))))
    near.forEach(([, i], j) => { const l = this.lampList[i]; U[j].set(l.x, l.y - 0.4, l.z + 0.4, this.lamps.lit.array[i] * 0.75 * (0.93 + 0.07 * Math.sin(time * 7 + i * 4))) })
    this.lamps.update(dt)
    w.sky.moonAt.set(0, -1, 0)
  }
}
