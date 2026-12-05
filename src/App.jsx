import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { SECTORS, WIN_SCORE, ANSWER_TIME, HINT_AT, tokenize, nextFree, haptic, tg } from './game.js'
import { api } from './api.js'

const STEP = 360 / SECTORS
const BLITZ_N = 10, BLITZ_TIME = 12
const LEVELS = [['1', 'Oson'], ['2', "O'rta"], ['3', 'Qiyin'], ['mix', 'Aralash']]

export default function App() {
  const [screen, setScreen] = useState('loading')
  const [user, setUser] = useState(null)
  const [admin, setAdmin] = useState(false)
  const [error, setError] = useState('')
  const [level, setLevel] = useState(() => { try { return localStorage.getItem('zk_level') || 'mix' } catch { return 'mix' } })
  const [last, setLast] = useState(null) // oxirgi o'yin natijasi
  const inGame = screen === 'roulette' || screen === 'blitz'

  useEffect(() => {
    try { tg?.ready(); tg?.expand(); tg?.setHeaderColor?.('#0b0b0f'); tg?.setBackgroundColor?.('#0b0b0f'); tg?.disableVerticalSwipes?.() } catch {}
    api('me').then(r => { setUser(r.user); setAdmin(r.admin); setScreen(r.user?.name ? 'home' : 'register') })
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
      {screen === 'register' && <Register user={user} onDone={u => { setUser(u); setScreen('home') }} />}
      {screen === 'home' && (
        <Home user={user} admin={admin} level={level}
          setLevel={l => { setLevel(l); try { localStorage.setItem('zk_level', l) } catch {} }}
          go={setScreen} />
      )}
      {inGame && <TopBar onExit={() => tg?.showConfirm ? tg.showConfirm("O'yindan chiqasizmi?", ok => ok && goHome()) : goHome()} />}
      {screen === 'roulette' && <Roulette level={level} onEnd={finished} />}
      {screen === 'blitz' && <Blitz onEnd={finished} />}
      {screen === 'end' && <End res={last} onHome={goHome} onAgain={() => setScreen(last?.mode || 'roulette')} />}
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
function Home({ user, admin, level, setLevel, go }) {
  return (
    <div className="home">
      <div className="logo">ZAKOVAT</div>
      <p className="tag">Intellektual o'yin</p>
      <p className="hello">Salom, {user?.name}!</p>
      <div className="stats">
        <div><b>{user?.games || 0}</b><span>o'yin</span></div>
        <div><b>{user?.wins || 0}</b><span>g'alaba</span></div>
        <div><b>{user?.correct || 0}</b><span>to'g'ri javob</span></div>
      </div>

      <div className="mode-card">
        <div className="mode-head"><span className="mode-ico">🎡</span><div><b>Ruletka</b><small>15 sektor · {WIN_SCORE} ballgacha · Siz vs Bot</small></div></div>
        <div className="seg">
          {LEVELS.map(([k, t]) => <button key={k} className={level === k ? 'on' : ''} onClick={() => { haptic('light'); setLevel(k) }}>{t}</button>)}
        </div>
        <button className="btn primary big" onClick={() => { haptic('medium'); go('roulette') }}>Boshlash</button>
      </div>

      <button className="mode-card row-card" onClick={() => { haptic('medium'); go('blitz') }}>
        <span className="mode-ico">⚡</span><div><b>Blits</b><small>{BLITZ_N} ta tezkor savol · {BLITZ_TIME} soniyadan</small></div><span className="arrow">›</span>
      </button>
      <div className="mode-card row-card disabled">
        <span className="mode-ico">🔔</span><div><b>Brein-ring</b><small>Guruh bilan · tez kunda</small></div>
      </div>
      <div className="row">
        <button className="btn ghost" onClick={() => go('leaders')}>🏆 Reyting</button>
        {admin && <button className="btn ghost" onClick={() => go('admin')}>⚙️ Admin</button>}
      </div>
    </div>
  )
}

/* ---------------- Ruletka ---------------- */
function Scoreboard({ me, bot, label = 'Bot' }) {
  return (
    <div className="score">
      <div className="side me"><span>Siz</span><b>{me}</b></div>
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
    setLanded(-1); setSpinning(true)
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
          <h3>{res.correct ? "✅ To'g'ri! +1 sizga" : left <= 0 && !val ? '⏱ Vaqt tugadi. +1 Botga' : "❌ Noto'g'ri. +1 Botga"}</h3>
          <p>Javob: <b>{res.a}</b></p>
          {res.comment && <p className="comment">{res.comment}</p>}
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
    const text = res.blitz ? `Zakovat Blits: ${BLITZ_N} tadan ${res.me} ta to'g'ri! ⚡ Sen ham sinab ko'r!` : `Zakovat: Bot bilan ${res.me}:${res.bot} hisobida ${win ? 'yutdim 🏆' : 'yutqazdim'}. Sen ham sinab ko'r!`
    const url = 'https://t.me/zakovat_ruletka_bot'
    try { tg?.openTelegramLink?.(`https://t.me/share/url?url=${encodeURIComponent(url)}&text=${encodeURIComponent(text)}`) } catch {}
  }
  if (!res) return null
  return (
    <div className="end">
      <div className="trophy">{win ? '🏆' : res.blitz ? '⚡' : '🤖'}</div>
      <h2>{res.blitz ? (win ? 'Zo\'r natija!' : 'Yaxshi urinish!') : win ? 'Tabriklaymiz, siz yutdingiz!' : 'Bu safar Bot yutdi'}</h2>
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
function Admin({ onHome }) {
  const [s, setS] = useState(null)
  const [err, setErr] = useState('')
  const [form, setForm] = useState({ type: 'text', q: '', a: '', alts: '', wrong: '', level: '2', cat: '' })
  const [msg, setMsg] = useState('')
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
      <div className="page-head"><button className="link" onClick={onHome}>← Orqaga</button><h2>⚙️ Admin</h2></div>
      {err && <p className="err">{err}</p>}
      {s && (
        <>
          <div className="stats">
            <div><b>{s.users}</b><span>foydalanuvchi</span></div>
            <div><b>{s.users_today}</b><span>24 soatda</span></div>
            <div><b>{s.games}</b><span>o'yin</span></div>
          </div>
          <div className="stats">
            <div><b>{s.questions_total}</b><span>savol</span></div>
            <div><b>{s.answers}</b><span>javob</span></div>
          </div>
          <h3>Oxirgi foydalanuvchilar</h3>
          <ol className="list small">
            {s.recent.map(u => (
              <li key={u.tg_id}><span className="nm">{u.name || '—'} {u.tg_username && <span className="muted">@{u.tg_username}</span>}</span><span className="muted">{u.games} o'yin · {u.correct}/{u.answered}</span></li>
            ))}
          </ol>
        </>
      )}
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
