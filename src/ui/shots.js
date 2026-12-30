// Each treasure can step aside and show the real product in its niche.
// The picture is an ordinary <img>, pinned every frame to a spot in the 3D room.
export class Shots {
  constructor(world, vault) {
    this.world = world; this.vault = vault
    this.all = [...document.querySelectorAll('#treasures article')].map((el, i) => {
      const s = { el, i, title: el.querySelector('h3'), fig: el.querySelector('.shot'), btn: el.querySelector('.peek'), open: false }
      s.words = s.btn.textContent
      s.btn.hidden = false
      s.btn.onclick = () => this.set(s, !s.open)
      return s
    })
  }
  set(s, open) {
    s.open = open; this.vault.want[s.i] = open ? 1 : 0
    s.fig.classList.toggle('shown', open)
    s.btn.textContent = open ? 'Put it away' : s.words
    s.btn.setAttribute('aria-expanded', open)
  }
  update() {
    const { world: w } = this
    for (const s of this.all) {
      if (!s.open) continue
      if (!s.el.classList.contains('on')) { this.set(s, false); continue }
      const o = this.vault.frames[s.i], a = w.screen(o), b = w.screen({ ...o, x: o.x + 1 })
      if (!a || !b) continue
      // as wide as the niche allows, never past the edge of the window
      // on phones it also stays clear of the title below
      const top = 72, room = w.portrait ? s.title.getBoundingClientRect().top - top - 8 : innerHeight * 0.7
      const wide = Math.min((b.x - a.x) * 5.5, innerWidth * (w.portrait ? 0.88 : 0.5), room * 1.55), x = w.portrait ? innerWidth / 2 : Math.min(a.x, innerWidth - wide / 2 - 84)
      const y = Math.min(Math.max(a.y, wide * 0.32 + top), top + room - wide * 0.32)
      const st = s.fig.style, set = (k, v) => st.setProperty(k, v)
      set('--w', wide.toFixed(1) + 'px'); set('--x', x.toFixed(1) + 'px'); set('--y', y.toFixed(1) + 'px')
      if (!w.reduced) { set('--ry', (w.ptrS.x * 7).toFixed(2) + 'deg'); set('--rx', (w.ptrS.y * -5).toFixed(2) + 'deg') }
      set('--lx', (((w.ptrS.x + 1) / 2) * innerWidth - x + wide / 2).toFixed(0) + 'px'); set('--ly', (((1 - w.ptrS.y) / 2) * innerHeight - y + wide * 0.31).toFixed(0) + 'px')
    }
  }
}
