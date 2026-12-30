import * as THREE from 'three'
import { COMMON, NOISE } from './glsl.js'
import { shared } from './materials.js'
import { U } from './uniforms.js'
import { rng } from './geometry.js'

export class Sky {
  constructor(starCount = 2600) {
    this.group = new THREE.Group()
    this.stars = { value: 1 }
    const dome = new THREE.Mesh(
      new THREE.SphereGeometry(900, 32, 20),
      new THREE.ShaderMaterial({
        side: THREE.BackSide, depthWrite: false,
        uniforms: { ...shared(), uStars: this.stars },
        vertexShader: 'varying vec3 vD;void main(){vD=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
        fragmentShader: /* glsl */ `${COMMON}uniform float uStars;varying vec3 vD;
          void main(){vec3 d=normalize(vD);vec3 c=skyCol(d);
            // the river of the sky
            vec3 ax=normalize(vec3(.55,.42,-.3));float b=dot(d,ax);
            float band=exp(-b*b*16.)*smoothstep(-.02,.35,d.y)*uStars;
            if(band>.01){vec2 q=vec2(atan(d.x,d.z)*3.,d.y*4.);float n=fbm(q*1.6+3.),n2=fbm(q*4.+n*2.);
              c+=(vec3(.055,.075,.17)*n+vec3(.09,.05,.12)*n2*n2)*(band-.01)*1.5;}
            // low cloud, lit from below
            if(d.y>0.&&d.y<.34){float cl=smoothstep(.5,.85,fbm(vec2(atan(d.x,d.z)*2.2+uTime*.004,d.y*15.)))*smoothstep(.0,.05,d.y)*smoothstep(.34,.1,d.y);
            c=mix(c,skyCol(vec3(d.x,.02,d.z))*1.12,cl*.38);}
            gl_FragColor=vec4(c,1.);}`,
      }),
    )
    dome.renderOrder = 10 // last of the solid things, so only the sky you can see is ever drawn
    dome.frustumCulled = false

    const r = rng(42), P = [], M = [], C = []
    const tints = ['#bcd4ff', '#ffffff', '#ffe2b8', '#ffd0a0', '#a8e0e8'].map((c) => new THREE.Color(c))
    for (let i = 0; i < starCount; i++) {
      const y = Math.pow(r(), 0.8) * 1.02 - 0.02, a = r() * Math.PI * 2, s = Math.sqrt(Math.max(0, 1 - y * y))
      P.push(Math.cos(a) * s * 860, y * 860, Math.sin(a) * s * 860)
      M.push(Math.pow(r(), 14), r(), r())
      const c = tints[(r() * 5) | 0]; C.push(c.r, c.g, c.b)
    }
    const g = new THREE.BufferGeometry()
    g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3))
    g.setAttribute('mag', new THREE.Float32BufferAttribute(M, 3))
    g.setAttribute('tint', new THREE.Float32BufferAttribute(C, 3))
    const stars = new THREE.Points(g, new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
      uniforms: { ...shared('uTime', 'uPtr', 'uAspect', 'uPx'), uStars: this.stars },
      vertexShader: /* glsl */ `attribute vec3 mag,tint;uniform float uTime,uAspect,uPx,uStars;uniform vec2 uPtr;varying vec3 vC;varying float vS;
        void main(){gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
          vec2 d=(gl_Position.xy/gl_Position.w-uPtr)*vec2(uAspect,1.);float near=exp(-dot(d,d)*7.);
          // stars lean toward the visitor's light
          gl_Position.xy-=d/vec2(uAspect,1.)*near*.16*gl_Position.w;
          float tw=.7+.3*sin(uTime*(1.+mag.y*3.)+mag.z*50.);
          float h=smoothstep(-.02,.16,position.y/860.);
          vS=mag.x;vC=tint*(.16+mag.y*.3+mag.x*1.9+near*.6)*tw*h*uStars;
          gl_PointSize=uPx*(1.6+mag.y*.8+mag.x*6.+near*1.6);}`,
      fragmentShader: `varying vec3 vC;varying float vS;void main(){vec2 p=gl_PointCoord-.5;float d=length(p)*2.;
        float core=pow(max(1.-d,0.),2.5);float ray=max(0.,1.-abs(p.x*p.y)*260.)*max(1.-d,0.)*smoothstep(.25,.8,vS);
        gl_FragColor=vec4(vC*(core*1.4+ray*.7),1.);}`,
    }))
    stars.renderOrder = -9
    stars.frustumCulled = false

    this.moon = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor,
      uniforms: { ...shared('uTime', 'uMoonCol'), uPhase: { value: 0.55 }, uA: { value: 1 } },
      vertexShader: 'varying vec2 v;void main(){v=(uv-.5)*2.;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
      fragmentShader: /* glsl */ `${NOISE}varying vec2 v;uniform vec3 uMoonCol;uniform float uPhase,uA;
        void main(){vec2 p=v*3.6;float r=length(p);
          float disc=1.-smoothstep(.985,1.,r);
          float z=sqrt(max(1.-r*r,0.));vec3 n=vec3(p,z);
          vec3 L=normalize(vec3(-.75,.35,uPhase));
          float lit=smoothstep(-.06,.5,dot(n,L));
          vec2 q=p/(1.+z*.7);
          float sea=smoothstep(.42,.72,fbm(q*2.3+4.));float cr=vnoise(q*13.)*.5+vnoise(q*27.)*.3;
          vec3 s=mix(vec3(1.,.93,.78),vec3(.50,.56,.66),sea*.75)*(.82+cr*.28);
          vec3 c=s*(lit*.98+.03)*disc;
          float h=exp(-max(r-1.,0.)*3.4)*.20+exp(-max(r-1.,0.)*1.1)*.10;
          h*=(1.-disc)*smoothstep(3.6,1.6,r)*(.55+.45*smoothstep(-1.,1.,dot(normalize(p+1e-4),normalize(L.xy))));
          c+=mix(uMoonCol,vec3(1.,.9,.7),.35)*h;
          gl_FragColor=vec4(c*uA,disc*uA);}`,
    }))
    this.moon.renderOrder = -8
    this.moonAt = new THREE.Vector3(-0.3, 0.3, -1)
    this.moonSize = 260
    this.group.add(dome, stars, this.moon)
  }
  update(camera) {
    this.group.position.copy(camera.position)
    this.moon.position.copy(this.moonAt).normalize().multiplyScalar(820)
    this.moon.quaternion.copy(camera.quaternion)
    this.moon.scale.setScalar(this.moonSize)
  }
}
