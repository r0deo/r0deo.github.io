import * as THREE from 'three'
import { COMMON } from './glsl.js'
import { shared } from './materials.js'
import { girih } from './metal.js'
import { Lanterns } from './lanterns.js'

// The carpet, woven pixel by pixel: every pixel is one knot.
function weave() {
  const W = 192, H = 288, c = document.createElement('canvas'); c.width = W; c.height = H
  const x = c.getContext('2d'), im = x.createImageData(W, H)
  const C = { night: [16, 20, 66], wine: [92, 20, 44], gold: [226, 164, 78], teal: [24, 112, 122], cream: [238, 214, 172], violet: [66, 34, 104] }
  const put = (i, k, s) => { for (let j = 0; j < 3; j++) im.data[i + j] = k[j] * s; im.data[i + 3] = 255 }
  for (let y = 0; y < H; y++) for (let X = 0; X < W; X++) {
    const e = Math.min(X, W - 1 - X, y, H - 1 - y), u = Math.abs(X - W / 2 + 0.5), v = Math.abs(y - H / 2 + 0.5)
    let k
    if (e < 3) k = C.gold
    else if (e < 7) k = (((X + y) >> 1) & 3) < 2 ? C.wine : C.cream
    else if (e < 9) k = C.night
    else if (e < 29) { // main border: stars in a running lattice
      const g = girih((X - 9) / 20 + 0.02, (y - 9) / 20 + 0.02)
      k = Math.abs(g) < 0.035 ? C.gold : g < 0 ? C.teal : C.wine
    } else if (e < 31) k = C.gold
    else if (e < 35) k = ((X + 2 * y) % 8) < 4 ? C.night : C.gold
    else if (e < 36) k = C.cream
    else {
      const lobe = 1 + 0.10 * Math.cos(Math.atan2(v * 0.7, u) * 8), m = Math.hypot(u / 48, v / 78) / lobe
      const corner = Math.hypot((W / 2 - 36 - u) / 40, (H / 2 - 36 - v) / 56)
      const g = girih(u / 26 + 0.5, v / 26 + 0.5)
      if (m < 1) k = m > 0.93 ? C.gold : m > 0.86 ? C.night : m < 0.34 ? (Math.abs(g) < 0.05 ? C.wine : m < 0.12 ? C.wine : C.gold) : Math.abs(g) < 0.04 ? C.gold : g < 0 ? C.teal : C.violet
      else if (corner < 1) k = corner > 0.9 ? C.gold : Math.abs(g) < 0.04 ? C.cream : g < 0 ? C.wine : C.teal
      else { // field of small flowers on wine red
        const a = (u + 6) % 14 - 7, b = (v + ((((u + 6) / 14) | 0) % 2) * 7) % 14 - 7, f = Math.hypot(a, b)
        k = f < 1.6 ? C.gold : f < 3.4 && Math.cos(Math.atan2(b, a) * 5) > 0 ? C.cream : C.wine
      }
    }
    put((y * W + X) * 4, k, 0.86 + 0.14 * (((X ^ y) & 1) ^ (y & 1)) + ((X * 7 + y * 13) % 11) * 0.008)
  }
  x.putImageData(im, 0, 0)
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8
  return t
}

export class Carpet {
  constructor() {
    this.group = new THREE.Group()
    const W = 1.75, L = 2.7, wave = /* glsl */ `
      float lift(vec2 p){float t=uTime*2.;float e=smoothstep(.2,1.35,length(p*vec2(1.,.62)));
        return sin(p.y*2.4+t)*.085*(.5+e)+sin(p.x*2.6-t*.8+p.y)*.05*(.4+e)+e*e*.10*sin(t*1.7+p.x*5.+p.y*3.)+pow(abs(p.y)/1.35,4.)*.16*(p.y<0.?1.:.4);}`
    const uni = { ...shared(), uT: { value: weave() } }
    const cloth = new THREE.Mesh(new THREE.PlaneGeometry(W, L, 30, 46), new THREE.ShaderMaterial({
      side: THREE.DoubleSide, uniforms: uni,
      vertexShader: `uniform float uTime;varying vec2 v;varying vec3 vW,vN;${wave}
        void main(){v=uv;vec2 p=vec2(position.x,-position.y);float h=lift(p),e=.03;vec3 n=normalize(vec3(h-lift(p+vec2(e,0.)),e,h-lift(p+vec2(0.,e))));
          vec4 w=modelMatrix*vec4(p.x,h,p.y,1.);vW=w.xyz;vN=normalize(mat3(modelMatrix)*n);gl_Position=projectionMatrix*viewMatrix*w;}`,
      fragmentShader: `${COMMON}uniform sampler2D uT;varying vec2 v;varying vec3 vW,vN;void main(){vec3 N=normalize(vN),V=normalize(cameraPosition-vW);
        vec3 a=texture2D(uT,v).rgb;bool under=dot(N,V)<0.;if(under){N=-N;a*=.4;}
        vec3 l=uSkyMid*1.1+uMoonCol*pow(max(dot(N,uMoonDir)*.8+.2,0.),1.6)*1.15+lampLight(vW,N)*.7+vec3(1.,.6,.28)*.55*exp(-dot(v-vec2(.5,.68),v-vec2(.5,.68))*9.);
        float sheen=pow(1.-abs(dot(N,V)),3.);gl_FragColor=vec4(a*l+uMoonCol*sheen*.05+a*vec3(1.,.7,.3)*sheen*.5,1.);}`,
    }))
    cloth.frustumCulled = false
    // fringe
    const n = 54, P = [], T = []
    for (const s of [-1, 1]) for (let i = 0; i < n; i++) { const X = (i / (n - 1) - 0.5) * W; P.push(X, 0, (s * L) / 2, X + Math.sin(i * 9) * 0.02, 0, (s * L) / 2 + s * 0.17); T.push(0, 1) }
    const fg = new THREE.BufferGeometry(); fg.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); fg.setAttribute('k', new THREE.Float32BufferAttribute(T, 1))
    const fringe = new THREE.LineSegments(fg, new THREE.ShaderMaterial({
      uniforms: uni, vertexShader: `uniform float uTime;attribute float k;${wave}void main(){vec3 p=position;p.y=lift(p.xz)-k*(.05+.03*sin(uTime*5.+p.x*9.));gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);}`,
      fragmentShader: 'void main(){gl_FragColor=vec4(.62,.46,.26,1.);}',
    }))
    fringe.frustumCulled = false
    this.lamp = new Lanterns([{ x: 0, y: 0.34, z: -0.5, s: 0.5 }], { halo: 5, sway: 0 })
    this.lamp.target[0] = 1; this.lamp.lit.array[0] = 1
    this.group.add(cloth, fringe, this.lamp.group)
  }
  update() {}
}
