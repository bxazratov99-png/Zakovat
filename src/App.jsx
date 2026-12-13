import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { SECTORS, WIN_SCORE, ANSWER_TIME, HINT_AT, tokenize, nextFree, haptic, tg, spinSound, taunt } from './game.js'
import { api } from './api.js'

const STEP = 360 / SECTORS
const BLITZ_N = 10, BLITZ_TIME = 25
const LEVELS = [['1', 'Oson'], ['2', "O'rta"], ['3', 'Qiyin'], ['mix', 'Aralash']]

export default function App() {
  const [screen, setScreen] = useState('loading')
  const [user, setUser] = useState(null)
  const [admin, setAdmin] = useState(false)
  const [error, setError] = useState('')
  const [level, setLevel] = useState(() => { try { return localStorage.getItem('zk_level') || 'mix' } catch { return 'mix' } })
  const [notice, setNotice] = useState('')
  const [last, setLast] = useState(null) // oxirgi o'yin natijasi
  const [room, setRoom] = useState(() => {
    try {
      const u = new URLSearchParams(location.search).get('room')
      const sp = tg?.initDataUnsafe?.start_param || ''
      return (u || (sp.startsWith('room_') ? sp.slice(5) : '') || '').toUpperCase() || null
    } catch { return null }
  })
  const inGame = screen === 'roulette' || screen === 'blitz' || screen === 'team'

  useEffect(() => {
    try { tg?.ready(); tg?.expand(); tg?.setHeaderColor?.('#0b0b0f'); tg?.setBackgroundColor?.('#0b0b0f'); tg?.disableVerticalSwipes?.() } catch {}
    try { if (location.search) history.replaceState(null, '', location.pathname) } catch {}
    api('me').then(async r => {
      setUser(r.user); setAdmin(r.admin)
      if (!r.user?.name) return setScreen('register')
      if (room) {
        try { await api('room_join', { code: room }); return setScreen('team') }
        catch { setRoom(null); setNotice("Bu xona endi mavjud emas — bosh sahifaga o'tdingiz.") }
      }
      setScreen('home')
    })
      .catch(e => { setError(e.message); setScreen('error') })
  }, [])

  const goHome = useCallback(() => setScreen('home'), [])

  // Telegram "Orqaga" tugmasi
  useEffect(() => {
    const bb = tg?.BackButton
    if (!bb) return
    const onBack = () => {
      if (inGame) {
        if (tg.showConfirm) tg.showConfirm("O'yindan chiqasizmi? Natija saqlanmaydi.", ok => ok && goHome())
        else goHome()
      } else goHome()
    }
    if (['home', 'register', 'loading', 'error'].includes(screen)) bb.hide(); else bb.show()
    bb.onClick(onBack)
    return () => bb.offClick(onBack)
  }, [screen, inGame, goHome])

  const finished = async (res) => {
    setLast(res)
    setScreen('end')
    try { const r = await api('finish', { mode: res.mode, level: res.level, me: res.me, bot: res.bot }); setUser(r.user) } catch {}
  }

  return (
    <div className="app">
      {screen === 'loading' && <div className="center"><div className="spinner" /></div>}
      {screen === 'error' && <div className="center"><p>⚠️ {error}</p><button className="btn ghost" onClick={() => location.reload()}>Qayta urinish</button></div>}
      {screen === 'register' && <Register user={user} onDone={u => { setUser(u); setScreen(room ? 'team' : 'home') }} />}
      {screen === 'home' && (
        <Home user={user} admin={admin} level={level} notice={notice} clearNotice={() => setNotice("")}
          setLevel={l => { setLevel(l); try { localStorage.setItem('zk_level', l) } catch {} }}
          go={setScreen} openRoom={c => { setRoom(c); setScreen('team') }} />
      )}
      {inGame && <TopBar onExit={() => { const out = () => { setRoom(null); goHome() }; tg?.showConfirm ? tg.showConfirm("O'yindan chiqasizmi?", ok => ok && out()) : out() }} />}
      {screen === 'roulette' && <Roulette level={level} onEnd={finished} />}
      {screen === 'blitz' && <Blitz onEnd={finished} />}
      {screen === 'end' && <End res={last} onHome={goHome} onAgain={() => setScreen(last?.mode || 'roulette')} />}
      {screen === 'team' && room && <Team code={room} me={user} onHome={() => { setRoom(null); goHome() }} />}
      {screen === 'submit' && <Submit onHome={goHome} />}
      {screen === 'leaders' && <Leaders onHome={goHome} />}
      {screen === 'admin' && admin && <Admin onHome={goHome} />}
    </div>
  )
}

function TopBar({ onExit }) {
  return <div className="topbar"><button className="link" onClick={onExit}>← Chiqish</button></div>
}

/* ---------------- Ro'yxatdan o'tish ---------------- */
function Register({ user, onDone }) {
  const [name, setName] = useState(user?.tg_first || '')
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState('')
  const save = async (e) => {
    e?.preventDefault()
    setBusy(true); setErr('')
    try { const r = await api('register', { name }); haptic('success'); onDone(r.user) } catch (x) { setErr(x.message) } finally { setBusy(false) }
  }
  return (
    <form className="register" onSubmit={save}>
      <div className="logo">ZAKOVAT</div>
      <p className="tag">Ro'yxatdan o'tish</p>
      <label>Ismingiz nima?</label>
      <input className="field" value={name} onChange={e => setName(e.target.value)} maxLength={40} placeholder="Ismingiz" autoFocus />
      {err && <p className="err">{err}</p>}
      <button className="btn primary big" disabled={busy || name.trim().length < 2}>Davom etish</button>
    </form>
  )
}

/* ---------------- Bosh sahifa ---------------- */
function Home({ user, admin, level, setLevel, go, openRoom, notice, clearNotice }) {
  const [code, setCode] = useState('')
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState('')
  const create = async () => { setBusy(true); setErr(''); try { const r = await api('room_create', { level }); haptic('success'); openRoom(r.code) } catch (e) { setErr(e.message) } setBusy(false) }
  const join = async (e) => { e.preventDefault(); setBusy(true); setErr(''); try { const r = await api('room_join', { code }); openRoom(r.code) } catch (x) { setErr(x.message) } setBusy(false) }
  return (
    <div className="home">
      <div className="hero"><img src="/afisha.jpg" alt="Kino Zakovat" /></div>
      {notice && <p className="notice" onClick={clearNotice}>{notice}</p>}
      <p className="hello">Salom, {user?.name}!</p>
      <div className="stats">
        <div><b>{user?.games || 0}</b><span>o'yin</span></div>
        <div><b>{user?.wins || 0}</b><span>g'alaba</span></div>
        <div><b>{user?.correct || 0}</b><span>to'g'ri javob</span></div>
      </div>

      <div className="mode-card">
        <div className="mode-head"><span className="mode-ico">🎡</span><div><b>Ruletka</b><small>15 sektor · {WIN_SCORE} ballgacha · Siz vs Begzod</small></div></div>
        <div className="seg">
          {LEVELS.map(([k, t]) => <button key={k} className={level === k ? 'on' : ''} onClick={() => { haptic('light'); setLevel(k) }}>{t}</button>)}
        </div>
        <button className="btn primary big" onClick={() => { haptic('medium'); go('roulette') }}>Boshlash</button>
      </div>

      <button className="mode-card row-card" onClick={() => { haptic('medium'); go('blitz') }}>
        <span className="mode-ico">⚡</span><div><b>Blits</b><small>{BLITZ_N} ta tezkor savol · {BLITZ_TIME} soniyadan</small></div><span className="arrow">›</span>
      </button>
      <div className="mode-card">
        <div className="mode-head"><span className="mode-ico">👥</span><div><b>Jamoa bilan</b><small>Do'stlar bilan Begzodga qarshi · sardor javob beradi</small></div></div>
        <button className="btn primary" disabled={busy} onClick={create}>Xona ochish</button>
        <form className="answer-row" onSubmit={join}>
          <input className="field" value={code} onChange={e => setCode(e.target.value.toUpperCase())} placeholder="Xona kodi" maxLength={8} autoCapitalize="characters" />
          <button className="btn ghost" disabled={busy || code.length < 4}>Kirish</button>
        </form>
        {err && <p className="err">{err}</p>}
      </div>
      <div className="row">
        <button className="btn ghost" onClick={() => go('leaders')}>🏆 Reyting</button>
        <button className="btn ghost" onClick={() => go('submit')}>✍️ Savol yuborish</button>
      </div>
      {admin && <button className="btn ghost big" onClick={() => go('admin')}>⚙️ Admin panel</button>}
    </div>
  )
}

/* ---------------- Ruletka ---------------- */
function Scoreboard({ me, bot, label = 'Begzod', meLabel = 'Siz' }) {
  return (
    <div className="score">
      <div className="side me"><span>{meLabel}</span><b>{me}</b></div>
      <div className="vs">:</div>
      <div className="side bot"><b>{bot}</b><span>{label}</span></div>
    </div>
  )
}

function WheelSvg({ played = [], rotation = 0, spinning = false, highlight = -1 }) {
  const R = 150, C = 160
  const sectors = useMemo(() => Array.from({ length: SECTORS }, (_, i) => {
    const a0 = (i * STEP - STEP / 2 - 90) * Math.PI / 180
    const a1 = (i * STEP + STEP / 2 - 90) * Math.PI / 180
    const am = (i * STEP - 90) * Math.PI / 180
    return {
      i,
      d: `M${C},${C} L${C + R * Math.cos(a0)},${C + R * Math.sin(a0)} A${R},${R} 0 0,1 ${C + R * Math.cos(a1)},${C + R * Math.sin(a1)} Z`,
      tx: C + (R - 22) * Math.cos(am), ty: C + (R - 22) * Math.sin(am),
    }
  }), [])
  return (
    <svg viewBox="0 0 320 320" className="wheel-svg">
      <circle cx={C} cy={C} r={R + 8} fill="#2a2620" stroke="#8b7a55" strokeWidth="3" />
      {sectors.map(s => {
        const st = played[s.i]
        const base = s.i % 2 === 0 ? '#c8231c' : '#141414'
        const fill = st === 'me' ? '#1f7a46' : st === 'bot' ? '#3a3a3a' : base
        return (
          <g key={s.i} className={highlight === s.i ? 'hl' : ''}>
            <path d={s.d} fill={fill} stroke="#e9e1cf" strokeWidth="1.5" opacity={st ? 0.75 : 1} />
            <text x={s.tx} y={s.ty} textAnchor="middle" dominantBaseline="central" className="sector-num">{st === 'me' ? '✓' : st === 'bot' ? '✕' : s.i + 1}</text>
          </g>
        )
      })}
      <circle cx={C} cy={C} r="58" fill="#1a1712" stroke="#8b7a55" strokeWidth="2" />
      <g style={{ transform: `rotate(${rotation}deg)`, transformOrigin: `${C}px ${C}px`, transition: spinning ? 'transform 4.2s cubic-bezier(.12,.72,.15,1)' : 'none' }}>
        <path d={`M${C - 7},${C} L${C},${C - 128} L${C + 7},${C} Z`} fill="#e0261b" />
        <path d={`M${C - 5},${C} L${C},${C + 28} L${C + 5},${C} Z`} fill="#7a1410" />
      </g>
      <circle cx={C} cy={C} r="16" fill="#e0261b" stroke="#f3d27a" strokeWidth="3" />
    </svg>
  )
}

function Roulette({ level, onEnd }) {
  const [played, setPlayed] = useState(Array(SECTORS).fill(null))
  const [score, setScore] = useState({ me: 0, bot: 0 })
  const [sector, setSector] = useState(-1)
  const [q, setQ] = useState(null)
  const [loadErr, setLoadErr] = useState('')

  const onLanded = async (idx) => {
    setSector(idx); setLoadErr('')
    try {
      const r = await api('next', { mode: 'roulette', level })
      if (!r.q) throw new Error('Savollar topilmadi')
      setQ(r.q)
    } catch (e) { setLoadErr(e.message); setSector(-1) }
  }
  const onResult = (ok) => {
    const p = [...played]; p[sector] = ok ? 'me' : 'bot'
    const s = { me: score.me + (ok ? 1 : 0), bot: score.bot + (ok ? 0 : 1) }
    setPlayed(p); setScore(s); setQ(null); setSector(-1)
    if (s.me >= WIN_SCORE || s.bot >= WIN_SCORE) onEnd({ mode: 'roulette', level, me: s.me, bot: s.bot, win: s.me > s.bot })
  }

  return (
    <>
      <Scoreboard {...score} />
      {q ? <TextQuestion key={q.id} n={sector + 1} q={q} onDone={onResult} />
        : <Wheel played={played} onLanded={onLanded} err={loadErr} />}
    </>
  )
}

function Wheel({ played, onLanded, err }) {
  const [rotation, setRotation] = useState(0)
  const [spinning, setSpinning] = useState(false)
  const [landed, setLanded] = useState(-1)
  const timer = useRef()
  useEffect(() => () => clearTimeout(timer.current), [])
  const spin = () => {
    if (spinning) return
    haptic('heavy')
    const target = nextFree(Math.floor(Math.random() * SECTORS), played)
    const curMod = ((rotation % 360) + 360) % 360
    let delta = target * STEP - curMod
    if (delta < 0) delta += 360
    setLanded(-1); setSpinning(true); spinSound(4200)
    setRotation(rotation + (4 + Math.floor(Math.random() * 3)) * 360 + delta)
    timer.current = setTimeout(() => {
      setSpinning(false); setLanded(target); haptic('success')
      timer.current = setTimeout(() => onLanded(target), 900)
    }, 4300)
  }
  const left = played.filter(p => !p).length
  return (
    <div className="wheel-screen">
      <div className="wheel-wrap"><WheelSvg played={played} rotation={rotation} spinning={spinning} highlight={landed} /></div>
      <p className="hint">{err ? `⚠️ ${err}` : landed >= 0 ? `${landed + 1}-savol yuklanmoqda…` : `Qolgan savollar: ${left}`}</p>
      <button className="btn primary big" disabled={spinning || (landed >= 0 && !err)} onClick={spin}>{spinning ? 'Aylanmoqda…' : 'Ruletkani aylantirish'}</button>
    </div>
  )
}

function Picture({ img }) {
  if (!img) return null
  if (img.startsWith('<svg')) return <div className="pic" dangerouslySetInnerHTML={{ __html: img }} />
  if (img.startsWith('/') || img.startsWith('http')) return <div className="photo"><img src={img} alt="" /></div>
  return <div className="emoji-pic">{img}</div>
}

function TextQuestion({ n, q, onDone }) {
  const [val, setVal] = useState('')
  const [left, setLeft] = useState(ANSWER_TIME)
  const [hint, setHint] = useState('')
  const [res, setRes] = useState(null) // {correct, a, comment}
  const [busy, setBusy] = useState(false)
  const inputRef = useRef()

  const submit = useCallback(async () => {
    if (busy || res) return
    setBusy(true)
    try {
      const r = await api('answer', { qid: q.id, answer: val })
      setRes(r); haptic(r.correct ? 'success' : 'error')
      inputRef.current?.blur()
    } catch (e) { setRes({ correct: false, a: '—', comment: e.message }) }
    setBusy(false)
  }, [busy, res, q.id, val])

  useEffect(() => {
    if (res) return
    if (left <= 0) { submit(); return }
    const t = setTimeout(() => setLeft(l => l - 1), 1000)
    if (left <= 10) haptic('light')
    return () => clearTimeout(t)
  }, [left, res])

  useEffect(() => {
    if (left === HINT_AT && !res && !hint) api('hint', { qid: q.id }).then(r => { setHint(r.first); haptic('medium') }).catch(() => {})
  }, [left])

  // Kataklarga yozilgan harflarni joylash
  const typed = useMemo(() => tokenize(val.replace(/[\s-]+/g, '')), [val])
  let k = 0
  const words = q.pattern.map(len => Array.from({ length: len }, () => typed[k++] || ''))
  const total = q.pattern.reduce((a, b) => a + b, 0)

  return (
    <div className="question">
      <div className="q-head">
        <span className="q-num">{n ? `${n}-sektor · ` : ''}{q.cat} · {'★'.repeat(q.level)}</span>
        <span className={`timer ${left <= 10 ? 'danger' : ''}`}>{left}</span>
      </div>
      <div className="bar"><div style={{ width: `${(left / ANSWER_TIME) * 100}%` }} /></div>
      <Picture img={q.img} />
      <p className="q-text">{q.q}</p>

      <div className={`slots ${res ? (res.correct ? 'ok' : 'bad') : ''}`} onClick={() => inputRef.current?.focus()}>
        {words.map((w, wi) => (
          <div className="word" key={wi}>
            {w.map((ch, i) => {
              const isHint = wi === 0 && i === 0 && !ch && hint
              return <span key={i} className={`slot ${ch ? 'filled' : ''} ${isHint ? 'locked' : ''}`}>{ch || (isHint ? hint : '')}</span>
            })}
          </div>
        ))}
      </div>
      <p className="meta">{total} ta belgi{hint ? ` · birinchi harf: ${hint}` : left > HINT_AT ? ` · ${HINT_AT} soniya qolganda birinchi harf ochiladi` : ''}</p>

      {!res ? (
        <form className="answer-row" onSubmit={e => { e.preventDefault(); submit() }}>
          <input ref={inputRef} className="field" value={val} onChange={e => setVal(e.target.value)} placeholder="Javobingizni yozing…"
            autoFocus autoComplete="off" autoCorrect="off" spellCheck="false" enterKeyHint="send" />
          <button className="btn primary" disabled={busy || !val.trim()}>{busy ? '…' : 'Javob'}</button>
        </form>
      ) : (
        <div className="verdict">
          <h3>{res.correct ? "✅ To'g'ri! +1 sizga" : left <= 0 && !val ? '⏱ Vaqt tugadi. +1 Begzodga' : "❌ Noto'g'ri. +1 Begzodga"}</h3>
          {!res.correct && <p className="taunt">😎 <b>Begzod:</b> {taunt(q?.id)}</p>}
          <p>Javob: <b>{res.a}</b></p>
          {res.img_full && <div className="photo full"><img src={res.img_full} alt="" /></div>}
          {res.comment && <div className="izoh"><b>💡 Izoh</b><p>{res.comment}</p></div>}
          <button className="btn primary big" onClick={() => onDone(res.correct)}>Davom etish</button>
        </div>
      )}
    </div>
  )
}

/* ---------------- Blits ---------------- */
function Blitz({ onEnd }) {
  const [i, setI] = useState(0)
  const [q, setQ] = useState(null)
  const [score, setScore] = useState(0)
  const [left, setLeft] = useState(BLITZ_TIME)
  const [picked, setPicked] = useState(null)
  const [res, setRes] = useState(null)
  const [err, setErr] = useState('')

  const load = useCallback(async () => {
    setQ(null); setPicked(null); setRes(null); setLeft(BLITZ_TIME); setErr('')
    try { const r = await api('next', { mode: 'blitz' }); if (!r.q) throw new Error('Savol topilmadi'); setQ(r.q) } catch (e) { setErr(e.message) }
  }, [])
  useEffect(() => { load() }, [load])

  const answer = async (opt) => {
    if (picked !== null || !q) return
    setPicked(opt ?? '')
    let r
    try { r = await api('answer', { qid: q.id, answer: opt ?? '' }) } catch { r = { correct: false, a: '' } }
    setRes(r); haptic(r.correct ? 'success' : 'error')
    const s = score + (r.correct ? 1 : 0)
    setScore(s)
    setTimeout(() => {
      if (i + 1 >= BLITZ_N) onEnd({ mode: 'blitz', level: '1', me: s, bot: BLITZ_N - s, win: s >= Math.ceil(BLITZ_N * 0.7), blitz: true })
      else { setI(i + 1); load() }
    }, r.comment && !r.correct ? 1800 : 1100)
  }

  useEffect(() => {
    if (!q || picked !== null) return
    if (left <= 0) { answer(null); return }
    const t = setTimeout(() => setLeft(l => l - 1), 1000)
    return () => clearTimeout(t)
  }, [left, q, picked])

  return (
    <div className="question blitz">
      <div className="q-head">
        <span className="q-num">⚡ Blits · {i + 1}/{BLITZ_N}</span>
        <span className="pill">✅ {score}</span>
        <span className={`timer ${left <= 3 ? 'danger' : ''}`}>{left}</span>
      </div>
      <div className="bar"><div style={{ width: `${(left / BLITZ_TIME) * 100}%` }} /></div>
      {err && <div className="center"><p>⚠️ {err}</p><button className="btn ghost" onClick={load}>Qayta</button></div>}
      {!q && !err && <div className="center"><div className="spinner" /></div>}
      {q && (
        <>
          <Picture img={q.img} />
          <p className="q-text">{q.q}</p>
          <div className={`options ${q.type === 'yesno' ? 'two' : ''}`}>
            {q.options.map(o => {
              let cls = 'opt'
              if (res) { if (o === res.a) cls += ' right'; else if (o === picked) cls += ' wrong' }
              return <button key={o} className={cls} onClick={() => answer(o)} disabled={picked !== null}>{o}</button>
            })}
          </div>
          {res && !res.correct && res.comment && <p className="comment center-text">{res.comment}</p>}
        </>
      )}
    </div>
  )
}

/* ---------------- Yakun ---------------- */
function End({ res, onHome, onAgain }) {
  const win = res?.win
  useEffect(() => { haptic(win ? 'success' : 'warning') }, [])
  const share = () => {
    const text = res.blitz ? `Zakovat Blits: ${BLITZ_N} tadan ${res.me} ta to'g'ri! ⚡ Sen ham sinab ko'r!` : `Kino Zakovat: Begzod bilan ${res.me}:${res.bot} hisobida ${win ? 'yutdim 🏆' : 'yutqazdim'}. Sen ham sinab ko'r!`
    const url = 'https://t.me/zakovat_ruletka_bot'
    try { tg?.openTelegramLink?.(`https://t.me/share/url?url=${encodeURIComponent(url)}&text=${encodeURIComponent(text)}`) } catch {}
  }
  if (!res) return null
  return (
    <div className="end">
      <div className="trophy">{win ? '🏆' : res.blitz ? '⚡' : '😎'}</div>
      <h2>{res.blitz ? (win ? 'Zo\'r natija!' : 'Yaxshi urinish!') : win ? 'Tabriklaymiz, siz yutdingiz!' : 'Bu safar Begzod yutdi 😎'}</h2>
      <p className="final">{res.blitz ? `${res.me} / ${BLITZ_N}` : `${res.me} : ${res.bot}`}</p>
      <button className="btn primary big" onClick={onAgain}>Yana o'ynash</button>
      <button className="btn ghost big" onClick={onHome}>🏠 Bosh sahifa</button>
      <button className="link" onClick={share}>Natijani ulashish</button>
    </div>
  )
}

/* ---------------- Reyting ---------------- */
function Leaders({ onHome }) {
  const [top, setTop] = useState(null)
  useEffect(() => { api('leaders').then(r => setTop(r.top)).catch(() => setTop([])) }, [])
  return (
    <div className="page">
      <div className="page-head"><button className="link" onClick={onHome}>← Orqaga</button><h2>🏆 Reyting</h2></div>
      {!top ? <div className="center"><div className="spinner" /></div> : top.length === 0 ? <p className="muted">Hali hech kim o'ynamagan.</p> : (
        <ol className="list">
          {top.map((u, i) => <li key={i}><span className="rank">{i + 1}</span><span className="nm">{u.name}</span><span className="muted">{u.wins} g'alaba · {u.correct} ✓</span></li>)}
        </ol>
      )}
    </div>
  )
}

/* ---------------- Admin ---------------- */
function ago(t) {
  if (!t) return '—'
  const m = Math.floor((Date.now() - new Date(t).getTime()) / 60000)
  if (m < 10) return 'hozir'
  if (m < 60) return `${m} daq oldin`
  if (m < 1440) return `${Math.floor(m / 60)} soat oldin`
  return `${Math.floor(m / 1440)} kun oldin`
}

const SEGS = [
  ['old', '🕰 Eski foydalanuvchilar (kecha va undan oldin kirganlar)'],
  ['all', '👥 Hammaga'],
  ['today', '🟢 Oxirgi 24 soatda kirganlar'],
  ['new', '🆕 Bugun yangi qo\'shilganlar'],
  ['inactive3', '💤 3 kundan beri kirmaganlar'],
  ['inactive7', '😴 7 kundan beri kirmaganlar'],
  ['noplay', '🙈 Kirgan, lekin hali o\'ynamaganlar'],
  ['players', '🎮 Kamida 1 marta o\'ynaganlar'],
  ['top', '🏆 Top-20 o\'yinchi'],
]
const TEMPLATES = [
  ['Kinoga o\'tdik', "🎬 Yangilik! Zakovat endi to'liq KINO ZAKOVAT bo'ldi.\n\nEndi barcha savollar faqat kino haqida: filmlar, rejissyorlar, aktyorlar, qahramonlar va kadrlar. Umumiy bilim savollari endi bo'lmaydi.\n\nKinoni yaxshi ko'rsangiz — Begzodni yenga olasizmi? 😎"],
  ['Qaytib keling', "🍿 Sizni sog'indik! Kino Zakovat'da yangi savollar, posterlardan kadrlar va stickman topishmoqlar qo'shildi.\n\nBir aylantirib ko'ring — Begzod hozircha yutyapti 😏"],
  ['Hali o\'ynamaganlarga', "🎡 Siz Kino Zakovat'ga kirgansiz, lekin hali bir marta ham o'ynamadingiz!\n\nRuletkani aylantiring, kino haqidagi savolga javob bering va Begzodni yenging. Bir o'yin 5 daqiqa ham olmaydi 😉"],
]

function Chat() {
  const [list, setList] = useState(null)
  const [open, setOpen] = useState(null)
  const [msgs, setMsgs] = useState([])
  const [text, setText] = useState('')
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState('')
  const endRef = useRef(null)
  const loadList = () => api('chats').then(r => setList(r.chats)).catch(e => setErr(e.message))
  const loadChat = (id) => api('chat', { tg_id: id }).then(r => { setMsgs(r.messages); setTimeout(() => endRef.current?.scrollIntoView(), 50) }).catch(e => setErr(e.message))
  useEffect(() => { loadList(); const t = setInterval(loadList, 15000); return () => clearInterval(t) }, [])
  useEffect(() => { if (!open) return; loadChat(open.tg_id); const t = setInterval(() => loadChat(open.tg_id), 5000); return () => clearInterval(t) }, [open])
  const send = async (e) => {
    e.preventDefault(); if (!text.trim()) return
    setBusy(true); setErr('')
    try { await api('chat_send', { tg_id: open.tg_id, text }); setText(''); haptic('success'); loadChat(open.tg_id); loadList() } catch (x) { setErr(x.message) }
    setBusy(false)
  }
  const unread = (list || []).reduce((a, c) => a + (c.unread || 0), 0)
  return (
    <div className="mode-card chat">
      <h3>💬 Chat {unread > 0 && <span className="badge">{unread}</span>}</h3>
      {err && <p className="err">{err}</p>}
      {!open && (!list ? <div className="spinner" /> : list.length === 0 ? <p className="muted">Hali hech kim botga yozmagan.</p> : (
        <ol className="list small">
          {list.map(c => (
            <li key={c.tg_id} onClick={() => { setOpen(c); setMsgs([]) }} className="click">
              <span className="nm">{c.unread > 0 ? '🔵' : '⚪️'} {c.name || c.tg_id} {c.username && <span className="muted">@{c.username}</span>}<br /><small className="muted">{c.last_admin ? 'Siz: ' : ''}{(c.last_text || '').slice(0, 50)}</small></span>
              <span className="muted">{ago(c.last_at)}{c.unread > 0 ? ` · ${c.unread} yangi` : ''}</span>
            </li>
          ))}
        </ol>
      ))}
      {open && (
        <>
          <p className="notice"><button className="link" onClick={() => { setOpen(null); loadList() }}>← Ro'yxat</button> · <b>{open.name}</b> {open.username && <a href={`https://t.me/${open.username}`}>@{open.username}</a>}</p>
          <div className="thread">
            {msgs.map(m => <div key={m.id} className={`bubble ${m.from_admin ? 'out' : 'in'}`}>{m.text}<small>{new Date(m.created_at).toLocaleString('uz', { hour: '2-digit', minute: '2-digit', day: '2-digit', month: '2-digit' })}</small></div>)}
            <div ref={endRef} />
          </div>
          <form className="answer-row" onSubmit={send}>
            <input className="field" value={text} onChange={e => setText(e.target.value)} placeholder="Javob yozing…" />
            <button className="btn primary" disabled={busy || !text.trim()}>{busy ? '…' : 'Yuborish'}</button>
          </form>
        </>
      )}
    </div>
  )
}

function Broadcast({ target, clearTarget }) {
  const [c, setC] = useState(null)
  const [seg, setSeg] = useState('old')
  const [text, setText] = useState('')
  const [button, setButton] = useState(true)
  const [photo, setPhoto] = useState(true)
  const [busy, setBusy] = useState(false)
  const [out, setOut] = useState('')
  const load = () => api('segments').then(r => setC(r.counts)).catch(() => {})
  useEffect(() => { load() }, [])
  const segment = target ? `user:${target.id}` : seg
  const count = target ? 1 : c?.[seg]
  const send = async () => {
    const go = () => new Promise(res => {
      const m = `Xabar ${count} kishiga yuboriladi. Davom etamizmi?`
      if (tg?.showConfirm) tg.showConfirm(m, res); else res(window.confirm(m))
    })
    if (!text.trim() || !(await go())) return
    setBusy(true); setOut('')
    try {
      const r = await api('broadcast', { segment, text, button, photo })
      setOut(`✅ Yuborildi: ${r.sent} ta${r.failed ? ` · yetib bormadi: ${r.failed} ta (botni bloklagan yoki /start bosmagan)` : ''}`)
      haptic('success'); load()
    } catch (e) { setOut('⚠️ ' + e.message) }
    setBusy(false)
  }
  return (
    <div className="mode-card" id="bc">
      <h3>📣 Xabar yuborish</h3>
      {target
        ? <p className="notice">Faqat: <b>{target.name}</b> <button className="link" onClick={clearTarget}>✕ bekor</button></p>
        : <select className="field" value={seg} onChange={e => setSeg(e.target.value)}>
            {SEGS.map(([k, t]) => <option key={k} value={k}>{t}{c ? ` — ${c[k]} ta` : ''}</option>)}
          </select>}
      <div className="chips">{TEMPLATES.map(([t, v]) => <button key={t} type="button" className="vchip" onClick={() => setText(v)}>{t}</button>)}</div>
      <textarea className="field" rows="6" placeholder="Xabar matni…" value={text} onChange={e => setText(e.target.value)} />
      <label className="chk"><input type="checkbox" checked={photo} onChange={e => setPhoto(e.target.checked)} /> Afisha rasmi bilan</label>
      <label className="chk"><input type="checkbox" checked={button} onChange={e => setButton(e.target.checked)} /> «🎬 O'ynash» tugmasi</label>
      <button className="btn primary big" disabled={busy || !text.trim() || !count} onClick={send}>{busy ? 'Yuborilmoqda…' : `Yuborish (${count ?? '…'} kishi)`}</button>
      {out && <p className="muted">{out}</p>}
      {c?.history?.length > 0 && <>
        <p className="muted"><b>Oxirgi yuborilganlar:</b></p>
        <ol className="list small">{c.history.map(h => <li key={h.id}><span className="nm">{h.text.slice(0, 40)}…</span><span className="muted">{h.segment} · {h.sent}/{h.sent + h.failed} · {ago(h.created_at)}</span></li>)}</ol>
      </>}
    </div>
  )
}

export function Admin({ onHome, site }) {
  const [s, setS] = useState(null)
  const [err, setErr] = useState('')
  const [form, setForm] = useState({ type: 'text', q: '', a: '', alts: '', wrong: '', level: '2', cat: '' })
  const [msg, setMsg] = useState('')
  const [target, setTarget] = useState(null)
  const load = () => api('admin').then(r => setS(r.stats)).catch(e => setErr(e.message))
  useEffect(() => { load() }, [])
  const add = async (e) => {
    e.preventDefault(); setMsg('')
    try {
      const r = await api('add_question', { item: { ...form, alts: form.alts.split(',').map(x => x.trim()).filter(Boolean), wrong: form.wrong.split(',').map(x => x.trim()).filter(Boolean) } })
      setMsg(r.added ? '✅ Qo\'shildi' : 'Bu savol allaqachon bor'); setForm({ ...form, q: '', a: '', alts: '', wrong: '' }); load()
    } catch (x) { setMsg('⚠️ ' + x.message) }
  }
  const f = k => ({ value: form[k], onChange: e => setForm({ ...form, [k]: e.target.value }) })
  return (
    <div className="page">
      <div className="page-head"><button className="link" onClick={onHome}>{site ? '⎋ Chiqish' : '← Orqaga'}</button><h2>⚙️ Kino Zakovat — Admin</h2></div>
      {err && <p className="err">{err}</p>}
      <Chat />
      {s && (
        <>
          <button className="btn ghost" onClick={load}>🔄 Yangilash</button>
          <div className="stats">
            <div><b>{s.online}</b><span>🟢 hozir onlayn</span></div>
            <div><b>{s.users_today}</b><span>24 soatda kirgan</span></div>
            <div><b>{s.new_today}</b><span>bugun yangi</span></div>
          </div>
          <div className="stats">
            <div><b>{s.users}</b><span>jami odam</span></div>
            <div><b>{s.games_today}</b><span>bugungi o'yin</span></div>
            <div><b>{s.rooms_active}</b><span>faol jamoa xonasi</span></div>
          </div>
          <div className="stats">
            <div><b>{s.games}</b><span>jami o'yin</span></div>
            <div><b>{s.answers}</b><span>javob</span></div>
            <div><b>{s.questions_total}</b><span>savol</span></div>
          </div>
          <h3>Foydalanuvchilar (oxirgi faollik bo'yicha)</h3>
          <ol className="list small">
            {s.recent.map(u => (
              <li key={u.tg_id}><span className="nm">{ago(u.last_seen) === 'hozir' ? '🟢' : '⚪️'} {u.name || '—'} {u.tg_username && <a className="muted" href={`https://t.me/${u.tg_username}`}>@{u.tg_username}</a>}</span><span className="muted">{ago(u.last_seen)} · {u.games} o'yin · {u.correct}/{u.answered} <button className="link" onClick={() => { setTarget({ id: u.tg_id, name: u.name }); document.getElementById('bc')?.scrollIntoView({ behavior: 'smooth' }) }}>✉️</button></span></li>
            ))}
          </ol>
          <h3>Oxirgi o'yinlar</h3>
          <ol className="list small">
            {(s.recent_games || []).map((g, i) => (
              <li key={i}><span className="nm">{g.name || '—'} <span className="muted">{g.mode === 'blitz' ? '⚡ Blits' : g.mode === 'team' ? '👥 Jamoa' : '🎡 Ruletka'}</span></span><span className="muted">{g.me}:{g.bot} · {ago(g.created_at)}</span></li>
            ))}
          </ol>
        </>
      )}
      <Broadcast target={target} clearTarget={() => setTarget(null)} />
      <Submissions />
      <h3>Savol qo'shish</h3>
      <form className="admin-form" onSubmit={add}>
        <div className="seg">
          {[['text', 'Ochiq'], ['choice', 'Variantli'], ['yesno', 'Ha/Yo\'q']].map(([k, t]) => <button type="button" key={k} className={form.type === k ? 'on' : ''} onClick={() => setForm({ ...form, type: k, a: k === 'yesno' ? 'Ha' : '' })}>{t}</button>)}
        </div>
        <textarea className="field" rows="3" placeholder="Savol matni" {...f('q')} />
        {form.type === 'yesno'
          ? <div className="seg">{['Ha', 'Yo\'q'].map(v => <button type="button" key={v} className={form.a === v ? 'on' : ''} onClick={() => setForm({ ...form, a: v })}>{v}</button>)}</div>
          : <input className="field" placeholder="To'g'ri javob" {...f('a')} />}
        {form.type === 'text' && <input className="field" placeholder="Muqobil javoblar (vergul bilan)" {...f('alts')} />}
        {form.type === 'choice' && <input className="field" placeholder="3 ta noto'g'ri variant (vergul bilan)" {...f('wrong')} />}
        <div className="seg">{LEVELS.slice(0, 3).map(([k, t]) => <button type="button" key={k} className={form.level === k ? 'on' : ''} onClick={() => setForm({ ...form, level: k })}>{t}</button>)}</div>
        <input className="field" placeholder="Mavzu (masalan: Tarix)" {...f('cat')} />
        <button className="btn primary big">Qo'shish</button>
        {msg && <p className="muted">{msg}</p>}
      </form>
    </div>
  )
}

/* ---------------- Jamoa rejimi ---------------- */
function Team({ code, me, onHome }) {
  const [room, setRoom] = useState(null)
  const [err, setErr] = useState('')
  const [, tick] = useState(0)
  const offset = useRef(0)
  const lastRound = useRef(-1)
  const [rotation, setRotation] = useState(0)
  const [spinning, setSpinning] = useState(false)
  const [answer, setAnswer] = useState('')
  const [version, setVersion] = useState('')
  const [busy, setBusy] = useState(false)

  const load = useCallback(async () => {
    try {
      const r = await api('room_state', { code })
      offset.current = r.room.now - Date.now()
      setRoom(r.room); setErr('')
    } catch (e) { setErr(e.message) }
  }, [code])

  useEffect(() => {
    api('room_join', { code }).catch(e => setErr(e.message)).finally(load)
    const t = setInterval(load, 1500)
    const c = setInterval(() => tick(x => x + 1), 500)
    return () => { clearInterval(t); clearInterval(c) }
  }, [code, load])

  const st = room?.state
  const now = Date.now() + offset.current

  // Har yangi raundda ruletkani aylantirish animatsiyasi
  useEffect(() => {
    if (!st || st.phase !== 'question' || st.round === lastRound.current) return
    lastRound.current = st.round
    setAnswer(''); setVersion('')
    const target = st.sector * STEP
    setRotation(r => { const cur = ((r % 360) + 360) % 360; let d = target - cur; if (d < 0) d += 360; return r + 5 * 360 + d })
    if (now - st.spinAt < 4500) { setSpinning(true); haptic('heavy'); spinSound(Math.max(600, 4200 - (now - st.spinAt))); setTimeout(() => { setSpinning(false); haptic('success') }, 4300) }
  }, [st?.round, st?.phase])

  const act = async (action, data = {}) => {
    setBusy(true)
    try { await api(action, { code, ...data }); await load() } catch (e) { setErr(e.message) }
    setBusy(false)
  }

  const invite = () => {
    const link = `https://t.me/zakovat_ruletka_bot?start=room_${code}`
    const text = `🎡 Zakovat! Jamoamga qo'shil — Begzodga qarshi o'ynaymiz. Xona kodi: ${code}`
    try { tg?.openTelegramLink?.(`https://t.me/share/url?url=${encodeURIComponent(link)}&text=${encodeURIComponent(text)}`) } catch {}
    try { navigator.clipboard?.writeText(link) } catch {}
  }

  if (!room) return <div className="center">{err ? <><p>⚠️ {err}</p><button className="btn ghost" onClick={onHome}>Bosh sahifa</button></> : <div className="spinner" />}</div>
  const isHost = room.isHost
  const showQ = st.phase === 'question' && !spinning && now - st.spinAt >= 4800
  const left = st.deadline ? Math.max(0, Math.ceil((st.deadline - now) / 1000)) : 0
  const hostName = room.members.find(m => String(m.id) === String(room.host))?.name || 'Sardor'

  return (
    <div className="team">
      <Scoreboard me={st.me} bot={st.bot} meLabel="Jamoa" />
      <div className="team-bar">
        <span className="pill">🔑 {code}</span>
        <span className="muted">👥 {room.members.filter(m => m.online).length}/{room.members.length} onlayn · sardor: {hostName}</span>
      </div>

      {st.phase === 'lobby' && (
        <div className="page">
          <div className="izoh"><b>Jamoa qanday o'ynaydi?</b><p>Hammangiz bitta jamoa bo'lib Begzodga qarshi o'ynaysiz. Har kim o'z versiyasini yozadi, yakuniy javobni sardor yuboradi. Maslahatlashish uchun Telegram guruhida ovozli chat oching 🎙. {WIN_SCORE} ball to'plagan tomon yutadi.</p></div>
          <button className="btn ghost big" onClick={invite}>📨 Do'stlarni taklif qilish</button>
          <ol className="list small">{room.members.map(m => <li key={m.id}><span className="nm">{m.online ? '🟢' : '⚪️'} {m.name}</span>{String(m.id) === String(room.host) && <span className="muted">sardor</span>}</li>)}</ol>
          {isHost ? <button className="btn primary big" disabled={busy} onClick={() => act('room_spin')}>🎡 O'yinni boshlash</button>
            : <p className="hint center-text">Sardor o'yinni boshlashini kuting…</p>}
        </div>
      )}

      {(st.phase === 'wheel' || (st.phase === 'question' && !showQ)) && (
        <div className="wheel-screen">
          <div className="wheel-wrap"><WheelSvg played={st.played} rotation={rotation} spinning={spinning} highlight={st.phase === 'question' && !spinning ? st.sector : -1} /></div>
          {st.phase === 'wheel' && (isHost
            ? <button className="btn primary big" disabled={busy} onClick={() => act('room_spin')}>Ruletkani aylantirish</button>
            : <p className="hint">Sardor ruletkani aylantiradi…</p>)}
          {st.phase === 'question' && <p className="hint">{st.sector + 1}-sektor!</p>}
        </div>
      )}

      {showQ && st.q && (
        <div className="question">
          <div className="q-head">
            <span className="q-num">{st.sector + 1}-sektor · {st.q.cat}</span>
            <span className={`timer ${left <= 10 ? 'danger' : ''}`}>{left}</span>
          </div>
          <div className="bar"><div style={{ width: `${Math.min(100, (left / 45) * 100)}%` }} /></div>
          <Picture img={st.q.img} />
          <p className="q-text">{st.q.q}</p>
          <p className="meta">{st.q.pattern?.reduce((a, b) => a + b, 0)} ta belgi ({st.q.pattern?.join(' + ')}){st.hint ? ` · birinchi harf: ${st.hint}` : ''}</p>

          <div className="versions">
            <b>Versiyalar</b>
            {room.versions.length === 0 && <p className="muted">Hali versiya yo'q</p>}
            <div className="chips">{room.versions.map(v => <button key={v.id} className="vchip" onClick={() => isHost && setAnswer(v.text)}><small>{v.name}:</small> {v.text}</button>)}</div>
            <form className="answer-row" onSubmit={e => { e.preventDefault(); if (version.trim()) { act('room_version', { text: version }); setVersion('') } }}>
              <input className="field" value={version} onChange={e => setVersion(e.target.value)} placeholder="Versiyangiz…" autoComplete="off" />
              <button className="btn ghost">Taklif</button>
            </form>
          </div>

          {isHost ? (
            <form className="answer-row" onSubmit={e => { e.preventDefault(); act('room_answer', { answer }) }}>
              <input className="field" value={answer} onChange={e => setAnswer(e.target.value)} placeholder="Yakuniy javob (sardor)" autoComplete="off" />
              <button className="btn primary" disabled={busy || !answer.trim()}>Javob</button>
            </form>
          ) : <p className="muted center-text">Yakuniy javobni sardor ({hostName}) yuboradi</p>}
        </div>
      )}

      {st.phase === 'result' && st.result && (
        <div className="verdict">
          <h3>{st.result.correct ? "✅ To'g'ri! +1 jamoaga" : st.result.timeout ? '⏱ Vaqt tugadi. +1 Begzodga' : "❌ Noto'g'ri. +1 Begzodga"}</h3>
          {!st.result.correct && <p className="taunt">😎 <b>Begzod:</b> {taunt(st.round)}</p>}
          {st.q && <p className="q-text small">{st.q.q}</p>}
          {!st.result.correct && st.result.given && <p className="muted">Jamoa javobi: {st.result.given}</p>}
          <p>To'g'ri javob: <b>{st.result.a}</b></p>
          {st.result.img_full && <div className="photo full"><img src={st.result.img_full} alt="" /></div>}
          {st.result.comment && <div className="izoh"><b>💡 Izoh</b><p>{st.result.comment}</p></div>}
          {isHost ? <button className="btn primary big" disabled={busy} onClick={() => act('room_next')}>Davom etish</button> : <p className="hint">Sardor davom ettiradi…</p>}
        </div>
      )}

      {st.phase === 'end' && (
        <div className="end">
          <div className="trophy">{st.me > st.bot ? '🏆' : '😎'}</div>
          <h2>{st.me > st.bot ? 'Jamoa yutdi!' : 'Bu safar Begzod yutdi 😎'}</h2>
          <p className="final">{st.me} : {st.bot}</p>
          {isHost && <button className="btn primary big" onClick={() => act('room_restart')}>Yana o'ynash</button>}
          <button className="btn ghost big" onClick={onHome}>🏠 Bosh sahifa</button>
        </div>
      )}
      {err && <p className="err">{err}</p>}
    </div>
  )
}

/* ---------------- Savol yuborish ---------------- */
function Submit({ onHome }) {
  const [f, setF] = useState({ q: '', a: '', alts: '', comment: '' })
  const [msg, setMsg] = useState('')
  const [busy, setBusy] = useState(false)
  const send = async (e) => {
    e.preventDefault(); setBusy(true); setMsg('')
    try { await api('submit', f); setMsg('✅ Rahmat! Savolingiz moderatsiyaga yuborildi. Tasdiqlansa, o\'yinda muallif ismingiz bilan chiqadi.'); setF({ q: '', a: '', alts: '', comment: '' }); haptic('success') }
    catch (x) { setMsg('⚠️ ' + x.message) }
    setBusy(false)
  }
  const b = k => ({ value: f[k], onChange: e => setF({ ...f, [k]: e.target.value }) })
  return (
    <div className="page">
      <div className="page-head"><button className="link" onClick={onHome}>← Orqaga</button><h2>✍️ Savol yuborish</h2></div>
      <div className="izoh"><b>Yaxshi savol qanday bo'ladi?</b><p>Savol kino haqida bo'lsin: javob — film nomi, rejissyor, aktyor, personaj, filmdagi joy yoki buyum, yoki kino atamasi. Javobni yodlab emas, o'ylab topish mumkin bo'lsin; kalit so'zni ALFA, IKS kabi so'z bilan almashtirishingiz mumkin. Izohda nega aynan shu javob ekanini tushuntiring.</p></div>
      <form className="admin-form" onSubmit={send}>
        <textarea className="field" rows="6" placeholder="Savol matni" {...b('q')} />
        <input className="field" placeholder="To'g'ri javob" {...b('a')} />
        <input className="field" placeholder="Qabul qilinadigan boshqa javoblar (vergul bilan)" {...b('alts')} />
        <textarea className="field" rows="3" placeholder="Izoh: nega aynan shu javob?" {...b('comment')} />
        <button className="btn primary big" disabled={busy}>Yuborish</button>
        {msg && <p className="muted">{msg}</p>}
      </form>
    </div>
  )
}

function Submissions() {
  const [items, setItems] = useState(null)
  const [lvl, setLvl] = useState({})
  const load = () => api('submissions').then(r => setItems(r.items)).catch(() => setItems([]))
  useEffect(() => { load() }, [])
  const decide = async (id, approve) => { await api('decide', { id, approve, level: lvl[id] || 2 }).catch(() => {}); load() }
  if (!items) return null
  return (
    <>
      <h3>Yuborilgan savollar ({items.length})</h3>
      {items.length === 0 && <p className="muted">Yangi savol yo'q.</p>}
      {items.map(it => (
        <div key={it.id} className="mode-card">
          <small className="muted">{it.name}</small>
          <p className="q-text small">{it.q}</p>
          <p>Javob: <b>{it.a}</b>{it.alts?.length ? <span className="muted"> ({it.alts.join(', ')})</span> : null}</p>
          {it.comment && <p className="muted">💡 {it.comment}</p>}
          <div className="seg">{LEVELS.slice(0, 3).map(([k, t]) => <button key={k} type="button" className={(lvl[it.id] || '2') === k ? 'on' : ''} onClick={() => setLvl({ ...lvl, [it.id]: k })}>{t}</button>)}</div>
          <div className="row"><button className="btn ghost" onClick={() => decide(it.id, false)}>❌ Rad etish</button><button className="btn primary" onClick={() => decide(it.id, true)}>✅ Qabul</button></div>
        </div>
      ))}
    </>
  )
}
