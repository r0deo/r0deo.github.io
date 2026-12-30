import * as THREE from 'three'

// Big merged buildings hide most of themselves. Laying down depth first means the costly
// stone shader runs once per visible pixel instead of once per wall behind it.
const depthOnly = new THREE.ShaderMaterial({
  side: THREE.DoubleSide, colorWrite: false,
  vertexShader: 'invariant gl_Position;void main(){vec4 w=modelMatrix*vec4(position,1.);gl_Position=projectionMatrix*viewMatrix*w;}',
  fragmentShader: 'void main(){gl_FragColor=vec4(0.);}',
})
export function solid(geometry, material, q) {
  const m = new THREE.Mesh(geometry, material)
  if (q.low) return m // phone graphics chips already do this by themselves
  const first = new THREE.Mesh(geometry, depthOnly); first.renderOrder = -20
  m.add(first)
  return m
}

// A mirror that can redraw every other frame when the device needs a rest
export function restful(mirror, world) {
  const draw = mirror.onBeforeRender; let n = 0
  mirror.onBeforeRender = (...a) => { if (!world.lite || n++ % 2 === 0) draw.apply(mirror, a) }
  return mirror
}
