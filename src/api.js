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
  const pass = isAdminSite() ? getPass() : ''
  if (pass) body.adminPass = pass
  else if (!initData) body.guest = guestId()
  const r = await fetch('/api/app', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) })
  const j = await r.json().catch(() => ({}))
  if (!r.ok) throw new Error(j.error || 'Xatolik')
  return j
}

export const isAdminSite = () => { try { return location.pathname.startsWith('/admin') } catch { return false } }
export const getPass = () => { try { return localStorage.getItem('zk_admin_pass') || '' } catch { return '' } }
export const setPass = (p) => { try { p ? localStorage.setItem('zk_admin_pass', p) : localStorage.removeItem('zk_admin_pass') } catch {} }
