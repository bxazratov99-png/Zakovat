import { tg } from './game.js'

function guestId() {
  try {
    let g = Number(localStorage.getItem('zk_guest'))
    if (!g) { g = -Math.floor(1e6 + Math.random() * 9e8); localStorage.setItem('zk_guest', String(g)) }
    return g
  } catch { return -1234567 }
}

export async function api(action, data = {}) {
  const initData = tg?.initData || ''
  const body = { action, ...data, initData }
  if (!initData) body.guest = guestId()
  const r = await fetch('/api/app', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) })
  const j = await r.json().catch(() => ({}))
  if (!r.ok) throw new Error(j.error || 'Xatolik')
  return j
}
