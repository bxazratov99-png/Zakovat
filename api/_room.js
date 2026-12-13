import { rpc, checkText, publicQ } from './_lib.js'

export const SECTORS = 15, WIN = 8
const SPIN_MS = 5000, ANSWER_MS = 60_000, HINT_MS = 30_000, GRACE_MS = 15_000
const LEVELS = { '1': [2], '2': [2, 3], '3': [3], mix: [2, 3] }

const newCode = () => Array.from({ length: 5 }, () => 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'[Math.floor(Math.random() * 32)]).join('')
const initial = () => ({ phase: 'lobby', round: 0, played: Array(SECTORS).fill(null), me: 0, bot: 0, sector: -1, q: null, qid: null, spinAt: null, deadline: null, result: null, hint: null })
const nextFree = (start, played) => { for (let k = 0; k < SECTORS; k++) { const i = (start + k) % SECTORS; if (!played[i]) return i } return -1 }

async function load(code, uid) { return rpc('zk_room_get', { p_code: code, p_id: uid }) }
const save = (code, state, expectRound = null) => rpc('zk_room_set', { p_code: code, p_state: state, p_expect_round: expectRound })

// Javobni hisoblab, natijani yozish (sardor yoki vaqt tugashi)
async function resolve(room, answerText, byTimeout) {
  const s = room.state
  const q = await rpc('zk_get', { p_id: room.host, p_qid: s.qid })
  const correct = !byTimeout && !!q && checkText(answerText, q)
  const played = [...s.played]; played[s.sector] = correct ? 'me' : 'bot'
  const me = s.me + (correct ? 1 : 0), bot = s.bot + (correct ? 0 : 1)
  const next = { ...s, phase: 'result', played, me, bot, result: { correct, given: answerText || '', a: q?.a || '', comment: q?.comment || '', img_full: q?.img_full || null, timeout: !!byTimeout } }
  const ok = await save(room.code, next, s.round)
  if (ok) await rpc('zk_answer', { p_id: room.host, p_qid: s.qid, p_correct: correct }).catch(() => {})
  return ok
}

export async function roomAction(action, body, uid, user, res) {
  const name = user?.name || user?.tg_first || 'O\'yinchi'
  const code = String(body.code || '').toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 8)

  if (action === 'room_create') {
    const level = LEVELS[body.level] ? body.level : 'mix'
    for (let i = 0; i < 5; i++) {
      const c = newCode()
      try { await rpc('zk_room_create', { p_code: c, p_host: uid, p_name: name, p_level: level, p_state: initial() }); return res.json({ code: c }) } catch {}
    }
    return res.status(500).json({ error: 'Xona ochilmadi' })
  }

  if (action === 'room_join') {
    const ok = await rpc('zk_room_join', { p_code: code, p_id: uid, p_name: name })
    if (!ok) return res.status(404).json({ error: 'Bunday xona topilmadi' })
    return res.json({ code })
  }

  let room = await load(code, uid)
  if (!room) return res.status(404).json({ error: 'Xona topilmadi' })
  const isHost = String(room.host) === String(uid)
  const s = room.state
  const now = Date.now()

  // Vaqt tugagan bo'lsa — avtomatik hal qilish (har kim so'rov yuborganda tekshiriladi)
  if (s.phase === 'question' && s.deadline && now > s.deadline + GRACE_MS) {
    await resolve(room, '', true)
    room = await load(code, uid)
  } else if (s.phase === 'question' && s.deadline && !s.hint && now > s.deadline - HINT_MS) {
    const q = await rpc('zk_get', { p_id: room.host, p_qid: s.qid })
    const first = String(q?.a || '').toUpperCase().match(/O'|G'|SH|CH|./)?.[0] || ''
    await save(code, { ...s, hint: first }, s.round)
    room = await load(code, uid)
  }

  if (action === 'room_state') return res.json({ room: { ...room, isHost, now: Date.now() } })

  if (action === 'room_version') {
    const t = String(body.text || '').trim()
    if (room.state.phase !== 'question' || !t) return res.json({ ok: false })
    await rpc('zk_room_version', { p_code: code, p_round: room.state.round, p_id: uid, p_name: name, p_text: t })
    return res.json({ ok: true })
  }

  if (!isHost) return res.status(403).json({ error: 'Faqat sardor (xonani ochgan odam) bajara oladi' })
  const st = room.state

  if (action === 'room_spin') {
    if (!['lobby', 'wheel'].includes(st.phase)) return res.json({ ok: false })
    const sector = nextFree(Math.floor(Math.random() * SECTORS), st.played)
    const q = await rpc('zk_next', { p_id: room.host, p_types: ['text'], p_levels: LEVELS[room.level] || LEVELS.mix, p_exclude: [] })
    if (!q) return res.status(500).json({ error: 'Savol topilmadi' })
    const spinAt = Date.now()
    await save(code, { ...st, phase: 'question', round: st.round + 1, sector, q: publicQ(q), qid: q.id, spinAt, deadline: spinAt + SPIN_MS + ANSWER_MS, result: null, hint: null })
    return res.json({ ok: true })
  }

  if (action === 'room_answer') {
    if (st.phase !== 'question') return res.json({ ok: false })
    await resolve(room, String(body.answer || ''), false)
    return res.json({ ok: true })
  }

  if (action === 'room_next') {
    if (st.phase !== 'result') return res.json({ ok: false })
    const end = st.me >= WIN || st.bot >= WIN
    await save(code, { ...st, phase: end ? 'end' : 'wheel', q: end ? st.q : null })
    if (end) {
      // har bir a'zoga o'yin natijasini yozish
      for (const m of room.members) await rpc('zk_finish', { p_id: m.id, p_mode: 'team', p_level: room.level, p_me: st.me, p_bot: st.bot }).catch(() => {})
    }
    return res.json({ ok: true })
  }

  if (action === 'room_restart') {
    await save(code, initial())
    return res.json({ ok: true })
  }

  return res.status(400).json({ error: 'unknown action' })
}
