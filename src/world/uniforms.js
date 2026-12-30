import * as THREE from 'three'

// One uniform block shared by reference between all custom materials.
export const U = {
  uTime: { value: 0 },
  uWake: { value: 0 },
  uFog: { value: 0.004 },
  uLamp: { value: new THREE.Vector3(0, 5, 40) },
  uLampCol: { value: new THREE.Color('#ffb060') },
  uLampPow: { value: 1 },
  uLampR: { value: 18 },
  uMoonDir: { value: new THREE.Vector3(-0.5, 0.55, 0.35).normalize() },
  uMoonCol: { value: new THREE.Color('#9cc3dc') },
  uSkyTop: { value: new THREE.Color('#04061a') },
  uSkyMid: { value: new THREE.Color('#0f1045') },
  uSkyLow: { value: new THREE.Color('#2c1c5c') },
  uGlow: { value: new THREE.Color('#7a3a1e') },
  uGlowDir: { value: new THREE.Vector3(0, 0, -1) },
  uGlowP: { value: 3 },
  uGlowF: { value: 5 },
  uPtr: { value: new THREE.Vector2(9, 9) },
  uAspect: { value: 1.6 },
  uPx: { value: 1 },
}

export const PALETTES = {
  night: { top: '#02041a', mid: '#0a1149', low: '#1f2069', glow: '#8a4424', moon: '#9fc6de', fog: 0.0036, glowP: 5, glowF: 8 },
  hall: { top: '#03051a', mid: '#0a0e3a', low: '#1d1650', glow: '#1a1030', moon: '#a9d0e8', fog: 0.010, glowP: 2, glowF: 4 },
  flight: { top: '#030617', mid: '#060d38', low: '#182058', glow: '#4a2c4a', moon: '#a6cfe2', fog: 0.0036, glowP: 2, glowF: 5 },
  vault: { top: '#04040f', mid: '#0a0820', low: '#120c2c', glow: '#000000', moon: '#7fb4c8', fog: 0.012, glowP: 2, glowF: 4 },
  sky: { top: '#02040f', mid: '#070b30', low: '#1a1650', glow: '#241a52', moon: '#9fc6de', fog: 0.003, glowP: 2, glowF: 3 },
  dawn: { top: '#16235f', mid: '#5a4a8c', low: '#e08a5a', glow: '#ffb15a', moon: '#ffc79a', fog: 0.0036, glowP: 5, glowF: 5 },
}

const parsed = {}
for (const [k, p] of Object.entries(PALETTES))
  parsed[k] = { ...p, top: new THREE.Color(p.top), mid: new THREE.Color(p.mid), low: new THREE.Color(p.low), glow: new THREE.Color(p.glow), moon: new THREE.Color(p.moon) }

// Blend two palettes straight into the shared uniforms.
export function setPalette(a, b = a, k = 0, warmth = 1) {
  const A = parsed[a], B = parsed[b], L = (x, y) => x + (y - x) * k
  U.uSkyTop.value.lerpColors(A.top, B.top, k)
  U.uSkyMid.value.lerpColors(A.mid, B.mid, k)
  U.uSkyLow.value.lerpColors(A.low, B.low, k)
  U.uGlow.value.lerpColors(A.glow, B.glow, k).multiplyScalar(warmth)
  U.uMoonCol.value.lerpColors(A.moon, B.moon, k)
  U.uFog.value = L(A.fog, B.fog)
  U.uGlowP.value = L(A.glowP, B.glowP)
  U.uGlowF.value = L(A.glowF, B.glowF)
}
