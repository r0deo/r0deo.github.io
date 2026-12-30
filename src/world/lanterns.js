import * as THREE from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { COMMON } from './glsl.js'
import { shared } from './materials.js'

// A six-sided pierced brass lantern, about one unit tall, hanging from its ring.
function lanternGeometry() {
  const part = (g, glass, y) => {
    g = g.index ? g.toNonIndexed() : g
    g.translate(0, y, 0); g.computeVertexNormals()
    g.setAttribute('glass', new THREE.BufferAttribute(new Float32Array(g.attributes.position.count).fill(glass), 1))
    return g
  }
  const V = (x, y) => new THREE.Vector2(x, y)
  const cap = new THREE.LatheGeometry([V(0.02, 0.3), V(0.05, 0.26), V(0.07, 0.2), V(0.18, 0.12), V(0.3, 0.02), V(0.33, 0), V(0.27, -0.03)], 6)
  const base = new THREE.LatheGeometry([V(0.2, 0.05), V(0.23, 0.02), V(0.2, -0.04), V(0.1, -0.1), V(0.03, -0.17), V(0.045, -0.2), V(0, -0.25)], 6)
  return mergeGeometries([
    part(new THREE.CylinderGeometry(0.27, 0.2, 0.44, 6, 1, true), 1, 0),
    part(cap, 0, 0.22), part(base, 0, -0.23),
    part(new THREE.TorusGeometry(0.05, 0.012, 5, 12), 0, 0.56),
  ])
}
let geo, quad

// Many lanterns, two draw calls. `lit` (0..1) per lantern is animated on the CPU.
export class Lanterns {
  constructor(list, { halo = 5, color = '#ffa850', paper = false, sway = 0.05 } = {}) {
    geo ??= lanternGeometry(); quad ??= new THREE.PlaneGeometry(1, 1)
    const n = list.length
    this.n = n; this.list = list
    this.group = new THREE.Group()
    this.lit = new THREE.InstancedBufferAttribute(new Float32Array(n), 1).setUsage(THREE.DynamicDrawUsage)
    this.target = new Float32Array(n)
    const seed = new THREE.InstancedBufferAttribute(new Float32Array(n).map((_, i) => (i * 0.618) % 1), 1)
    const uni = { ...shared(), uC: { value: new THREE.Color(color) }, uHalo: { value: halo }, uSway: { value: sway }, uRise: { value: 0 } }
    const sw = /* glsl */ `attribute float lit,seed;uniform float uSway,uRise;varying float vL,vS;
      vec3 drift(vec3 c){float s=seed*6.28;c.x+=sin(uTime*(.5+seed*.4)+s)*uSway;c.z+=cos(uTime*(.42+seed*.3)+s*2.)*uSway;return c;}`
    this.mesh = new THREE.InstancedMesh(geo.clone(), new THREE.ShaderMaterial({
      uniforms: uni, side: THREE.DoubleSide,
      vertexShader: /* glsl */ `uniform float uTime;${sw}attribute float glass;varying float vG;varying vec3 vN,vW,vP;
        void main(){vL=lit;vS=seed;vG=glass;vP=position;vec4 w=modelMatrix*instanceMatrix*vec4(position,1.);w.xyz=drift(w.xyz);
          vW=w.xyz;vN=normalize(mat3(instanceMatrix)*normal);gl_Position=projectionMatrix*viewMatrix*w;}`,
      fragmentShader: /* glsl */ `${COMMON}varying float vL,vS,vG;varying vec3 vN,vW,vP;uniform vec3 uC;
        void main(){vec3 N=normalize(vN);if(!gl_FrontFacing)N=-N;vec3 V=normalize(cameraPosition-vW);vec3 c;
          float fl=.86+.14*sin(uTime*9.+vS*70.)*sin(uTime*5.3+vS*31.);
          vec3 brass=vec3(.62,.40,.16);
          vec3 lit=uMoonCol*pow(max(dot(N,uMoonDir),0.),2.)*.7+lampLight(vW,N)+uSkyMid*.6;
          float sp=pow(max(dot(reflect(-V,N),uMoonDir),0.),14.);
          c=brass*lit+uMoonCol*sp*.35+brass*uC*vL*.5*smoothstep(.5,.0,abs(vP.y));
          if(vG>.5){float a=atan(vP.x,vP.z)/(PI/3.);
            float edge=smoothstep(.40,.46,abs(fract(a)-.5));
            float g=strap(vec2(a*1.,vP.y*2.4),.05);
            float core=exp(-dot(vP.y+.05,vP.y+.05)*14.);
            vec3 glow=mix(uC,vec3(1.,.86,.55),core)*(.35+1.35*core)*vL*fl;
            vec3 ember=uC*.10*(.6+.4*sin(uTime*1.7+vS*20.));
            c=mix(glow+ember+vec3(.015,.03,.05),c,max(edge,g*.85));}
          gl_FragColor=vec4(aerial(c,vW,.8),1.);}`,
    }), n)
    this.mesh.geometry.setAttribute('lit', this.lit); this.mesh.geometry.setAttribute('seed', seed)
    const hg = quad.clone(); hg.setAttribute('lit', this.lit); hg.setAttribute('seed', seed)
    this.halo = new THREE.InstancedMesh(hg, new THREE.ShaderMaterial({
      uniforms: uni, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
      vertexShader: /* glsl */ `uniform float uTime,uHalo;${sw}varying vec2 v;varying float vF;
        void main(){v=uv-.5;vL=lit;vS=seed;vec4 w=modelMatrix*instanceMatrix*vec4(0.,0.,0.,1.);w.xyz=drift(w.xyz);
          float s=length(instanceMatrix[0].xyz);vec4 mv=viewMatrix*w;vF=exp(-length(mv.xyz)*.0035);
          mv.xy+=v*uHalo*s*(.35+.65*lit);mv.z+=.35*s;gl_Position=projectionMatrix*mv;}`,
      fragmentShader: /* glsl */ `uniform vec3 uC;uniform float uTime;varying vec2 v;varying float vL,vS,vF;
        void main(){float d=length(v)*2.;float fl=.9+.1*sin(uTime*8.+vS*60.);
          float a=pow(max(1.-d,0.),2.6)*.34+pow(max(1.-d*2.6,0.),2.)*.34;
          gl_FragColor=vec4(uC*a*(vL*fl+.05)*vF,1.);}`,
    }), n)
    this.place()
    this.mesh.frustumCulled = this.halo.frustumCulled = false
    this.group.add(this.mesh, this.halo)
    this.uni = uni
  }
  // Hang every lantern where the list says it is
  place() {
    const o = new THREE.Object3D()
    this.list.forEach((l, i) => {
      o.position.set(l.x, l.y, l.z); o.rotation.y = i * 1.3; o.scale.setScalar(l.s || 1); o.updateMatrix()
      this.mesh.setMatrixAt(i, o.matrix); this.halo.setMatrixAt(i, o.matrix)
    })
    this.mesh.instanceMatrix.needsUpdate = this.halo.instanceMatrix.needsUpdate = true
  }
  // Ease every lantern toward its target brightness
  update(dt) {
    let moved = false
    for (let i = 0; i < this.n; i++) {
      const v = this.lit.array[i], d = this.target[i] - v
      if (Math.abs(d) > 0.002) { this.lit.array[i] = v + d * (1 - Math.exp(-dt * (d > 0 ? 3.5 : 1.4))); moved = true }
    }
    if (moved) this.lit.needsUpdate = true
  }
}
