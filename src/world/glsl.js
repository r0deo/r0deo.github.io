// Shared shader chunks. Every hand-written material in the world includes COMMON,
// so sky, stone, sand and lamplight always agree with each other.

export const NOISE = /* glsl */ `
#define PI 3.14159265
float hash11(float p){p=fract(p*.1031);p*=p+33.33;p*=p+p;return fract(p);}
float hash21(vec2 p){vec3 p3=fract(vec3(p.xyx)*.1031);p3+=dot(p3,p3.yzx+33.33);return fract((p3.x+p3.y)*p3.z);}
float vnoise(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
  return mix(mix(hash21(i),hash21(i+vec2(1,0)),f.x),mix(hash21(i+vec2(0,1)),hash21(i+vec2(1,1)),f.x),f.y);}
float fbm(vec2 p){float a=.5,s=0.;for(int i=0;i<4;i++){s+=a*vnoise(p);p=mat2(1.6,1.2,-1.2,1.6)*p;a*=.5;}return s;}
`

// Hankin's "polygons in contact" construction on the octagon-and-square tiling:
// one line per edge, reflected eight ways. Returns distance to the strapwork (period 1).
export const GIRIH = /* glsl */ `
float girihArm(vec2 p,float n,float ap,float th,float off){
  float s=PI/n,an=atan(p.y,p.x)+off;
  an=abs(mod(an+s,2.*s)-s);
  vec2 q=length(p)*vec2(cos(an),sin(an))-vec2(ap,0.);
  return q.x*cos(th)+q.y*sin(th);
}
// x: signed distance (negative inside a star), y: 0 in the octagons, 1 in the squares
vec2 girih2(vec2 uv){
  vec2 p=fract(uv)-.5,a=abs(p);
  float oct=max(max(a.x,a.y),(a.x+a.y)*.70710678);
  if(oct<.5) return vec2(girihArm(p,8.,.5,1.1781,0.),0.);
  return vec2(girihArm(p-sign(p)*.5,4.,.20710678,1.1781,PI*.25),1.);
}
float girih(vec2 uv){return abs(girih2(uv).x);}
// glazed mosaic: turquoise stars, emerald crosses, lapis ground
vec3 mosaic(vec2 uv){
  vec2 g=girih2(uv);float k=.75+.5*hash21(floor(uv*7.));
  vec3 star=mix(vec3(.03,.27,.40),vec3(.04,.26,.19),g.y);
  return mix(star,vec3(.035,.05,.20),step(0.,g.x))*k;
}
float strap(vec2 uv,float w){float d=girih(uv),f=fwidth(uv.x)+fwidth(uv.y);
  return (1.-smoothstep(w,w+f*.9+.004,d))*(1.-smoothstep(.25,.7,f));}
`

// Pointed (four-centred) arch: negative inside. w = half width, h = springing height.
export const ARCH = /* glsl */ `
float archSdf(vec2 p,float w,float h){
  p.x=abs(p.x);
  if(p.y<h) return max(p.x-w,-p.y);
  vec2 c=vec2(-w*.55,h);
  return length(p-c)-(w*1.55);
}
`

export const COMMON = /* glsl */ `
uniform float uTime,uWake,uFog,uLampPow,uLampR,uGlowP,uGlowF;
uniform vec3 uLamp,uLampCol,uMoonDir,uMoonCol,uSkyTop,uSkyMid,uSkyLow,uGlow,uGlowDir;
${NOISE}${GIRIH}${ARCH}
vec3 skyCol(vec3 d){
  float h=max(d.y,0.);
  vec3 c=mix(uSkyLow,uSkyMid,smoothstep(0.,.24,h));
  c=mix(c,uSkyTop,smoothstep(.12,.8,h));
  float g=pow(max(dot(normalize(vec3(d.x,0.,d.z)+1e-4),uGlowDir),0.),uGlowP)*exp(-h*uGlowF);
  return c+uGlow*g;
}
vec3 aerial(vec3 c,vec3 wp,float k){
  vec3 v=wp-cameraPosition;float d=length(v);
  float f=1.-exp(-pow(d*uFog*k,1.4));
  vec3 dir=v/d;dir.y=max(dir.y,0.)*.6;
  return mix(c,skyCol(normalize(dir)),clamp(f,0.,1.));
}
// the visitor's lamp: a warm light that follows the pointer through every scene
vec3 lampLight(vec3 wp,vec3 N){
  vec3 l=uLamp-wp;float d=length(l);
  float a=pow(clamp(1.-d/uLampR,0.,1.),2.);
  return uLampCol*uLampPow*a*(.35+.65*max(dot(N,l/d),0.));
}
`
