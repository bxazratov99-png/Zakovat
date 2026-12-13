import { useEffect, useState } from 'react'
import { Admin } from './App.jsx'
import { api, getPass, setPass } from './api.js'

export default function AdminSite() {
  const [ok, setOk] = useState(null)
  const [pass, setP] = useState('')
  const [err, setErr] = useState('')
  const [busy, setBusy] = useState(false)
  useEffect(() => {
    document.title = 'Kino Zakovat — Admin'
    if (!getPass()) return setOk(false)
    api('segments').then(() => setOk(true)).catch(() => { setPass(''); setOk(false) })
  }, [])
  const login = async (e) => {
    e.preventDefault(); setBusy(true); setErr('')
    setPass(pass)
    try { await api('segments'); setOk(true) } catch (x) { setPass(''); setErr(x.message) }
    setBusy(false)
  }
  if (ok === null) return <div className="center"><div className="spinner" /></div>
  if (!ok) return (
    <div className="admin-site login">
      <img src="/afisha.jpg" alt="" className="login-afisha" />
      <form className="mode-card" onSubmit={login}>
        <h2>⚙️ Admin panel</h2>
        <input className="field" type="password" autoComplete="current-password" placeholder="Parol" value={pass} onChange={e => setP(e.target.value)} autoFocus />
        <button className="btn primary big" disabled={busy || !pass}>{busy ? '…' : 'Kirish'}</button>
        {err && <p className="err">{err}</p>}
      </form>
    </div>
  )
  return <div className="admin-site"><Admin site onHome={() => { setPass(''); setOk(false) }} /></div>
}
