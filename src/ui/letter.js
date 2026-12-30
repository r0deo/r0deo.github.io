import { gust } from '../audio.js'
const MAIL = 'ali.izzaldin7@gmail.com'

// No server here, so the page never claims to have sent anything: it hands the message to the visitor's email app.
export function letter(onRelease) {
  const f = document.getElementById('letter'), who = f.from, what = f.about, say = document.getElementById('sent')
  try { const s = JSON.parse(sessionStorage.getItem('letter') || '{}'); who.value = s.who || ''; what.value = s.what || '' } catch {}
  f.addEventListener('input', () => { try { sessionStorage.setItem('letter', JSON.stringify({ who: who.value, what: what.value })) } catch {} })
  const body = () => `Hello Ali,\n\n${what.value.trim()}\n\n${who.value.trim()}`.trim()
  const ready = () => {
    const ok = !!what.value.trim()
    what.setAttribute('aria-invalid', !ok)
    if (!ok) { say.textContent = 'Write your message first.'; what.focus() }
    return ok
  }
  what.addEventListener('input', () => { if (what.value.trim() && what.getAttribute('aria-invalid') === 'true') { what.setAttribute('aria-invalid', false); say.textContent = '' } })
  f.addEventListener('submit', (e) => {
    e.preventDefault()
    if (!ready()) return
    const a = document.createElement('a'), name = who.value.trim()
    a.href = `mailto:${MAIL}?subject=${encodeURIComponent(name ? `Message from ${name}` : 'Message from your portfolio')}&body=${encodeURIComponent(body())}`
    document.body.append(a); a.click(); a.remove()
    onRelease(); gust(0.6)
    say.textContent = `Your email app should be open now. If it isn’t, press Copy message and send it to ${MAIL}.`
  })
  document.getElementById('copy').addEventListener('click', async () => {
    if (!ready()) return
    try { await navigator.clipboard.writeText(`To: ${MAIL}\n\n${body()}`); say.textContent = `Copied. Send it to ${MAIL}.` }
    catch { say.textContent = `Copying is blocked here. The address is ${MAIL}.` }
  })
}
