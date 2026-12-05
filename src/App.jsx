import { useEffect, useMemo, useRef, useState } from 'react'
import { QUESTIONS } from './questions.js'
import {
  SECTORS, WIN_SCORE, ANSWER_TIME, HINT_AT,
  tokenize, makeBank, pickQuestions, markSeen, nextFree, haptic, tg,
} from './game.js'

const STEP = 360 / SECTORS

export default function App() {
  const [screen, setScreen] = useState('home') // home | wheel | question | end
  const [qs, setQs] = useState([])
  const [played, setPlayed] = useState(Array(SECTORS).fill(null)) // null | 'me' | 'bot'
  const [score, setScore] = useState({ me: 0, bot: 0 })
  const [current, setCurrent] = useState(null)

  useEffect(() => {
    try {
      tg?.ready(); tg?.expand()
      tg?.setHeaderColor?.('#0b0b0f'); tg?.setBackgroundColor?.('#0b0b0f')
    } catch {}
  }, [])

  const start = () => {
    haptic('medium')
    setQs(pickQuestions(QUESTIONS))
    setPlayed(Array(SECTORS).fill(null))
    setScore({ me: 0, bot: 0 })
    setScreen('wheel')
  }

  const onLanded = (idx) => { setCurrent(idx); setScreen('question') }

  const onResult = (ok) => {
    markSeen(qs[current].id)
    const nextPlayed = [...played]; nextPlayed[current] = ok ? 'me' : 'bot'
    const next = { me: score.me + (ok ? 1 : 0), bot: score.bot + (ok ? 0 : 1) }
    setPlayed(nextPlayed); setScore(next)
    if (next.me >= WIN_SCORE || next.bot >= WIN_SCORE) setScreen('end')
    else setScreen('wheel')
  }

  return (
    <div className="app">
      {screen === 'home' && <Home onStart={start} />}
      {screen !== 'home' && <Scoreboard score={score} />}
      {screen === 'wheel' && <Wheel played={played} onLanded={onLanded} />}
      {screen === 'question' && (
        <Question key={current} n={current + 1} item={qs[current]} onDone={onResult} />
      )}
      {screen === 'end' && <End score={score} onRestart={start} />}
    </div>
  )
}

function Home({ onStart }) {
  const name = tg?.initDataUnsafe?.user?.first_name
  return (
    <div className="home">
      <div className="logo">ZAKOVAT</div>
      <p className="tag">Intellektual o'yin</p>
      {name && <p className="hello">Salom, {name}!</p>}
      <MiniWheel />
      <div className="rules">
        <div>🎡 Ruletkada <b>{SECTORS}</b> ta savol</div>
        <div>⏱ Har biriga <b>{ANSWER_TIME}</b> soniya</div>
        <div>✅ Topsangiz — sizga 1 ball, topolmasangiz — Botga</div>
        <div>🏆 <b>{WIN_SCORE}</b> ball to'plagan g'olib</div>
      </div>
      <button className="btn primary big" onClick={onStart}>O'yinni boshlash</button>
      <div className="modes">
        <span className="chip on">Ruletka</span>
        <span className="chip">Blits · tez kunda</span>
        <span className="chip">Brein-ring · tez kunda</span>
      </div>
    </div>
  )
}

function Scoreboard({ score }) {
  return (
    <div className="score">
      <div className="side me"><span>Siz</span><b>{score.me}</b></div>
      <div className="vs">:</div>
      <div className="side bot"><b>{score.bot}</b><span>Bot</span></div>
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
            <text x={s.tx} y={s.ty} textAnchor="middle" dominantBaseline="central"
              className="sector-num">{st === 'me' ? '✓' : st === 'bot' ? '✕' : s.i + 1}</text>
          </g>
        )
      })}
      <circle cx={C} cy={C} r="58" fill="#1a1712" stroke="#8b7a55" strokeWidth="2" />
      <g style={{ transform: `rotate(${rotation}deg)`, transformOrigin: `${C}px ${C}px`,
        transition: spinning ? 'transform 4.2s cubic-bezier(.12,.72,.15,1)' : 'none' }}>
        <path d={`M${C - 7},${C} L${C},${C - 128} L${C + 7},${C} Z`} fill="#e0261b" />
        <path d={`M${C - 5},${C} L${C},${C + 28} L${C + 5},${C} Z`} fill="#7a1410" />
      </g>
      <circle cx={C} cy={C} r="16" fill="#e0261b" stroke="#f3d27a" strokeWidth="3" />
    </svg>
  )
}

function MiniWheel() {
  return <div className="mini"><WheelSvg rotation={40} /></div>
}

function Wheel({ played, onLanded }) {
  const [rotation, setRotation] = useState(0)
  const [spinning, setSpinning] = useState(false)
  const [landed, setLanded] = useState(-1)
  const timer = useRef()

  useEffect(() => () => clearTimeout(timer.current), [])

  const spin = () => {
    if (spinning) return
    haptic('heavy')
    const raw = Math.floor(Math.random() * SECTORS)
    const target = nextFree(raw, played)
    const curMod = ((rotation % 360) + 360) % 360
    let delta = target * STEP - curMod
    if (delta < 0) delta += 360
    const turns = 4 + Math.floor(Math.random() * 3)
    setLanded(-1)
    setSpinning(true)
    setRotation(rotation + turns * 360 + delta)
    timer.current = setTimeout(() => {
      setSpinning(false); setLanded(target); haptic('success')
      timer.current = setTimeout(() => onLanded(target), 1100)
    }, 4300)
  }

  const left = played.filter(p => !p).length
  return (
    <div className="wheel-screen">
      <div className={`wheel-wrap ${spinning ? 'spin' : ''}`}>
        <WheelSvg played={played} rotation={rotation} spinning={spinning} highlight={landed} />
      </div>
      <p className="hint">{landed >= 0 ? `${landed + 1}-savol!` : `Qolgan savollar: ${left}`}</p>
      <button className="btn primary big" disabled={spinning || landed >= 0} onClick={spin}>
        {spinning ? 'Aylanmoqda…' : 'Ruletkani aylantirish'}
      </button>
    </div>
  )
}

function Question({ n, item, onDone }) {
  const tokens = useMemo(() => tokenize(item.a), [item])
  const [bank, setBank] = useState(() => makeBank(tokens))
  const [slots, setSlots] = useState(() => tokens.map(() => null)) // {bankId, ch, locked}
  const [left, setLeft] = useState(ANSWER_TIME)
  const [result, setResult] = useState(null) // null | true | false
  const [shake, setShake] = useState(false)

  // taymer
  useEffect(() => {
    if (result !== null) return
    if (left <= 0) { finish(); return }
    const t = setTimeout(() => setLeft(l => l - 1), 1000)
    if (left <= 10) haptic('light')
    return () => clearTimeout(t)
  }, [left, result])

  // yordam: bitta harfni ochish
  useEffect(() => {
    if (left !== HINT_AT || result !== null || tokens.length < 3) return
    const candidates = tokens.map((_, i) => i).filter(i => !slots[i]?.locked)
    const pos = candidates[Math.floor(Math.random() * candidates.length)]
    const ch = tokens[pos]
    const b = bank.map(x => ({ ...x }))
    const s = [...slots]
    // o'sha katakda boshqa harf bo'lsa — bankka qaytaramiz
    if (s[pos]) { const o = b.find(x => x.id === s[pos].bankId); if (o) o.used = false; s[pos] = null }
    let src = b.find(x => !x.used && x.ch === ch)
    if (!src) {
      // kerakli harf boshqa katakda turibdi — o'sha katakni bo'shatamiz
      const k = s.findIndex((x, i) => i !== pos && x && !x.locked && x.ch === ch)
      if (k >= 0) { src = b.find(x => x.id === s[k].bankId); s[k] = null }
    }
    if (src) src.used = true
    s[pos] = { bankId: src?.id ?? -1, ch, locked: true }
    setBank(b); setSlots(s)
    haptic('medium')
  }, [left])

  const pick = (b) => {
    if (result !== null || b.used) return
    const pos = slots.findIndex(s => !s)
    if (pos < 0) return
    haptic('light')
    setBank(prev => prev.map(x => x.id === b.id ? { ...x, used: true } : x))
    setSlots(prev => { const c = [...prev]; c[pos] = { bankId: b.id, ch: b.ch, locked: false }; return c })
  }

  const unpick = (i) => {
    const s = slots[i]
    if (result !== null || !s || s.locked) return
    haptic('light')
    setBank(prev => prev.map(x => x.id === s.bankId ? { ...x, used: false } : x))
    setSlots(prev => { const c = [...prev]; c[i] = null; return c })
  }

  const clearAll = () => {
    if (result !== null) return
    const ids = slots.filter(s => s && !s.locked).map(s => s.bankId)
    setBank(prev => prev.map(x => ids.includes(x.id) ? { ...x, used: false } : x))
    setSlots(prev => prev.map(s => (s && s.locked ? s : null)))
  }

  function finish() {
    const ok = slots.every((s, i) => s && s.ch === tokens[i])
    setResult(ok)
    haptic(ok ? 'success' : 'error')
    if (!ok) { setShake(true); setTimeout(() => setShake(false), 500) }
  }

  const full = slots.every(Boolean)
  const pct = (left / ANSWER_TIME) * 100

  return (
    <div className="question">
      <div className="q-head">
        <span className="q-num">{n}-sektor · {item.t}</span>
        <span className={`timer ${left <= 10 ? 'danger' : ''}`}>{left}</span>
      </div>
      <div className="bar"><div style={{ width: `${pct}%` }} /></div>
      <p className="q-text">{item.q}</p>

      <div className={`slots ${shake ? 'shake' : ''} ${result === true ? 'ok' : ''} ${result === false ? 'bad' : ''}`}>
        {tokens.map((t, i) => {
          const s = slots[i]
          const show = result === false ? t : s?.ch
          return (
            <button key={i} className={`slot ${s?.locked ? 'locked' : ''} ${s ? 'filled' : ''}`}
              onClick={() => unpick(i)}>{show || ''}</button>
          )
        })}
      </div>
      <p className="meta">{tokens.length} ta harf{left > HINT_AT && result === null ? ` · ${HINT_AT} soniya qolganda bitta harf ochiladi` : ''}</p>

      {result === null ? (
        <>
          <div className="bank">
            {bank.map(b => (
              <button key={b.id} className={`key ${b.used ? 'used' : ''}`} onClick={() => pick(b)}>{b.ch}</button>
            ))}
          </div>
          <div className="row">
            <button className="btn ghost" onClick={clearAll}>Tozalash</button>
            <button className="btn primary" disabled={!full} onClick={finish}>Javob berish</button>
          </div>
        </>
      ) : (
        <div className="verdict">
          <h3>{result ? "To'g'ri! +1 sizga" : left <= 0 ? 'Vaqt tugadi. +1 Botga' : "Noto'g'ri. +1 Botga"}</h3>
          <p>Javob: <b>{item.a}</b></p>
          {item.c && <p className="comment">{item.c}</p>}
          <button className="btn primary big" onClick={() => onDone(result)}>Davom etish</button>
        </div>
      )}
    </div>
  )
}

function End({ score, onRestart }) {
  const win = score.me > score.bot
  useEffect(() => { haptic(win ? 'success' : 'warning') }, [])
  const share = () => {
    const text = `Zakovat: Bot bilan ${score.me}:${score.bot} hisobida ${win ? "yutdim 🏆" : "yutqazdim"}. Sen ham sinab ko'r!`
    try {
      if (tg?.openTelegramLink) {
        tg.openTelegramLink(`https://t.me/share/url?url=${encodeURIComponent(location.href)}&text=${encodeURIComponent(text)}`)
        return
      }
    } catch {}
    navigator.share?.({ text, url: location.href })
  }
  return (
    <div className="end">
      <div className="trophy">{win ? '🏆' : '🤖'}</div>
      <h2>{win ? "Tabriklaymiz, siz yutdingiz!" : "Bu safar Bot yutdi"}</h2>
      <p className="final">{score.me} : {score.bot}</p>
      <button className="btn primary big" onClick={onRestart}>Yana o'ynash</button>
      <button className="btn ghost" onClick={share}>Natijani ulashish</button>
    </div>
  )
}
