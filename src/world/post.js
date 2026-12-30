import * as THREE from 'three'
import { FullScreenQuad } from 'three/addons/postprocessing/Pass.js'
import { NOISE, GIRIH } from './glsl.js'

// Small dual-filter bloom + film finish + the star-shaped iris that joins the chapters.
const VS = 'varying vec2 v;void main(){v=uv;gl_Position=vec4(position.xy,0.,1.);}'
const mat = (fs, uniforms) => new THREE.ShaderMaterial({ vertexShader: VS, fragmentShader: fs, uniforms, depthTest: false, depthWrite: false })

const DOWN = /* glsl */ `varying vec2 v;uniform sampler2D t;uniform vec2 px;uniform float first;
vec3 s(vec2 o){vec3 c=min(texture2D(t,v+o*px).rgb,vec3(12.));
  if(first>.5){float l=max(c.r,max(c.g,c.b));c*=smoothstep(.7,1.6,l);}return c;}
void main(){vec3 c=s(vec2(0))*4.+s(vec2(-1,-1))+s(vec2(1,-1))+s(vec2(-1,1))+s(vec2(1,1));gl_FragColor=vec4(c/8.,1.);}`
const UP = /* glsl */ `varying vec2 v;uniform sampler2D t,b;uniform vec2 px;uniform float k;
void main(){vec3 c=texture2D(t,v+vec2(-2,0)*px).rgb+texture2D(t,v+vec2(2,0)*px).rgb+texture2D(t,v+vec2(0,2)*px).rgb+texture2D(t,v+vec2(0,-2)*px).rgb
 +2.*(texture2D(t,v+vec2(-1,1)*px).rgb+texture2D(t,v+vec2(1,1)*px).rgb+texture2D(t,v+vec2(1,-1)*px).rgb+texture2D(t,v+vec2(-1,-1)*px).rgb);
 gl_FragColor=vec4(c/12.*k+texture2D(b,v).rgb,1.);}`

const FINAL = /* glsl */ `varying vec2 v;uniform sampler2D t,b;uniform float bloom,time,iris,dim,aspect,grain,sharp;uniform vec2 px;uniform vec3 ink;
${NOISE}${GIRIH}
vec3 aces(vec3 x){return clamp((x*(2.51*x+.03))/(x*(2.43*x+.59)+.14),0.,1.);}
vec3 tap(vec2 o){vec3 c=texture2D(t,v+o*px).rgb;return c/(1.+max(c.r,max(c.g,c.b)));}
void main(){
  vec2 c=v-.5;float r2=dot(c,c);
  // contrast-adaptive sharpening: crisp tile and brick, no halos around lamps
  vec3 m0=tap(vec2(0)),n=tap(vec2(0,1)),s=tap(vec2(0,-1)),e=tap(vec2(1,0)),w=tap(vec2(-1,0));
  vec3 lo=min(m0,min(min(n,s),min(e,w))),hi=max(m0,max(max(n,s),max(e,w)));
  vec3 amt=sqrt(clamp(min(lo,1.-hi)/max(hi,1e-4),0.,1.))*-sharp;
  vec3 col=clamp((m0+(n+s+e+w)*amt)/(1.+4.*amt),0.,.995);
  col/=1.-max(col.r,max(col.g,col.b));
  col+=texture2D(b,v).rgb*bloom;
  col*=1.-smoothstep(.12,.62,r2)*.55;
  // tone-map mostly on brightness, so lamplight stays gold instead of bleaching to white
  float m=max(col.r,max(col.g,col.b))+1e-4;
  col=mix(col*(aces(vec3(m*1.05)).r/m),aces(col*1.05),.38);
  // shadows lean indigo, highlights lean gold
  float l=dot(col,vec3(.3,.59,.11));
  col=mix(col,col*vec3(.86,.93,1.16),(1.-smoothstep(0.,.45,l))*.5);
  col=mix(col,col*vec3(1.05,1.,.92),smoothstep(.45,1.,l)*.6);
  col*=1.-dim;
  // iris: an eight-pointed star closing on the picture
  if(iris>.001){
    vec2 p=c*vec2(aspect,1.);float a=atan(p.y,p.x)+iris*.7,q=PI/8.;
    float k=abs(mod(a+q,2.*q)-q);
    float star=length(p)*(cos(k)*.42+sin(k)*1.45+.36);
    float R=(1.-iris)*1.5*max(aspect,1.);
    float d=star-R;
    vec3 night=ink+vec3(.86,.58,.24)*strap(p*2.6+.5,.018)*(.10+.5*exp(-abs(d)*5.))*smoothstep(.0,.3,iris);
    col=mix(col,night,smoothstep(0.,.006,d));
    col+=vec3(1.,.72,.36)*exp(-abs(d)*90.)*.9*smoothstep(0.,.08,iris)*step(.001,R);
  }
  col=mix(col*12.92,1.055*pow(max(col,0.),vec3(1./2.4))-.055,step(.0031308,col));
  col+=(hash21(gl_FragCoord.xy+fract(time)*61.)-.5)*grain;
  gl_FragColor=vec4(col,1.);
}`

export class Post {
  constructor(renderer, { samples = 4, levels = 5, bloom = 0.5 } = {}) {
    this.r = renderer
    this.levels = levels
    const o = { type: THREE.HalfFloatType, depthBuffer: false }
    this.scene = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, samples })
    this.mips = Array.from({ length: levels }, () => new THREE.WebGLRenderTarget(4, 4, o))
    this.ups = Array.from({ length: levels - 1 }, () => new THREE.WebGLRenderTarget(4, 4, o))
    this.down = mat(DOWN, { t: { value: null }, px: { value: new THREE.Vector2() }, first: { value: 0 } })
    this.up = mat(UP, { t: { value: null }, b: { value: null }, px: { value: new THREE.Vector2() }, k: { value: 0.95 } })
    this.final = mat(FINAL, {
      t: { value: this.scene.texture }, b: { value: null }, bloom: { value: bloom }, time: { value: 0 }, iris: { value: 0 },
      dim: { value: 0 }, aspect: { value: 1 }, grain: { value: 0.012 }, sharp: { value: 0.12 }, px: { value: new THREE.Vector2() }, ink: { value: new THREE.Color(0.0035, 0.0045, 0.018) },
    })
    this.q = new FullScreenQuad()
  }
  // edge smoothing can only change by rebuilding the target
  smooth(samples) { if (this.scene.samples !== samples) { this.scene.dispose(); this.scene.samples = samples } }
  size(w, h, scaled) {
    this.scene.setSize(w, h)
    this.final.uniforms.px.value.set(1 / w, 1 / h); this.final.uniforms.sharp.value = scaled ? 0.17 : 0.11
    let a = w, b = h
    this.mips.forEach((m, i) => {
      a = Math.max(2, a >> 1); b = Math.max(2, b >> 1)
      m.setSize(a, b)
      this.ups[i]?.setSize(a, b)
    })
    this.final.uniforms.aspect.value = w / h
  }
  pass(material, target) {
    this.q.material = material
    this.r.setRenderTarget(target)
    this.q.render(this.r)
  }
  render(scene, camera, time) {
    const { r } = this
    r.setRenderTarget(this.scene)
    r.render(scene, camera)
    let src = this.scene
    this.mips.forEach((m, i) => {
      const u = this.down.uniforms
      u.t.value = src.texture; u.px.value.set(1 / src.width, 1 / src.height); u.first.value = i ? 0 : 1
      this.pass(this.down, m); src = m
    })
    for (let i = this.levels - 2; i >= 0; i--) {
      const u = this.up.uniforms
      u.t.value = src.texture; u.b.value = this.mips[i].texture; u.px.value.set(1 / src.width, 1 / src.height)
      this.pass(this.up, this.ups[i]); src = this.ups[i]
    }
    const u = this.final.uniforms
    u.b.value = src.texture; u.time.value = time
    this.pass(this.final, null)
  }
}
