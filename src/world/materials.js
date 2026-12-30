import * as THREE from 'three'
import { COMMON } from './glsl.js'
import { U } from './uniforms.js'

const shared = (...k) => Object.fromEntries((k.length ? k : Object.keys(U)).map((n) => [n, U[n]]))

// Stone, tile, brick and brass for architecture. Surface type comes from the KIND attribute.
export function stone({ leaf = false, lamps = 0, gobo = false, wakeCenter = [0, 0, -20], wakeSpan = 130, interior = false, warm = 0.62, strap = 1 } = {}) {
  return new THREE.ShaderMaterial({
    defines: { LAMPS: lamps, ...(gobo && { GOBO: 1 }), ...(interior && { INTERIOR: 1 }), ...(leaf && { LEAF: 1 }) },
    uniforms: {
      ...shared(),
      uLamps: { value: Array.from({ length: Math.max(1, lamps) }, () => new THREE.Vector4()) },
      uWakeC: { value: new THREE.Vector3(...wakeCenter) },
      uWakeS: { value: wakeSpan }, uWarmK: { value: warm }, uStrap: { value: strap },
    },
    side: THREE.DoubleSide,
    vertexShader: /* glsl */ `
      invariant gl_Position;attribute vec3 col;attribute vec2 cell,meta;
      varying vec3 vW,vN,vC;varying vec2 vCell;flat varying vec2 vMeta;
      void main(){vC=col;vCell=cell;vMeta=meta;vec4 w=modelMatrix*vec4(position,1.);vW=w.xyz;
        vN=normalize(mat3(modelMatrix)*normal);gl_Position=projectionMatrix*viewMatrix*w;}`,
    fragmentShader: /* glsl */ `
      ${COMMON}
      varying vec3 vW,vN,vC;varying vec2 vCell;flat varying vec2 vMeta;
      uniform vec4 uLamps[${Math.max(1, lamps)}];uniform vec3 uWakeC;uniform float uWakeS,uWarmK,uStrap;
      #ifdef GOBO
      ${GOBO}
      #endif
      void main(){
        vec3 N=normalize(vN);if(!gl_FrontFacing)N=-N;
        vec3 V=normalize(cameraPosition-vW);
        int k=int(vMeta.x+.5);float seed=vMeta.y;
        vec3 alb=vC;vec3 emi=vec3(0.);float spec=.0,ao=1.;
        float grime=fbm(vW.xz*.35+vW.y*vec2(.21,.43)+seed*9.);
        alb*=.72+.5*grime;
        float dist=distance(vW.xz,uWakeC.xz)/uWakeS;
        float wakeHere=smoothstep(0.,.12,uWake*1.35-dist);
        float px=length(fwidth(vCell));

        if(k==1&&vCell.x>-1.){            // rows of lamplit windows
          vec2 id=floor(vCell),f=fract(vCell)-vec2(.5,.16);
          float h=hash21(id+seed*57.),a=archSdf(f*vec2(1.,1.36),.17,.42);
          float open=1.-smoothstep(-.02,.03+px*.6,a);
          float frame=1.-smoothstep(.0,.05+px,abs(a-.07));
          float on=step(h,.62)*smoothstep(h*.5,h*.5+.2,uWake*1.6-dist*1.1);
          on=max(on,step(h,.05));
          float flick=.88+.12*sin(uTime*(2.+h*5.)+h*60.);
          vec3 warm=mix(vec3(1.,.42,.12),vec3(1.,.74,.36),hash11(h*91.));
          float lattice=.55+.45*step(.12,abs(fract(f.x*9.)-.5))*step(.12,abs(fract(f.y*7.)-.5));
          alb=mix(alb,vec3(.012,.012,.03),open);
          alb*=1.+frame*.35;
          emi+=open*on*flick*warm*mix(lattice,.8,clamp(px*4.,0.,1.))*(.75+h*.8);
          emi+=(1.-open)*on*warm*.10*exp(-max(a,0.)*7.);
        }else if(k==5&&vCell.x>-1.){      // tall arcades
          vec2 id=floor(vCell),f=fract(vCell)-vec2(.5,.03);
          float a=archSdf(f*vec2(1.,1.5),.33,.72);
          float open=1.-smoothstep(-.01,.02+px*.5,a);
          float in2=1.-smoothstep(-.01,.03,archSdf(f*vec2(1.,1.5)-vec2(0.,.05),.2,.5));
          float h=hash21(id+seed*13.);
          float strapw=strap(vCell*vec2(3.,3.),.035)*(1.-open)*smoothstep(.0,.06,a-.05);
          alb=mix(alb,vec3(.02,.018,.045),open*.92);
          alb=mix(alb,vec3(.16,.42,.46),strapw*.8);
          emi+=open*wakeHere*vec3(1.,.5,.17)*(.16+.62*in2)*(.6+.6*h)*exp(-f.y*1.5);
        }else if(k==2){                    // glazed domes
          float rib=abs(fract(vCell.x)-.5)*2.;
          float tile=strap(vCell*vec2(1.,1.),.05);
          alb=mix(alb*(.55+.6*rib),vec3(.62,.46,.2),tile*.55);
          spec=.8;
        }else if(k==3){                    // brass and gilding
          spec=2.6;alb*=.55;
        }else if(k==4){                    // carved girih panels
          float g=strap(vCell*.5,.024),fz=clamp(px*.8,0.,1.);
          alb=mix(mosaic(vCell*.5),vec3(.06,.12,.24),fz)*1.5;
          alb=mix(alb,vec3(.62,.33,.10)*uStrap,g);spec=.3;
          vec3 L=uLamp-vW;float near=pow(clamp(1.-length(L)/(uLampR*.9),0.,1.),2.);
          emi+=g*vec3(1.,.48,.13)*uStrap*(near*.6*uLampPow+wakeHere*(.05+.42*exp(-vW.y*.16)));
          alb+=mosaic(vCell*.5)*wakeHere*.8*exp(-vW.y*.1);
        }else if(k==6){                    // hazarbaf: patterned brick
          vec2 b=vCell*vec2(1.,.5);float band=step(.5,fract(b.y*.5));
          float dia=abs(fract(b.x+b.y*2.)-.5)+abs(fract(b.x-b.y*2.)-.5);
          float key=mix(step(.5,fract(b.x*2.+floor(b.y*8.)*.5)),smoothstep(.45,.55,dia),band);
          alb*=.66+.5*mix(key,.5,clamp(px*1.5,0.,1.));
          ao*=.8+.2*smoothstep(0.,.08,abs(fract(vCell.y*.25)-.5));
        }else if(k==7){alb=vec3(.004,.004,.01);}
        #ifdef LEAF
        else if(k==8){float sd=abs(vCell.x);if(sd>.12&&fract(vCell.y*26.+sd*2.6)>.55-sd*.1)discard;alb*=.5+.8*vCell.y;}
        #endif
        #ifdef INTERIOR
        else if(k==0){float c=min(abs(fract(vW.y*.8)-.5),abs(fract((vW.x+vW.z)*.42+floor(vW.y*.8+.5)*.5)-.5));alb*=.8+.2*smoothstep(.0,.05,c);}
        #endif

        float ndl=dot(N,uMoonDir);
        vec3 amb=mix(uSkyLow*.16,uSkyMid*.62+uSkyTop,N.y*.5+.5)+vec3(.004,.006,.014);
        ao*=.55+.45*smoothstep(0.,5.,vW.y);
        #ifdef INTERIOR
        amb*=.55;
        vec3 lit=amb;
        #else
        vec3 lit=amb+uMoonCol*pow(clamp(ndl*.85+.15,0.,1.),2.)*.5;
        lit+=vec3(1.,.46,.16)*uWake*wakeHere*exp(-max(vW.y,0.)*.13)*uWarmK*(.6+.4*max(-N.y,0.)+.3*abs(N.z));
        #endif
        #ifdef GOBO
        lit+=uMoonCol*gobo(vW,N)*2.4;
        #endif
        #if LAMPS>0
        for(int i=0;i<LAMPS;i++){
          vec3 l=uLamps[i].xyz-vW;float d2=dot(l,l);
          lit+=vec3(1.,.55,.22)*uLamps[i].w*(.2+.8*max(dot(N,l)/sqrt(d2),0.))/(1.+d2*.12);
        }
        #endif
        lit+=lampLight(vW,N);
        vec3 c=alb*lit*ao+emi;
        if(spec>0.){
          vec3 H=normalize(uMoonDir+V);float s=pow(max(dot(N,H),0.),36.);
          vec3 R=reflect(-V,N);
          c+=vC*spec*(s*uMoonCol*1.6+skyCol(R)*.35+max(-R.y,0.)*vec3(.9,.4,.12)*uWake*.18);
          c+=vC*spec*lampLight(vW,N)*.4;
        }
        float rim=pow(1.-max(dot(N,V),0.),3.)*clamp(ndl+.45,0.,1.);
        c+=uMoonCol*rim*.13*alb*3.;
        gl_FragColor=vec4(aerial(c,vW,1.),1.);
      }`,
  })
}

// Moonlight falling through a row of lattice windows: trace from the surface back to the wall.
const GOBO = /* glsl */ `
uniform vec4 uGobo; // wall x, bay length, first bay z, bay count
float windowMask(vec2 p){
  float a=archSdf(p-vec2(0.,1.6),1.35,3.1);
  float g=girih(p*.62);
  return (1.-smoothstep(-.06,.02,a))*smoothstep(.03,.075,g);
}
float gobo(vec3 w,vec3 N){
  float t=(uGobo.x-w.x)/uMoonDir.x;
  if(t<0.02) return 0.;
  vec3 h=w+uMoonDir*t;
  float z=(uGobo.z-h.z)/uGobo.y,id=floor(z);
  if(id<0.||id>=uGobo.w) return 0.;
  return windowMask(vec2((fract(z)-.5)*uGobo.y,h.y))*max(dot(N,uMoonDir),0.);
}`

export function sand({ sparkle = 1, scale = 1, warmPos = [0, 0, -20], warmR = 90 } = {}) {
  return new THREE.ShaderMaterial({
    uniforms: {
      ...shared(), uSparkle: { value: sparkle }, uScale: { value: scale },
      uWarmP: { value: new THREE.Vector3(...warmPos) }, uWarmR: { value: warmR }, uAlb: { value: new THREE.Color('#8d6f72') },
    },
    vertexShader: /* glsl */ `varying vec3 vW,vN;
      void main(){vec4 w=modelMatrix*vec4(position,1.);vW=w.xyz;vN=normalize(mat3(modelMatrix)*normal);gl_Position=projectionMatrix*viewMatrix*w;}`,
    fragmentShader: /* glsl */ `
      ${COMMON}
      uniform float uSparkle,uScale,uWarmR;uniform vec3 uWarmP,uAlb;varying vec3 vW,vN;
      void main(){
        vec3 N=normalize(vN),V=normalize(cameraPosition-vW);
        float D=length(cameraPosition-vW);
        vec2 p=vW.xz*uScale;
        float fade=exp(-D*.018);
        float rp=sin(p.y*5.+vnoise(p*.35)*9.+p.x*1.2)*.5+.5;
        N=normalize(N+vec3(.06,0.,.30)*(rp-.5)*fade+vec3(vnoise(p*3.)-.5,0.,vnoise(p*3.+7.)-.5)*.18*fade);
        float ndl=dot(N,uMoonDir);
        vec3 lit=mix(uSkyLow*.2,uSkyMid*.55+uSkyTop,N.y)*.7+uMoonCol*pow(clamp(ndl,0.,1.),1.8)*.5;
        float w=clamp(1.-length(vW.xz-uWarmP.xz)/uWarmR,0.,1.);
        lit+=vec3(1.,.44,.15)*w*w*uWake*.5*(.5+.5*max(dot(N,normalize(uWarmP+vec3(0.,14.,0.)-vW)),0.));
        lit+=lampLight(vW,N);
        vec3 c=uAlb*(.8+.35*vnoise(p*.12))*lit;
        vec2 g=floor(vW.xz*26.);float h=hash21(g);
        float tw=pow(max(sin(h*400.+dot(V.xz,vec2(37.,71.))*3.+uTime*.6),0.),24.);
        c+=(uMoonCol*max(ndl,0.)*.9+lampLight(vW,N)*2.)*step(.985,h)*tw*uSparkle*exp(-D*.045);
        gl_FragColor=vec4(aerial(c,vW,1.),1.);
      }`,
  })
}

// Soft additive billboards: halos, motes, embers
export function motes(count, box, { size = 1, color = '#ffc070', rise = 0.25, seed = 3, opacity = 0.7 } = {}) {
  const pos = new Float32Array(count * 3), rnd = new Float32Array(count * 3)
  let s = seed * 9301
  const r = () => ((s = (s * 9301 + 49297) % 233280) / 233280)
  for (let i = 0; i < count; i++) {
    pos.set([(r() - 0.5) * box[0], r() * box[1], (r() - 0.5) * box[2]], i * 3)
    rnd.set([r(), r(), r()], i * 3)
  }
  const g = new THREE.BufferGeometry()
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3))
  g.setAttribute('rnd', new THREE.BufferAttribute(rnd, 3))
  const m = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    uniforms: { ...shared('uTime', 'uPtr', 'uAspect', 'uPx'), uH: { value: box[1] }, uSize: { value: size }, uRise: { value: rise }, uC: { value: new THREE.Color(color) }, uO: { value: opacity } },
    vertexShader: /* glsl */ `attribute vec3 rnd;uniform float uTime,uH,uSize,uRise,uAspect,uPx;uniform vec2 uPtr;varying float vA;
      void main(){vec3 p=position;float t=uTime*uRise;
        p.y=mod(p.y+t*(.4+rnd.x),uH);
        p.x+=sin(uTime*.3*(.5+rnd.y)+rnd.z*6.28)*.8;p.z+=cos(uTime*.24*(.5+rnd.x)+rnd.y*6.28)*.8;
        vec4 mv=modelViewMatrix*vec4(p,1.);gl_Position=projectionMatrix*mv;
        vec2 n=gl_Position.xy/gl_Position.w,d=(n-uPtr)*vec2(uAspect,1.);float near=exp(-dot(d,d)*9.);
        gl_Position.xy+=normalize(d+1e-4)*near*.07*gl_Position.w;
        gl_PointSize=min(uSize*uPx*(.5+rnd.x)*(1.+near*1.3)*120./-mv.z,42.*uPx);
        vA=(.35+.65*sin(uTime*(.6+rnd.y*1.6)+rnd.z*40.))*smoothstep(0.,.1,p.y/uH)*smoothstep(1.,.75,p.y/uH)*(1.+near*1.8);}`,
    fragmentShader: `uniform vec3 uC;uniform float uO;varying float vA;void main(){float d=length(gl_PointCoord-.5)*2.;float a=pow(max(1.-d,0.),2.2);gl_FragColor=vec4(uC*a*max(vA,0.)*uO,1.);}`,
  })
  const pts = new THREE.Points(g, m)
  pts.frustumCulled = false
  return pts
}

export { shared, GOBO }
