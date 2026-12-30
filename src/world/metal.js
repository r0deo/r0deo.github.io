import * as THREE from 'three'

// JS twin of the girih function in glsl.js, used to engrave metal and weave the carpet.
const arm = (x, y, n, ap, th, off) => {
  const s = Math.PI / n; let an = Math.atan2(y, x) + off
  an = Math.abs((((an + s) % (2 * s)) + 2 * s) % (2 * s) - s)
  const l = Math.hypot(x, y), qx = l * Math.cos(an) - ap, qy = l * Math.sin(an)
  return qx * Math.cos(th) + qy * Math.sin(th)
}
export function girih(u, v) {
  const x = u - Math.floor(u) - 0.5, y = v - Math.floor(v) - 0.5, ax = Math.abs(x), ay = Math.abs(y)
  if (Math.max(ax, ay, (ax + ay) * Math.SQRT1_2) < 0.5) return arm(x, y, 8, 0.5, 1.1781, 0)
  return arm(x - Math.sign(x) * 0.5, y - Math.sign(y) * 0.5, 4, 0.2071, 1.1781, Math.PI / 4)
}
let engraving
function engravingTexture() {
  if (engraving) return engraving
  const n = 256, c = document.createElement('canvas'); c.width = c.height = n
  const x = c.getContext('2d'), d = x.createImageData(n, n)
  for (let i = 0; i < n * n; i++) {
    const g = Math.abs(girih((i % n) / n, Math.floor(i / n) / n))
    const v = 255 * Math.min(1, Math.max(0.34, (g - 0.008) / 0.03))
    d.data.set([v, v, v, 255], i * 4)
  }
  x.putImageData(d, 0, 0)
  engraving = new THREE.CanvasTexture(c)
  engraving.wrapS = engraving.wrapT = THREE.RepeatWrapping
  engraving.anisotropy = 4
  return engraving
}
export function brass({ color = '#d89a42', rough = 0.27, engrave = 0, ...o } = {}) {
  const m = new THREE.MeshStandardMaterial({ color, metalness: 1, roughness: rough, ...o })
  if (engrave) {
    const t = engravingTexture().clone()
    t.repeat.set(...(Array.isArray(engrave) ? engrave : [engrave, engrave])); t.needsUpdate = true
    m.map = t; m.bumpMap = t; m.bumpScale = 1.1
  }
  return m
}

// Sweep a circle of changing radius along a curve: spouts, handles, beaks.
export function sweep(points, radius, seg = 40, rad = 14, flat = 1) {
  const curve = new THREE.CatmullRomCurve3(points.map((p) => new THREE.Vector3(...p)))
  const fr = curve.computeFrenetFrames(seg, false), pos = [], uv = [], idx = []
  for (let i = 0; i <= seg; i++) {
    const c = curve.getPointAt(i / seg), r = radius(i / seg)
    for (let j = 0; j <= rad; j++) {
      const a = (j / rad) * Math.PI * 2, N = fr.normals[i], B = fr.binormals[i]
      const k = Math.cos(a) * r, l = Math.sin(a) * r * flat
      pos.push(c.x + N.x * k + B.x * l, c.y + N.y * k + B.y * l, c.z + N.z * k + B.z * l)
      uv.push(j / rad, i / seg)
      if (i < seg && j < rad) { const q = i * (rad + 1) + j; idx.push(q, q + 1, q + rad + 1, q + 1, q + rad + 2, q + rad + 1) }
    }
  }
  const g = new THREE.BufferGeometry()
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3))
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2))
  g.setIndex(idx); g.computeVertexNormals()
  return g
}
export const lathe = (pts, seg = 64) => new THREE.LatheGeometry(new THREE.SplineCurve(pts.map((p) => new THREE.Vector2(...p))).getPoints(pts.length * 6), seg)

export function gear(teeth, r, depth = 0.09, spokes = 5) {
  const s = new THREE.Shape(), n = teeth * 4, h = 0.075
  for (let i = 0; i <= n; i++) {
    const a = (i / n) * Math.PI * 2, R = i % 4 < 2 ? r + h : r - h * 0.6, k = i % 4 === 0 || i % 4 === 3 ? 0.006 : -0.006
    s[i ? 'lineTo' : 'moveTo'](Math.cos(a + k) * R, Math.sin(a + k) * R)
  }
  for (let i = 0; i < spokes; i++) {
    const a0 = (i / spokes) * Math.PI * 2 + 0.16, a1 = ((i + 1) / spokes) * Math.PI * 2 - 0.16, p = new THREE.Path()
    p.absarc(0, 0, r * 0.76, a0, a1, false); p.absarc(0, 0, r * 0.3, a1 - 0.12, a0 + 0.12, true); p.closePath()
    s.holes.push(p)
  }
  const g = new THREE.ExtrudeGeometry(s, { depth, bevelEnabled: true, bevelSize: 0.012, bevelThickness: 0.012, bevelSegments: 1, curveSegments: 8 })
  g.translate(0, 0, -depth / 2)
  return g
}
