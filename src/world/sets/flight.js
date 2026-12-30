import * as THREE from 'three'
import { Mason, KIND, rng, vnoise, terrain, place } from '../geometry.js'
import { stone, motes, shared } from '../materials.js'
import { COMMON, NOISE } from '../glsl.js'
import { Lanterns } from '../lanterns.js'
import { Carpet } from '../carpet.js'

const { smoothstep, lerp, clamp } = THREE.MathUtils
// Real coordinates, flattened onto the sand. One unit is roughly ten kilometres.
const at = (lon, lat) => [(lon - 46) * 9, -(lat - 32) * 10.5]
export const PLACES = { mosul: at(43.13, 36.34), samarra: at(43.87, 34.2), baghdad: at(44.36, 33.31), dubai: at(55.27, 25.2) }
const TIGRIS = [[41.6, 37.6], [42.4, 37], [43.13, 36.36], [43.35, 35.4], [43.6, 34.7], [43.92, 34.2], [44.42, 33.35], [45, 32.7], [45.9, 32.5], [47, 31.7], [47.6, 30.8], [48.3, 30], [49, 29.2]].map((c) => at(...c))
const EUPHRATES = [[39.4, 35.8], [40.6, 35], [42, 34.3], [43.2, 33.5], [44.2, 32.4], [45.3, 31.3], [46.6, 31], [47.6, 30.8]].map((c) => at(...c))

const seg = (x, z, a, b) => {
  const dx = b[0] - a[0], dz = b[1] - a[1], t = clamp(((x - a[0]) * dx + (z - a[1]) * dz) / (dx * dx + dz * dz), 0, 1)
  return Math.hypot(x - a[0] - dx * t, z - a[1] - dz * t)
}
const smooth = (pts, n = 90) => new THREE.CatmullRomCurve3(pts.map(([x, z]) => new THREE.Vector3(x, 0, z))).getSpacedPoints(n)
const rivers = [smooth(TIGRIS), smooth(EUPHRATES)]
const riverDist = (x, z) => { let d = 1e9; for (const r of rivers) for (let i = 0; i < r.length; i++) d = Math.min(d, Math.hypot(x - r[i].x, z - r[i].z)); return d }
const GULF = [at(48.6, 29.6), at(50.6, 27.6), at(53.4, 26), at(55.9, 25.9), at(57, 25)]
const gulf = (x, z) => Math.min(...GULF.slice(1).map((b, i) => seg(x, z, GULF[i], b))) - 15 + vnoise(x * 0.09, z * 0.09) * 7

function height(x, z) {
  const zag = seg(x, z, at(44.8, 37.6), at(51.5, 29.6)) // the Zagros, north-east
  const side = (x - at(46, 34)[0]) * 0.75 - (z - at(46, 34)[1]) * 0.66 > 0 ? 1 : 0.4
  const rg = (f, o) => 1 - Math.abs(2 * vnoise(x * f + o, z * f - o) - 1)
  const r1 = rg(0.06, 3), ridge = r1 * r1 * 8 + rg(0.15, 8) * r1 * 4.5 + rg(0.37, 1) * 1.7
  let h = Math.sin(x * 0.42 + z * 0.24 + vnoise(x * 0.06, z * 0.06) * 12) * 0.35 + vnoise(x * 0.05, z * 0.05) * 1.8
  h += ridge * Math.exp(-((zag / 24) ** 2)) * side
  const g = gulf(x, z); if (g < 6) h = lerp(-1.6, h, smoothstep(g, -1, 6))
  for (const k in PLACES) h *= smoothstep(Math.hypot(x - PLACES[k][0], z - PLACES[k][1]), 4, 12) * 0.85 + 0.15
  return h
}

function towns() {
  const m = new Mason(77), r = m.r, K = KIND, S = ['#a08a92', '#b3978f', '#8d7e92', '#bda093']
  const houses = ([cx, cz], n, R, keep = 0) => {
    for (let i = 0; i < n; i++) {
      const a = r() * 6.283, d = keep + Math.sqrt(r()) * (R - keep), x = cx + Math.cos(a) * d, z = cz + Math.sin(a) * d
      if (riverDist(x, z) < 0.95 || gulf(x, z) < 1.5) continue
      const s = 0.45 + r() * 0.75, h = 0.4 + r() * 0.95 * (1.25 - d / R)
      m.box(s, h, 0.45 + r() * 0.7, x, height(x, z) - 0.1, z, { col: S[(r() * 4) | 0], kind: K.windows, cw: 0.32, ch: 0.42, ry: a })
      if (r() < 0.1) m.dome(s * 0.42, s * 0.55, x, height(x, z) - 0.1 + h, z, { seg: 12 })
    }
  }
  const { mosul: M, samarra: Sa, baghdad: B, dubai: D } = PLACES
  // Mosul: the leaning minaret
  houses(M, 170, 7, 1.3)
  const mini = new Mason(3); mini.hadba(40, 2.7, 0, 0)
  const g = mini.build(); m.add(tidy(g, 0.125, M[0] + 0.4, height(...M) - 0.1, M[1] + 1.2), { col: '#c2a596', kind: K.brick })
  m.dome(0.75, 1.05, M[0] - 1.1, height(...M) + 0.9, M[1] + 1, { seg: 20 }).box(1.5, 1, 1.5, M[0] - 1.1, height(...M) - 0.1, M[1] + 1, { col: S[1], kind: K.windows, cw: 0.32, ch: 0.42 })
  // Samarra: the spiral minaret
  houses(Sa, 40, 4.4, 2.2)
  const turns = 5, N = 120
  for (let i = 0; i < N; i++) {
    const u = i / N, a = u * turns * 6.283, R = 1.75 * (1 - u * 0.78), y = u * 4.3
    m.box(0.62, 0.95, R * 0.24 + 0.12, Sa[0] + 1.4 + Math.cos(a) * R * 0.86, height(...Sa) + y - 0.7, Sa[1] + 1.4 + Math.sin(a) * R * 0.86, { col: '#c4a28a', ry: -a })
  }
  m.tube(1.65, 0.36, 4.5, Sa[0] + 1.4, height(...Sa) - 0.2, Sa[1] + 1.4, { col: '#b89880', seg: 28 })
  // Baghdad: the Round City, four gates and a dome in the middle
  houses(B, 210, 9.5, 4.9)
  for (const [R, h] of [[4.4, 0.75], [3.5, 0.55]]) for (let i = 0; i < 64; i++) {
    const a = (i / 64) * 6.283; if (i % 16 === 0) continue
    m.box(R * 0.105, h, 0.24, B[0] + Math.cos(a) * R, height(...B) - 0.05, B[1] + Math.sin(a) * R, { col: '#c0a090', ry: -a + Math.PI / 2 })
  }
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * 6.283, x = B[0] + Math.cos(a) * 4.4, z = B[1] + Math.sin(a) * 4.4
    m.box(0.8, 1.25, 0.8, x, height(...B) - 0.05, z, { col: '#c8a893', kind: K.arcade, cw: 0.8, ch: 1.25 }).dome(0.4, 0.55, x, height(...B) + 1.2, z, { seg: 14 })
  }
  for (let i = 0; i < 46; i++) { const a = r() * 6.28, d = 1.7 + r() * 1.3; m.box(0.4, 0.3 + r() * 0.4, 0.4, B[0] + Math.cos(a) * d, height(...B) - 0.05, B[1] + Math.sin(a) * d, { col: S[(r() * 4) | 0], kind: K.windows, cw: 0.25, ch: 0.35, ry: a }) }
  m.box(2, 1.3, 2, B[0], height(...B) - 0.05, B[1], { col: '#c8a893', kind: K.arcade, cw: 0.65, ch: 1.3 }).dome(0.95, 1.5, B[0], height(...B) + 1.25, B[1], { seg: 28, col: '#1f7a72' })
  for (const [x, z] of [[-1.3, -1.3], [1.3, -1.3], [-1.3, 1.3], [1.3, 1.3]]) m.minaret(3.4, 0.17, B[0] + x, B[1] + z, { y: height(...B) - 0.05 })
  // Dubai: wind towers, one needle of light, and the creek full of dhows
  houses(D, 150, 8, 1.6)
  for (let i = 0; i < 16; i++) { const a = r() * 6.28, d = 1.5 + r() * 4.4, x = D[0] + Math.cos(a) * d, z = D[1] + Math.sin(a) * d; if (gulf(x, z) > 1.6) m.box(0.5, 1.7 + r() * 0.8, 0.5, x, 0, z, { col: '#c4a694', kind: K.arcade, cw: 0.25, ch: 1.1 }) }
  const y0 = height(...D) - 0.1
  for (let i = 0; i < 7; i++) m.tube(0.85 - i * 0.115, 0.85 - i * 0.12, 1.55, D[0], y0 + i * 1.45, D[1], { col: '#8fa3b5', kind: K.windows, seg: 9, cw: 0.3, ch: 0.4 })
  m.tube(0.09, 0.01, 2.4, D[0], y0 + 10.1, D[1], { col: '#e0a94c', kind: K.gold, seg: 6 })
  return m.build()
}
// Shrink an already merged piece so it can be set into the map as one part
function tidy(g, s, x, y, z) {
  g = g.clone(); g.deleteAttribute('col'); g.deleteAttribute('meta')
  g.applyMatrix4(place(x, y, z, 0.6, s)); return g
}

function dhows(m = new Mason(9)) {
  for (let i = 0; i < 9; i++) {
    const [x, z] = [[62, 58], [70, 52], [76, 60], [55, 50], [48, 44], [84, 63], [66, 66], [40, 35], [90, 60]][i], ry = i * 1.7
    const hull = new THREE.SphereGeometry(1, 12, 6, 0, 6.283, Math.PI / 2, Math.PI / 2); hull.scale(1.25, 0.4, 0.36)
    m.add(hull, { col: '#5b3d34', at: place(x, -0.55, z, ry) })
    const sail = new THREE.BufferGeometry()
    sail.setAttribute('position', new THREE.Float32BufferAttribute([-0.75, 0.15, 0, 0.85, 0.5, 0.1, 0.2, 2.3, 0.05], 3)); sail.computeVertexNormals()
    m.add(sail, { col: '#d8c0a6', at: place(x, -0.55, z, ry) })
    m.tube(0.03, 0.02, 1.7, x, -0.5, z, { col: '#5b3d34', seg: 5 })
  }
  return m.build()
}

export class Flight {
  palette = ['flight']
  lampR = 15; lampDist = 13; lampY = 0.4; lampPow = 0.9
  moon = new THREE.Vector3(-0.62, 0.5, -0.35).normalize()
  constructor(q) {
    this.group = new THREE.Group()
    const landMat = new THREE.ShaderMaterial({
      uniforms: shared(),
      vertexShader: 'attribute float river;varying float vR;varying vec3 vW,vN;void main(){vR=river;vec4 w=modelMatrix*vec4(position,1.);vW=w.xyz;vN=normal;gl_Position=projectionMatrix*viewMatrix*w;}',
      fragmentShader: /* glsl */ `${COMMON}varying float vR;varying vec3 vW,vN;
        void main(){vec3 N=normalize(vN),V=normalize(cameraPosition-vW);vec2 p=vW.xz;
          float rp=sin(p.y*3.2+p.x*1.6+vnoise(p*.5)*9.);float fd=exp(-length(cameraPosition-vW)*.03);
          N=normalize(N+vec3(.10,0.,.16)*rp*fd);
          vec3 alb=mix(vec3(.36,.22,.16),vec3(.20,.17,.30),smoothstep(1.5,9.,vW.y))*(.75+.5*vnoise(p*.4));
          float green=smoothstep(3.4,.8,vR)*(1.-smoothstep(2.,4.,vW.y));alb=mix(alb,vec3(.05,.14,.10)*(.6+.8*vnoise(p*3.)),green*.85);
          vec3 lit=mix(uSkyLow*.15,uSkyMid*.6+uSkyTop,N.y)*.8+uMoonCol*pow(max(dot(N,uMoonDir),0.),1.4)*.8+lampLight(vW,N);
          vec3 c=alb*lit;
          gl_FragColor=vec4(aerial(c,vW,1.),1.);}`,
    })
    const n = q.low ? 120 : 210
    const g = terrain(300, 290, n, n, () => 0); g.translate(24, 0, 10)
    const p = g.attributes.position, rv = new Float32Array(p.count)
    for (let i = 0; i < p.count; i++) { const x = p.getX(i), z = p.getZ(i); rv[i] = riverDist(x, z); p.setY(i, height(x, z) * smoothstep(rv[i], 1.3, 4.2)) }
    g.setAttribute('river', new THREE.BufferAttribute(rv, 1)); g.computeVertexNormals()
    this.group.add(new THREE.Mesh(g, landMat))

    const sea = new THREE.Mesh(new THREE.PlaneGeometry(300, 290), new THREE.ShaderMaterial({
      uniforms: shared(), vertexShader: 'varying vec3 vW;void main(){vec4 w=modelMatrix*vec4(position,1.);vW=w.xyz;gl_Position=projectionMatrix*viewMatrix*w;}',
      fragmentShader: `${COMMON}varying vec3 vW;void main(){vec2 p=vW.xz;vec3 V=normalize(cameraPosition-vW);
        vec3 N=normalize(vec3((vnoise(p*1.3+uTime*.3)-.5)*.22+(vnoise(p*6.-uTime*.6)-.5)*.2,1.,(vnoise(p*5.2-uTime*.55+7.)-.5)*.3));vec3 R=reflect(-V,N);
        vec3 c=skyCol(R)*.55+vec3(.002,.012,.03)+uMoonCol*pow(max(dot(R,uMoonDir),0.),70.)*.55+lampLight(vW,N)*.08;gl_FragColor=vec4(aerial(c,vW,1.),1.);}`,
    }))
    sea.rotation.x = -Math.PI / 2; sea.position.set(24, -0.62, 10); this.group.add(sea)
    // the two rivers, laid as ribbons of moonlight
    for (const [k, pts] of rivers.entries()) {
      const pos = [], u = [], ix = []
      pts.forEach((c, i) => {
        const a = pts[Math.max(0, i - 1)], b = pts[Math.min(pts.length - 1, i + 1)], l = Math.hypot(b.x - a.x, b.z - a.z)
        const w = (k ? 0.34 : 0.42) + 0.12 * vnoise(i * 0.7, k * 5), nx = -(b.z - a.z) / l, nz = (b.x - a.x) / l
        pos.push(c.x + nx * w, 0.07, c.z + nz * w, c.x - nx * w, 0.07, c.z - nz * w); u.push(0, i, 1, i)
        if (i) ix.push(i * 2 - 2, i * 2 - 1, i * 2, i * 2 - 1, i * 2 + 1, i * 2)
      })
      const rg = new THREE.BufferGeometry()
      rg.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); rg.setAttribute('uv', new THREE.Float32BufferAttribute(u, 2)); rg.setIndex(ix)
      this.group.add(new THREE.Mesh(rg, new THREE.ShaderMaterial({
        uniforms: shared(), side: THREE.DoubleSide, transparent: true,
        vertexShader: 'varying vec2 v;varying vec3 vW;void main(){v=uv;vW=(modelMatrix*vec4(position,1.)).xyz;gl_Position=projectionMatrix*viewMatrix*vec4(vW,1.);}',
        fragmentShader: `${COMMON}varying vec2 v;varying vec3 vW;void main(){float f=vnoise(vec2(v.x*5.,v.y*6.-uTime*1.4))*.5+vnoise(vec2(v.x*11.,v.y*15.-uTime*2.6))*.5;
          vec3 c=mix(vec3(.02,.09,.17),uMoonCol*.8,smoothstep(.5,.95,f))*.75+uMoonCol*.05+lampLight(vW,vec3(0.,1.,0.))*.15;
          float e=smoothstep(0.,.16,v.x)*smoothstep(1.,.84,v.x);gl_FragColor=vec4(aerial(c,vW,1.),e);}`,
      })))
    }
    const mat = stone({ wakeSpan: 1e4, warm: 0.2 })
    this.group.add(new THREE.Mesh(towns(), mat), new THREE.Mesh(dhows(), mat))

    const P = PLACES, V = (x, y, z) => new THREE.Vector3(x, y, z)
    // the caravan's line: Mosul, Dubai, Baghdad, and home past Samarra
    this.path = new THREE.CatmullRomCurve3([
      V(P.mosul[0] - 27, 8.5, P.mosul[1] - 9), V(P.mosul[0] - 13, 6.2, P.mosul[1] + 3), V(P.mosul[0] - 5, 5.4, P.mosul[1] + 9), V(-6, 9, -12), V(26, 12, 14), V(56, 9, 40),
      V(P.dubai[0] - 14, 6.6, P.dubai[1] - 9), V(P.dubai[0] - 4, 6, P.dubai[1] - 11), V(P.dubai[0] + 3, 9, P.dubai[1] - 22), V(48, 13, 30), V(18, 9, 8),
      V(P.baghdad[0] + 13, 6, P.baghdad[1] + 7), V(P.baghdad[0] + 5, 5.4, P.baghdad[1] + 8), V(P.baghdad[0] - 8, 5.2, P.baghdad[1] + 2), V(P.samarra[0] - 6, 4.6, P.samarra[1] + 1),
      V(P.samarra[0] - 6, 4.8, P.samarra[1] - 9), V(P.mosul[0] + 9, 6.4, P.mosul[1] + 12), V(P.mosul[0] + 8, 9, P.mosul[1] + 2), V(P.mosul[0] + 10, 16, P.mosul[1] - 16),
    ], false, 'centripetal')
    // local progress → distance along the path, slowing down at every stop
    const sAt = (i) => { const c = this.path.points[i]; let best = 0, d = 1e9; for (let k = 0; k <= 800; k++) { const q = this.path.getPointAt(k / 800).distanceTo(c); if (q < d) { d = q; best = k / 800 } } return best }
    const [m1, du, ba, sa, m2] = [2, 7, 12, 14, 16].map(sAt)
    this.keys = [[0, 0], [0.09, m1 - 0.05], [0.2, m1 + 0.005], [0.33, du - 0.045], [0.45, du + 0.005], [0.57, ba - 0.03], [0.7, ba + 0.01], [0.775, sa], [0.85, m2 - 0.03], [0.94, m2 + 0.012], [1, 0.985]]
    this.stops = [{ p: 0.14, r: 0.12, k: 'mosul' }, { p: 0.39, r: 0.11, k: 'dubai' }, { p: 0.64, r: 0.1, k: 'baghdad' }, { p: 0.775, r: 0.05, k: 'samarra' }, { p: 0.89, r: 0.08, k: 'mosul' }]
    const tube = new THREE.TubeGeometry(this.path, 900, 0.016, 5)
    this.thread = new THREE.Mesh(tube, new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { ...shared('uTime'), uS: { value: 0 } },
      vertexShader: 'varying vec2 v;varying float vD;void main(){v=uv;vec4 m=modelViewMatrix*vec4(position,1.);vD=-m.z;gl_Position=projectionMatrix*m;}',
      fragmentShader: `uniform float uTime,uS;varying vec2 v;varying float vD;void main(){float b=step(v.x,uS-.006);float ahead=step(.6,fract(v.x*340.-uTime*.5))*.3*smoothstep(.12,.0,v.x-uS);
        float tail=exp(-(uS-v.x)*26.);gl_FragColor=vec4(vec3(1.,.52,.16)*(b*(.2+tail*1.2)+(1.-b)*ahead)*smoothstep(1.,5.,vD),1.);}`,
    }))
    this.group.add(this.thread)

    this.carpet = new Carpet(); this.group.add(this.carpet.group)
    const cl = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1), new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, uniforms: shared(),
      vertexShader: 'attribute float seed;varying vec2 v;varying float vS,vD;void main(){v=uv;vS=seed;vec4 c=modelMatrix*instanceMatrix*vec4(0.,0.,0.,1.);vec4 m=viewMatrix*c;m.xy+=(uv-.5)*vec2(length(instanceMatrix[0].xyz),length(instanceMatrix[1].xyz));vD=-m.z;gl_Position=projectionMatrix*m;}',
      fragmentShader: `${COMMON}varying vec2 v;varying float vS,vD;void main(){vec2 p=v-.5;float n=fbm(v*vec2(5.,2.4)+vS*20.+uTime*.02);float a=smoothstep(.36,.8,n+.32-length(p*vec2(1.7,2.1))*1.05);a*=smoothstep(2.,10.,vD)*.42;
        gl_FragColor=vec4(mix(uSkyMid*1.6,uMoonCol*.42,smoothstep(.2,.9,v.y+n*.4-.2)),a);}`,
    }), 26)
    const r = rng(4), o = new THREE.Object3D(), sd = new Float32Array(26)
    for (let i = 0; i < 26; i++) { const c = this.path.getPointAt(r()); o.position.set(c.x + (r() - 0.5) * 36, 1.6 + r() * 3.2, c.z + (r() - 0.5) * 36); o.scale.set(14 + r() * 16, 3.5 + r() * 3, 1); o.updateMatrix(); cl.setMatrixAt(i, o.matrix); sd[i] = r() }
    cl.geometry.setAttribute('seed', new THREE.InstancedBufferAttribute(sd, 1)); cl.frustumCulled = false
    this.group.add(cl)
    this.sparks = motes(q.low ? 60 : 160, [5, 3, 9], { size: 0.28, rise: 0.1, seed: 5 }); this.group.add(this.sparks)

    this.secrets = [{ x: P.samarra[0] + 1.4, y: height(...P.samarra) + 5.3, z: P.samarra[1] + 1.4, s: 0.9 }]
    this.labels = [
      { text: 'Mosul', x: P.mosul[0], y: 6, z: P.mosul[1], when: (p) => p < 0.24 || p > 0.8 },
      { text: 'Dubai', x: P.dubai[0], y: 13.2, z: P.dubai[1], when: (p) => p > 0.3 && p < 0.5 },
      { text: 'Baghdad', x: P.baghdad[0], y: 4.6, z: P.baghdad[1], when: (p) => p > 0.52 && p < 0.74 },
      { text: 'Samarra', x: P.samarra[0] + 1.4, y: 6.3, z: P.samarra[1] + 1.4, when: (p) => p > 0.71 && p < 0.84 },
    ]
    this.c = V(0, 0, 0); this.tan = V(0, 0, 0); this.tan2 = V(0, 0, 0); this.eye = V(0, 0, 0)
  }
  along(p) {
    const K = this.keys; let i = 0
    while (i < K.length - 2 && p > K[i + 1][0]) i++
    const [a, sa] = K[i], [b, sb] = K[i + 1], u = clamp((p - a) / (b - a), 0, 1)
    // monotone cubic keeps the motion from ever stopping dead or jumping
    const sl = (j) => { const l = K[Math.max(0, j - 1)], r = K[Math.min(K.length - 1, j + 1)], m = K[j]; const s0 = (m[1] - l[1]) / (m[0] - l[0] || 1), s1 = (r[1] - m[1]) / (r[0] - m[0] || 1); return !s0 || !s1 ? s0 || s1 : (2 * s0 * s1) / (s0 + s1) }
    const h = b - a, u2 = u * u, u3 = u2 * u
    return (2 * u3 - 3 * u2 + 1) * sa + (u3 - 2 * u2 + u) * h * sl(i) + (-2 * u3 + 3 * u2) * sb + (u3 - u2) * h * sl(i + 1)
  }
  camera(p, cam, portrait) {
    const s = clamp(this.along(p), 0, 0.985)
    this.s = s
    this.path.getPointAt(s, this.c); this.path.getTangentAt(s, this.tan); this.path.getTangentAt(Math.min(1, s + 0.02), this.tan2)
    const bend = this.tan.x * this.tan2.z - this.tan.z * this.tan2.x
    this.bank = lerp(this.bank ?? 0, clamp(bend * 2.2, -0.5, 0.5), 0.25)
    const back = portrait ? 5.6 : 4.4
    this.eye.copy(this.path.getPointAt(Math.max(0, s - 0.004))).addScaledVector(this.tan, -back); this.eye.y = this.c.y + 1.75
    cam.pos.copy(this.eye)
    cam.look.copy(this.c).addScaledVector(this.tan, 14); cam.look.y = this.c.y - 1.8
    let w = 0
    for (const k of this.stops) {
      const v = 1 - smoothstep(Math.abs(p - k.p), k.r * 0.35, k.r * 1.15)
      if (v > w) { w = v; this.stop = k }
    }
    if (w) {
      const [x, z] = PLACES[this.stop.k], y = this.stop.k === 'dubai' ? 4 : 1.6
      // hold the city on the right of the frame, leaving the left for words
      const dx = x - cam.pos.x, dz = z - cam.pos.z, off = portrait ? 0 : 0.30
      cam.look.lerp(this.tan2.set(x + dz * off, y - (portrait ? 3 : 0.6), z - dx * off), w * 0.86)
    }
    cam.roll = -this.bank * 0.5; cam.fov = 52; cam.sway = 0.6
  }
  update(p, time, dt, w) {
    const { ptrS } = w, g = this.carpet.group
    this.thread.material.uniforms.uS.value = this.s
    // the carpet answers the pointer: it drifts, banks and dips with the hand
    const f = this.tan3 ??= new THREE.Vector3(); f.copy(w.cam.look).sub(w.cam.pos); f.y = 0; f.normalize()
    const rx = -f.z, rz = f.x, side = (w.portrait ? 0 : 0.35) + ptrS.x * 0.9
    g.position.copy(w.cam.pos).addScaledVector(f, w.portrait ? 6.6 : 5.6); g.position.x += rx * side; g.position.z += rz * side
    g.position.y = w.cam.pos.y - (w.portrait ? 1.5 : 1.95) + ptrS.y * 0.5 + Math.sin(time * 1.1) * 0.08
    g.rotation.set(0, Math.atan2(-f.x, -f.z), 0); g.rotateX(ptrS.y * 0.22 - 0.02); g.rotateZ(-ptrS.x * 0.38 - this.bank)
    this.carpet.update(time)
    this.sparks.position.copy(g.position).addScaledVector(f, -1.5); this.sparks.position.y -= 1.2; this.sparks.rotation.y = g.rotation.y
    w.sky.moonAt.set(-0.62, 0.42, -0.75); w.sky.moonSize = 210
  }
}
