// The khatam: two squares turned an eighth against each other. Loader, lamp and cursor share it.
const poly = (pts) => 'M' + pts.map((p) => p.map((v) => v.toFixed(2)).join(' ')).join('L') + 'Z'
const ring = (n, r, off = 0) => Array.from({ length: n }, (_, i) => { const a = ((i / n) * 2 - 0.5) * Math.PI + off; return [Math.cos(a) * r, Math.sin(a) * r] })
export const khatam = (r) => poly(ring(16, 1).map(([x, y], i) => { const k = i % 2 ? r * 0.7654 : r; return [x * k, y * k] }))
const star83 = (r) => { const p = ring(8, r); return poly([0, 3, 6, 1, 4, 7, 2, 5].map((i) => p[i])) }
const paths = (...d) => d.map((x) => `<path pathLength="1" d="${x}"/>`).join('')
export function drawStars() {
  document.querySelector('#threshold svg').innerHTML = paths(khatam(48), star83(36), khatam(15))
  document.querySelector('#wake .star').innerHTML = paths(khatam(48))
  document.querySelector('#wake .burn').innerHTML = paths(khatam(48))
  document.querySelector('#ember svg').innerHTML = paths(khatam(44))
}
