import * as THREE from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'

export const rng = (a) => () => {
  a |= 0; a = (a + 0x6d2b79f5) | 0
  let t = Math.imul(a ^ (a >>> 15), 1 | a)
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296
}

// What a surface is made of. The stone shader switches on this number.
export const KIND = { plain: 0, windows: 1, tile: 2, gold: 3, girih: 4, arcade: 5, brick: 6, dark: 7, frond: 8 }

const m4 = new THREE.Matrix4(), e = new THREE.Euler(), q = new THREE.Quaternion()
const place = (x = 0, y = 0, z = 0, ry = 0, sx = 1, sy = sx, sz = sx, rx = 0, rz = 0) =>
  m4.compose(new THREE.Vector3(x, y, z), q.setFromEuler(e.set(rx, ry, rz)), new THREE.Vector3(sx, sy, sz)).clone()

// Collects parts, then merges them into a single draw call.
export class Mason {
  parts = []
  constructor(seed = 7) { this.r = rng(seed) }
  add(geo, { col = '#8a7a86', kind = 0, at, bend } = {}) {
    const g = geo.index ? geo.toNonIndexed() : geo.clone()
    const n = g.attributes.position.count
    if (!g.attributes.cell) g.setAttribute('cell', new THREE.BufferAttribute(new Float32Array(n * 2), 2))
    if (bend) {
      const p = g.attributes.position
      for (let i = 0; i < n; i++) p.setX(i, p.getX(i) + bend * p.getY(i) ** 2)
    }
    if (at) g.applyMatrix4(at)
    const c = new THREE.Color(col), cols = new Float32Array(n * 3), meta = new Float32Array(n * 2), s = this.r()
    for (let i = 0; i < n; i++) { cols.set([c.r, c.g, c.b], i * 3); meta.set([kind, s], i * 2) }
    g.setAttribute('col', new THREE.BufferAttribute(cols, 3))
    g.setAttribute('meta', new THREE.BufferAttribute(meta, 2))
    g.deleteAttribute('uv')
    this.parts.push(g)
    return this
  }
  box(w, h, d, x, y, z, o = {}) {
    const g = new THREE.BoxGeometry(w, h, d).toNonIndexed()
    g.translate(0, h / 2, 0)
    const p = g.attributes.position, nn = g.attributes.normal, c = new Float32Array(p.count * 2)
    const cw = o.cw || 2.5, ch = o.ch || 3.4
    const nx = Math.max(1, Math.round(w / cw)), nz = Math.max(1, Math.round(d / cw)), ny = Math.max(1, Math.round(h / ch))
    for (let i = 0; i < p.count; i++) {
      if (Math.abs(nn.getX(i)) > 0.5) c.set([(p.getZ(i) / d + 0.5) * nz + 40, (p.getY(i) / h) * ny], i * 2)
      else if (Math.abs(nn.getZ(i)) > 0.5) c.set([(p.getX(i) / w + 0.5) * nx, (p.getY(i) / h) * ny], i * 2)
      else c.set([-9, -9], i * 2)
    }
    g.setAttribute('cell', new THREE.BufferAttribute(c, 2))
    return this.add(g, { ...o, at: place(x, y, z, o.ry) })
  }
  tube(r0, r1, h, x, y, z, o = {}) {
    const seg = o.seg || 20
    const g = new THREE.CylinderGeometry(r1, r0, h, seg, o.hs || 1, true)
    g.translate(0, h / 2, 0)
    const uv = g.attributes.uv, c = new Float32Array(uv.count * 2)
    const nx = Math.max(3, Math.round((Math.PI * 2 * r0) / (o.cw || 2.4))), ny = Math.max(1, Math.round(h / (o.ch || 3.4)))
    for (let i = 0; i < uv.count; i++) c.set([uv.getX(i) * nx, uv.getY(i) * ny], i * 2)
    g.setAttribute('cell', new THREE.BufferAttribute(c, 2))
    return this.add(g, { ...o, at: place(x, y, z, 0, 1, 1, 1, 0, o.rz || 0) })
  }
  dome(r, h, x, y, z, o = {}) {
    const g = domeGeometry(o.seg || 32)
    return this.add(g, { kind: KIND.tile, col: '#1f6f78', ...o, at: place(x, y, z, 0, r, h, r) })
      .finial(r * 0.16, x, y + h * 1.02, z)
  }
  finial(s, x, y, z) {
    const o = { kind: KIND.gold, col: '#e0a94c' }
    this.add(new THREE.CylinderGeometry(s * 0.16, s * 0.3, s * 7, 6), { ...o, at: place(x, y + s * 2.4, z) })
    this.add(new THREE.SphereGeometry(s * 0.66, 12, 8), { ...o, at: place(x, y + s * 1.1, z) })
    this.add(new THREE.SphereGeometry(s * 0.42, 12, 8), { ...o, at: place(x, y + s * 2.9, z) })
    return this.add(new THREE.TorusGeometry(s * 0.95, s * 0.15, 6, 22, Math.PI * 1.5), { ...o, at: place(x, y + s * 6.9, z, 0, 1, 1, 1, 0, Math.PI * 0.75) })
  }
  minaret(h, r, x, z, o = {}) {
    const c = o.col || '#93808a', y = o.y || 0
    this.box(r * 3, h * 0.14, r * 3, x, y, z, { col: c })
    this.tube(r * 1.15, r * 0.92, h * 0.5, x, y + h * 0.14, z, { col: c, kind: KIND.brick, ch: 2.2, cw: 1.2 })
    this.balcony(r, x, y + h * 0.64, z, c)
    this.tube(r * 0.78, r * 0.7, h * 0.17, x, y + h * 0.66, z, { col: c, kind: KIND.brick, ch: 2.2, cw: 1.1 })
    this.balcony(r * 0.8, x, y + h * 0.83, z, c)
    this.tube(r * 0.56, r * 0.54, h * 0.07, x, y + h * 0.845, z, { col: c, kind: KIND.windows, ch: h * 0.07, cw: 1 })
    return this.dome(r * 0.8, h * 0.12, x, y + h * 0.915, z, { seg: 16 })
  }
  balcony(r, x, y, z, col) {
    this.tube(r * 0.95, r * 1.7, r * 0.9, x, y - r * 0.9, z, { col, seg: 16 })
    this.tube(r * 1.7, r * 1.7, r * 0.55, x, y, z, { col, seg: 16 })
    return this.add(new THREE.CircleGeometry(r * 1.7, 16), { col, at: place(x, y + 0.02, z, 0, 1, 1, 1, -Math.PI / 2) })
  }
  // al-Hadba, the leaning minaret of Mosul
  hadba(h, r, x, z, col = '#a08a86') {
    this.box(r * 4, h * 0.2, r * 4, x, 0, z, { col, kind: KIND.girih, cw: r * 1.3, ch: r * 1.3 })
    const bend = 0.0024
    const base = h * 0.2, H = h * 0.68, seg = 7
    for (let i = 0; i < seg; i++) {
      const a = i / seg, b = (i + 1) / seg, ra = r * (1.05 - a * 0.25), rb = r * (1.05 - b * 0.25)
      const g = new THREE.CylinderGeometry(rb, ra, H / seg, 20, 3, true)
      g.translate(0, base + H * (a + 0.5 / seg), 0)
      const uv = g.attributes.uv, c = new Float32Array(uv.count * 2)
      for (let k = 0; k < uv.count; k++) c.set([uv.getX(k) * 12, uv.getY(k) * 3 + i * 7], k * 2)
      g.setAttribute('cell', new THREE.BufferAttribute(c, 2))
      this.add(g, { col, kind: KIND.brick, bend, at: place(x, 0, z) })
      const ring = new THREE.CylinderGeometry(rb * 1.12, rb * 1.12, 0.35, 20)
      ring.translate(0, base + H * b, 0)
      this.add(ring, { col, bend, at: place(x, 0, z) })
    }
    const top = base + H, dx = bend * top * top
    this.tube(r * 0.62, r * 0.6, h * 0.05, x + dx, top, z, { col })
    return this.dome(r * 0.66, h * 0.07, x + dx, top + h * 0.05, z, { seg: 16, col: '#8f7f80', kind: 0 })
  }
  build() {
    const g = mergeGeometries(this.parts)
    this.parts = []
    return g
  }
}

let _dome = {}
export function domeGeometry(seg = 32) {
  if (_dome[seg]) return _dome[seg]
  const V = (x, y) => new THREE.Vector2(x, y), pts = []
  const a = new THREE.CubicBezierCurve(V(0.86, 0), V(1.08, 0.13), V(1.07, 0.36), V(0.74, 0.57))
  const b = new THREE.CubicBezierCurve(V(0.74, 0.57), V(0.5, 0.72), V(0.1, 0.8), V(0.0, 1.06))
  pts.push(...a.getPoints(12), ...b.getPoints(12).slice(1))
  const g = new THREE.LatheGeometry(pts, seg)
  const uv = g.attributes.uv, c = new Float32Array(uv.count * 2)
  for (let i = 0; i < uv.count; i++) c.set([uv.getX(i) * 12, uv.getY(i) * 6], i * 2)
  g.setAttribute('cell', new THREE.BufferAttribute(c, 2))
  return (_dome[seg] = g)
}

// 2D outline of a pointed arch, matching archSdf in glsl.js
export function archShape(w, h, path = new THREE.Shape()) {
  const c = -w * 0.55, R = w * 1.55, top = Math.acos((w * 0.55) / R)
  path.moveTo(-w, 0)
  path.lineTo(-w, h)
  for (let i = 1; i <= 14; i++) { const t = (i / 14) * top; path.lineTo(-(c + R * Math.cos(t)), h + R * Math.sin(t)) }
  for (let i = 13; i >= 0; i--) { const t = (i / 14) * top; path.lineTo(c + R * Math.cos(t), h + R * Math.sin(t)) }
  path.lineTo(w, 0)
  path.closePath()
  return path
}
export const archTop = (w, h) => h + Math.sqrt((w * 1.55) ** 2 - (w * 0.55) ** 2)

// A slab with an arch cut through it
export function archWall(W, H, w, h, depth) {
  const s = new THREE.Shape()
  s.moveTo(-W / 2, 0); s.lineTo(-W / 2, H); s.lineTo(W / 2, H); s.lineTo(W / 2, 0)
  s.lineTo(w, 0); s.lineTo(w, h)
  const c = -w * 0.55, R = w * 1.55, top = Math.acos((w * 0.55) / R)
  for (let i = 1; i <= 16; i++) { const t = (i / 16) * top; s.lineTo(c + R * Math.cos(t), h + R * Math.sin(t)) }
  for (let i = 15; i >= 0; i--) { const t = (i / 16) * top; s.lineTo(-(c + R * Math.cos(t)), h + R * Math.sin(t)) }
  s.lineTo(-w, 0); s.closePath()
  const g = new THREE.ExtrudeGeometry(s, { depth, bevelEnabled: false, curveSegments: 1 })
  g.translate(0, 0, -depth / 2)
  wrapCells(g, w, h, 1)
  return g
}

// Pattern coordinates for arch pieces: flat on the face, following the curve on the inside
function wrapCells(g, w, h, s) {
  const p = g.attributes.position, n = g.attributes.normal, c = new Float32Array(p.count * 2)
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i)
    if (Math.abs(n.getZ(i)) > 0.5) c.set([x * s, y * s], i * 2)
    else c.set([(y < h ? y : h + Math.atan2(y - h, Math.abs(x) + w * 0.55) * w * 1.55) * s, p.getZ(i) * s], i * 2)
  }
  g.setAttribute('cell', new THREE.BufferAttribute(c, 2))
}

// A band that runs around an arch: outer size, inner size, depth, pattern scale
export function archBand(W, H, w, h, depth, s = 2.4) {
  const ring = archShape(W, H)
  ring.holes.push(archShape(w, h, new THREE.Path()))
  const g = new THREE.ExtrudeGeometry(ring, { depth, bevelEnabled: false })
  wrapCells(g, w, h, s)
  return g
}

export { place }

// CPU noise used for terrain, so objects can be set down exactly on the sand
const hash = (x, y) => { const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453; return s - Math.floor(s) }
export function vnoise(x, y) {
  const ix = Math.floor(x), iy = Math.floor(y); let fx = x - ix, fy = y - iy
  fx = fx * fx * (3 - 2 * fx); fy = fy * fy * (3 - 2 * fy)
  const a = hash(ix, iy), b = hash(ix + 1, iy), c = hash(ix, iy + 1), d = hash(ix + 1, iy + 1)
  return a + (b - a) * fx + (c - a) * fy + (a - b - c + d) * fx * fy
}
// Wind-shaped dunes: long ridges with a gentle side and a steep one
export function dune(x, z) {
  const warp = vnoise(x * 0.012 + 4, z * 0.012) * 26
  const u = (z + warp + x * 0.35) * 0.021, f = u - Math.floor(u)
  const saw = f < 0.72 ? Math.pow(f / 0.72, 1.6) : 1 - Math.pow((f - 0.72) / 0.28, 0.8)
  const mask = 0.35 + 0.65 * vnoise(x * 0.018 - 7, z * 0.01 + 3)
  return saw * 6.5 * mask + vnoise(x * 0.05, z * 0.05) * 1.6
}
export function terrain(w, d, sx, sz, heightFn) {
  const g = new THREE.PlaneGeometry(w, d, sx, sz)
  g.rotateX(-Math.PI / 2)
  const p = g.attributes.position
  for (let i = 0; i < p.count; i++) p.setY(i, heightFn(p.getX(i), p.getZ(i)))
  g.computeVertexNormals()
  g.deleteAttribute('uv')
  return g
}
